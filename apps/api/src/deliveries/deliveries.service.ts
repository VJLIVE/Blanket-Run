import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DeliveryStatus, Prisma, RequestStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { buildPagination, toPagination } from '../common/dto/pagination.dto';
import { QueryDeliveriesDto, UpdateDeliveryStatusDto } from './dto/deliveries.dto';
import { previousStatusesFor } from './delivery-status';

export const DELIVERY_INCLUDE = {
  allocation: {
    select: {
      id: true,
      quantity: true,
      releasedAt: true,
      inventoryItem: {
        select: { id: true, itemType: true, variant: true, description: true },
      },
      request: {
        select: {
          id: true,
          reference: true,
          status: true,
          priority: true,
          neededBy: true,
          organisation: { select: { id: true, name: true, city: true } },
        },
      },
    },
  },
  pickupOrganisation: {
    select: {
      id: true,
      name: true,
      city: true,
      addressLine1: true,
      addressLine2: true,
      postcode: true,
      contactName: true,
      contactPhone: true,
    },
  },
  destinationOrganisation: {
    select: {
      id: true,
      name: true,
      city: true,
      addressLine1: true,
      addressLine2: true,
      postcode: true,
      contactName: true,
      contactPhone: true,
    },
  },
  claimedBy: { select: { id: true, fullName: true, email: true } },
  events: {
    orderBy: { createdAt: 'asc' as const },
    include: { actor: { select: { id: true, fullName: true, role: true } } },
  },
} satisfies Prisma.DeliveryInclude;

type DeliveryWithRelations = Prisma.DeliveryGetPayload<{ include: typeof DELIVERY_INCLUDE }>;

const TIMESTAMP_FIELD: Partial<Record<DeliveryStatus, keyof Prisma.DeliveryUpdateManyMutationInput>> = {
  PICKED_UP: 'pickedUpAt',
  IN_TRANSIT: 'inTransitAt',
  DELIVERED: 'deliveredAt',
  CANCELLED: 'cancelledAt',
};

@Injectable()
export class DeliveriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  serialize(delivery: DeliveryWithRelations) {
    return delivery;
  }

  async list(query: QueryDeliveriesDto, actor: AuthUser) {
    const scopes: Prisma.DeliveryWhereInput[] = [];
    if (actor.role === Role.VOLUNTEER) {
      scopes.push({ OR: [{ status: 'AVAILABLE' }, { claimedById: actor.id }] });
    } else if (actor.role === Role.SHELTER) {
      scopes.push({ destinationOrganisationId: actor.organisationId ?? undefined });
    } else if (actor.role === Role.COLLECTION_CENTRE) {
      scopes.push({ pickupOrganisationId: actor.organisationId ?? undefined });
    } else if (actor.role !== Role.ADMIN) {
      throw new ForbiddenException({
        code: 'DELIVERY_VIEW_FORBIDDEN',
        message: 'You cannot view deliveries.',
      });
    }

    if (query.status) {
      scopes.push({ status: query.status });
    }
    if (query.search) {
      scopes.push({
        OR: [
          { reference: { contains: query.search, mode: 'insensitive' } },
          { allocation: { request: { reference: { contains: query.search, mode: 'insensitive' } } } },
          {
            pickupOrganisation: { name: { contains: query.search, mode: 'insensitive' } },
          },
          {
            destinationOrganisation: { name: { contains: query.search, mode: 'insensitive' } },
          },
          {
            destinationOrganisation: { city: { contains: query.search, mode: 'insensitive' } },
          },
        ],
      });
    }

    const where: Prisma.DeliveryWhereInput = scopes.length ? { AND: scopes } : {};

    const [total, items] = await this.prisma.$transaction([
      this.prisma.delivery.count({ where }),
      this.prisma.delivery.findMany({
        where,
        include: DELIVERY_INCLUDE,
        orderBy: { updatedAt: 'desc' },
        ...toPagination(query.page, query.limit),
      }),
    ]);

    return {
      items: items.map((delivery) => this.serialize(delivery)),
      pagination: buildPagination(total, query.page, query.limit),
    };
  }

  async get(id: string, actor: AuthUser) {
    const delivery = await this.findDelivery(id);
    this.assertCanView(delivery, actor);
    return this.serialize(delivery);
  }

  /**
   * Atomic claim: the single conditional UPDATE is the lock. Exactly one concurrent
   * request can move AVAILABLE -> CLAIMED; every other attempt updates 0 rows and
   * receives 409 Conflict.
   */
  async claim(id: string, actor: AuthUser) {
    if (actor.role !== Role.VOLUNTEER) {
      throw new ForbiddenException({
        code: 'DELIVERY_CLAIM_FORBIDDEN',
        message: 'Only volunteers can take deliveries.',
      });
    }

    const outcome = await this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const claimed = await tx.delivery.updateMany({
        where: { id, status: 'AVAILABLE' },
        data: { status: 'CLAIMED', claimedById: actor.id, claimedAt: now },
      });

      if (claimed.count !== 1) {
        const existing = await tx.delivery.findUnique({
          where: { id },
          select: { id: true, status: true, claimedBy: { select: { fullName: true } } },
        });
        if (!existing) {
          throw new NotFoundException({
            code: 'DELIVERY_NOT_FOUND',
            message: 'This delivery could not be found.',
          });
        }
        throw new ConflictException({
          code: 'DELIVERY_ALREADY_CLAIMED',
          message:
            existing.status === 'AVAILABLE'
              ? 'This task could not be claimed. Refresh and try again.'
              : 'This delivery task is no longer available.',
          details: {
            status: existing.status,
            ...(existing.claimedBy ? { claimedBy: existing.claimedBy.fullName } : {}),
          },
        });
      }

      await tx.deliveryEvent.create({
        data: {
          deliveryId: id,
          status: 'CLAIMED',
          actorId: actor.id,
          note: 'Task claimed',
        },
      });

      await this.audit.log(
        {
          actorId: actor.id,
          action: 'delivery.claimed',
          entityType: 'delivery',
          entityId: id,
          summary: `${actor.fullName} took a delivery`,
        },
        tx,
      );

      return tx.delivery.findUniqueOrThrow({ where: { id }, include: DELIVERY_INCLUDE });
    }, { timeout: 20_000, maxWait: 10_000 });

    return this.serialize(outcome);
  }

  async updateStatus(id: string, dto: UpdateDeliveryStatusDto, actor: AuthUser) {
    const target = dto.status as DeliveryStatus;

    const updated = await this.prisma.$transaction(
      async (tx) => {
        const delivery = await tx.delivery.findUnique({
          where: { id },
          include: {
            allocation: {
              select: {
                id: true,
                requestId: true,
                requestItemId: true,
                inventoryItemId: true,
                quantity: true,
                releasedAt: true,
              },
            },
          },
        });
        if (!delivery) {
          throw new NotFoundException({
            code: 'DELIVERY_NOT_FOUND',
            message: 'This delivery could not be found.',
          });
        }

        this.assertCanTransition(delivery, target, actor);

        const expected = previousStatusesFor(target);
        const data: Prisma.DeliveryUpdateManyMutationInput = {
          status: target,
          ...(TIMESTAMP_FIELD[target] ? { [TIMESTAMP_FIELD[target] as string]: new Date() } : {}),
          ...(target === 'CANCELLED'
            ? { cancellationReason: dto.note?.trim() || 'Cancelled by operations' }
            : {}),
        };

        const result = await tx.delivery.updateMany({
          where: {
            id,
            status: { in: expected },
            ...(actor.role === Role.VOLUNTEER ? { claimedById: actor.id } : {}),
          },
          data,
        });

        if (result.count !== 1) {
          const current = await tx.delivery.findUnique({ where: { id }, select: { status: true } });
          throw new ConflictException({
            code: 'INVALID_STATUS_TRANSITION',
            message: `This delivery is currently ${(current?.status ?? 'unknown').toLowerCase().replace('_', ' ')} and cannot be marked ${target.toLowerCase().replace('_', ' ')}.`,
            details: { currentStatus: current?.status, requestedStatus: target },
          });
        }

        await tx.deliveryEvent.create({
          data: { deliveryId: id, status: target, actorId: actor.id, note: dto.note?.trim() || null },
        });

        if (target === 'DELIVERED') {
          await this.releaseStockOnDelivery(tx, delivery.allocation, actor);
        } else if (target === 'CANCELLED') {
          await this.releaseReservation(tx, delivery.allocation, id, actor);
        }

        await this.audit.log(
          {
            actorId: actor.id,
            action: `delivery.${target.toLowerCase()}`,
            entityType: 'delivery',
            entityId: id,
            summary: `${actor.fullName} ${
          target === 'PICKED_UP'
            ? 'collected the supplies'
            : target === 'IN_TRANSIT'
              ? 'is on the way'
              : target === 'DELIVERED'
                ? 'delivered the supplies'
                : 'cancelled a delivery'
        }`,
            metadata: { note: dto.note ?? null },
          },
          tx,
        );

        return tx.delivery.findUniqueOrThrow({ where: { id }, include: DELIVERY_INCLUDE });
      },
      { timeout: 20_000, maxWait: 10_000 },
    );

    return this.serialize(updated);
  }

  private async releaseStockOnDelivery(
    tx: Prisma.TransactionClient,
    allocation: {
      id: string;
      requestId: string;
      inventoryItemId: string;
      quantity: number;
      releasedAt: Date | null;
    },
    actor: AuthUser,
  ): Promise<void> {
    if (allocation.releasedAt) {
      return;
    }

    const adjusted = await tx.$executeRaw(Prisma.sql`
      UPDATE "InventoryItem"
      SET "totalQuantity" = "totalQuantity" - ${allocation.quantity},
          "reservedQuantity" = "reservedQuantity" - ${allocation.quantity},
          "updatedAt" = now()
      WHERE id = ${allocation.inventoryItemId}::uuid
        AND "totalQuantity" >= ${allocation.quantity}
        AND "reservedQuantity" >= ${allocation.quantity}
    `);
    if (adjusted !== 1) {
      throw new ConflictException({
        code: 'INVENTORY_INVARIANT_VIOLATION',
        message: 'Supplies could not be returned because the records do not match. Contact an administrator.',
      });
    }

    const remaining = await tx.delivery.count({
      where: {
        allocation: { requestId: allocation.requestId, releasedAt: null },
        status: { not: 'DELIVERED' },
      },
    });

    if (remaining === 0) {
      const fulfilled = await tx.request.updateMany({
        where: { id: allocation.requestId, status: RequestStatus.ALLOCATED },
        data: { status: RequestStatus.FULFILLED, fulfilledAt: new Date() },
      });
      if (fulfilled.count === 1) {
        await this.audit.log(
          {
            actorId: actor.id,
            action: 'request.fulfilled',
            entityType: 'request',
            entityId: allocation.requestId,
            summary: 'All deliveries arrived. The request is complete.',
          },
          tx,
        );
      }
    }
  }

  private async releaseReservation(
    tx: Prisma.TransactionClient,
    allocation: {
      id: string;
      requestId: string;
      requestItemId: string;
      inventoryItemId: string;
      quantity: number;
      releasedAt: Date | null;
    },
    deliveryId: string,
    actor: AuthUser,
  ): Promise<void> {
    if (allocation.releasedAt) {
      return;
    }

    const released = await tx.$executeRaw(Prisma.sql`
      UPDATE "InventoryItem"
      SET "reservedQuantity" = "reservedQuantity" - ${allocation.quantity},
          "updatedAt" = now()
      WHERE id = ${allocation.inventoryItemId}::uuid
        AND "reservedQuantity" >= ${allocation.quantity}
    `);
    if (released !== 1) {
      throw new ConflictException({
        code: 'INVENTORY_INVARIANT_VIOLATION',
        message: 'The promised supplies could not be returned because the records do not match. Contact an administrator.',
      });
    }

    await tx.allocation.update({
      where: { id: allocation.id },
      data: { releasedAt: new Date() },
    });

    await tx.$executeRaw(Prisma.sql`
      UPDATE "RequestItem"
      SET "allocatedQuantity" = GREATEST("allocatedQuantity" - ${allocation.quantity}, 0)
      WHERE id = ${allocation.requestItemId}::uuid
    `);

    await tx.request.updateMany({
      where: { id: allocation.requestId, status: RequestStatus.ALLOCATED },
      data: { status: RequestStatus.APPROVED, allocatedAt: null },
    });

    await this.audit.log(
      {
        actorId: actor.id,
        action: 'allocation.released',
        entityType: 'delivery',
        entityId: deliveryId,
          summary: `Supplies returned after a delivery was cancelled (${allocation.quantity} items)`,
        metadata: { allocationId: allocation.id, requestId: allocation.requestId },
      },
      tx,
    );
  }

  private assertCanView(delivery: DeliveryWithRelations, actor: AuthUser): void {
    if (actor.role === Role.ADMIN) {
      return;
    }
    if (actor.role === Role.VOLUNTEER) {
      if (delivery.status === 'AVAILABLE' || delivery.claimedById === actor.id) {
        return;
      }
    }
    if (
      actor.role === Role.SHELTER &&
      actor.organisationId &&
      delivery.destinationOrganisationId === actor.organisationId
    ) {
      return;
    }
    if (
      actor.role === Role.COLLECTION_CENTRE &&
      actor.organisationId &&
      delivery.pickupOrganisationId === actor.organisationId
    ) {
      return;
    }
    throw new ForbiddenException({
      code: 'DELIVERY_VIEW_FORBIDDEN',
      message: 'You do not have access to this delivery.',
    });
  }

  private assertCanTransition(
    delivery: { pickupOrganisationId: string; claimedById: string | null },
    target: DeliveryStatus,
    actor: AuthUser,
  ): void {
    if (target === 'CANCELLED') {
      const allowed =
        actor.role === Role.ADMIN ||
        (actor.role === Role.COLLECTION_CENTRE &&
          actor.organisationId === delivery.pickupOrganisationId);
      if (!allowed) {
        throw new ForbiddenException({
          code: 'DELIVERY_CANCEL_FORBIDDEN',
          message: 'Only administrators or the collection centre sending this delivery can cancel it.',
        });
      }
      return;
    }

    if (actor.role !== Role.VOLUNTEER || delivery.claimedById !== actor.id) {
      throw new ForbiddenException({
        code: 'DELIVERY_UPDATE_FORBIDDEN',
        message: 'Only the volunteer who took this delivery can update it.',
      });
    }
  }

  private async findDelivery(id: string): Promise<DeliveryWithRelations> {
    const delivery = await this.prisma.delivery.findUnique({
      where: { id },
      include: DELIVERY_INCLUDE,
    });
    if (!delivery) {
      throw new NotFoundException({
        code: 'DELIVERY_NOT_FOUND',
        message: 'This delivery could not be found.',
      });
    }
    return delivery;
  }
}
