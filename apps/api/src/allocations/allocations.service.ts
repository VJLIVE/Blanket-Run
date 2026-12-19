import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrganisationType, Prisma, RequestStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { buildPagination, toPagination } from '../common/dto/pagination.dto';
import { generateReference } from '../common/utils/reference';
import { RequestsService } from '../requests/requests.service';
import { AllocateRequestDto, QueryAllocationsDto } from './dto/allocations.dto';

interface InventoryRow {
  id: string;
  organisationId: string;
  itemType: string;
  totalQuantity: number;
  reservedQuantity: number;
}

@Injectable()
export class AllocationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly requestsService: RequestsService,
  ) {}

  /**
   * Allocates stock for every outstanding item on an approved request.
   *
   * Concurrency strategy:
   *  1. The request row is locked with SELECT ... FOR UPDATE so two allocators cannot
   *     process the same request at once (and decide on stale quantities).
   *  2. All candidate inventory rows are locked in a deterministic (id) order, which
   *     prevents deadlocks between competing allocations.
   *  3. Each reservation is still an atomic conditional UPDATE
   *     (reserved + n <= total), so overselling cannot happen even if a lock is missed.
   *  4. The whole operation is one transaction: insufficient stock rolls back every
   *     reservation, allocation and delivery created in that attempt.
   */
  async allocateRequest(requestId: string, dto: AllocateRequestDto, actor: AuthUser) {
    const result = await this.prisma.$transaction(
      async (tx) => {
        const lockedRequests = await tx.$queryRaw<
          Array<{ id: string; status: RequestStatus; organisationId: string; shelterName: string }>
        >(Prisma.sql`
          SELECT r.id, r.status, r."organisationId", o.name AS "shelterName"
          FROM "Request" r
          JOIN "Organisation" o ON o.id = r."organisationId"
          WHERE r.id = ${requestId}::uuid
          FOR UPDATE OF r
        `);

        if (lockedRequests.length === 0) {
          throw new NotFoundException({
            code: 'REQUEST_NOT_FOUND',
            message: 'Request not found.',
          });
        }

        const request = lockedRequests[0];
        if (!['APPROVED', 'ALLOCATED'].includes(request.status)) {
          throw new ConflictException({
            code: 'REQUEST_NOT_ALLOCATABLE',
            message:
              'Only approved requests can be allocated. Pending requests must be approved first.',
            details: { status: request.status },
          });
        }

        const items = await tx.requestItem.findMany({
          where: { requestId },
          orderBy: { itemType: 'asc' },
        });
        const outstanding = items
          .map((item) => ({
            id: item.id,
            itemType: item.itemType,
            remaining: item.quantity - item.allocatedQuantity,
          }))
          .filter((item) => item.remaining > 0);

        if (outstanding.length === 0) {
          throw new ConflictException({
            code: 'REQUEST_FULLY_ALLOCATED',
            message: 'This request has already been fully filled.',
          });
        }

        const organisationIds = await this.resolveSourceOrganisations(dto.organisationId, actor);
        const itemTypes = outstanding.map((item) => item.itemType);

        const rows = await tx.$queryRaw<InventoryRow[]>(Prisma.sql`
          SELECT
            i.id,
            i."organisationId" AS "organisationId",
            i."itemType"::text AS "itemType",
            i."totalQuantity" AS "totalQuantity",
            i."reservedQuantity" AS "reservedQuantity"
          FROM "InventoryItem" i
          JOIN "Organisation" o ON o.id = i."organisationId"
          WHERE i."isActive" = true
            AND o."isActive" = true
            AND o.type = 'COLLECTION_CENTRE'
            AND i."organisationId"::text IN (${Prisma.join(organisationIds)})
            AND i."itemType"::text IN (${Prisma.join(itemTypes)})
          ORDER BY i.id
          FOR UPDATE OF i
        `);

        const availableByType = new Map<string, number>();
        for (const row of rows) {
          const available = row.totalQuantity - row.reservedQuantity;
          availableByType.set(row.itemType, (availableByType.get(row.itemType) ?? 0) + available);
        }

        const shortages = outstanding
          .filter((item) => (availableByType.get(item.itemType) ?? 0) < item.remaining)
          .map((item) => ({
            itemType: item.itemType,
            requested: item.remaining,
            available: availableByType.get(item.itemType) ?? 0,
          }));

        if (shortages.length > 0) {
          throw new ConflictException({
            code: 'INSUFFICIENT_STOCK',
            message: 'There are not enough supplies available to fill this request.',
            details: { shortages },
          });
        }

        let allocationsCreated = 0;
        let deliveriesCreated = 0;
        let unitsAllocated = 0;

        for (const item of outstanding) {
          let needed = item.remaining;
          const candidates = rows
            .filter(
              (row) =>
                row.itemType === item.itemType &&
                row.totalQuantity - row.reservedQuantity > 0,
            )
            .sort((a, b) => {
              const availableDifference =
                b.totalQuantity - b.reservedQuantity - (a.totalQuantity - a.reservedQuantity);
              return availableDifference !== 0 ? availableDifference : a.id.localeCompare(b.id);
            });

          for (const candidate of candidates) {
            if (needed <= 0) {
              break;
            }
            const available = candidate.totalQuantity - candidate.reservedQuantity;
            const take = Math.min(needed, available);

            const updated = await tx.$executeRaw(Prisma.sql`
              UPDATE "InventoryItem"
              SET "reservedQuantity" = "reservedQuantity" + ${take},
                  "updatedAt" = now()
              WHERE id = ${candidate.id}::uuid
                AND "reservedQuantity" + ${take} <= "totalQuantity"
            `);
            if (updated !== 1) {
              throw new ConflictException({
                code: 'INVENTORY_CHANGED',
                message: 'Supplies changed while you were confirming them. Please try again.',
              });
            }

            candidate.reservedQuantity += take;

            const allocation = await tx.allocation.create({
              data: {
                requestId,
                requestItemId: item.id,
                inventoryItemId: candidate.id,
                organisationId: candidate.organisationId,
                quantity: take,
                createdById: actor.id,
              },
            });

            const delivery = await tx.delivery.create({
              data: {
                reference: generateReference('DEL'),
                allocationId: allocation.id,
                pickupOrganisationId: candidate.organisationId,
                destinationOrganisationId: request.organisationId,
                status: 'AVAILABLE',
              },
            });
            await tx.deliveryEvent.create({
              data: {
                deliveryId: delivery.id,
                status: 'AVAILABLE',
                actorId: actor.id,
                note: 'Task generated from allocation',
              },
            });

            await tx.requestItem.update({
              where: { id: item.id },
              data: { allocatedQuantity: { increment: take } },
            });

            needed -= take;
            unitsAllocated += take;
            allocationsCreated += 1;
            deliveriesCreated += 1;
          }

          if (needed > 0) {
            throw new ConflictException({
              code: 'INSUFFICIENT_STOCK',
              message: 'There are not enough supplies available to fill this request.',
              details: { shortages: [{ itemType: item.itemType, requested: item.remaining }] },
            });
          }
        }

        const requestStatusesRemaining = await tx.requestItem.findMany({
          where: { requestId },
          select: { quantity: true, allocatedQuantity: true },
        });
        const fullyAllocated = requestStatusesRemaining.every(
          (item) => item.allocatedQuantity >= item.quantity,
        );

        await tx.request.update({
          where: { id: requestId },
          data: {
            status: fullyAllocated ? 'ALLOCATED' : 'APPROVED',
            ...(fullyAllocated ? { allocatedAt: new Date() } : {}),
          },
        });

        await this.audit.log(
          {
            actorId: actor.id,
            action: 'request.allocated',
            entityType: 'request',
            entityId: requestId,
            summary: `${actor.fullName} set aside ${unitsAllocated} items for ${request.shelterName} across ${allocationsCreated} deliver${allocationsCreated === 1 ? 'y' : 'ies'}`,
            metadata: { unitsAllocated, allocationsCreated, deliveriesCreated },
          },
          tx,
        );

        return { unitsAllocated, allocationsCreated, deliveriesCreated };
      },
      { timeout: 20_000, maxWait: 10_000 },
    );

    const request = await this.requestsService.get(requestId, actor);
    return { ...result, request };
  }

  async list(query: QueryAllocationsDto, actor: AuthUser) {
    if (actor.role === Role.VOLUNTEER) {
      throw new ForbiddenException({
        code: 'ALLOCATION_VIEW_FORBIDDEN',
        message: 'Volunteers cannot view allocations.',
      });
    }

    const where: Prisma.AllocationWhereInput = {};
    if (query.requestId) {
      where.requestId = query.requestId;
    }
    if (query.organisationId) {
      where.organisationId = query.organisationId;
    }
    if (actor.role === Role.SHELTER) {
      where.request = { organisationId: actor.organisationId ?? undefined };
    } else if (actor.role === Role.COLLECTION_CENTRE) {
      where.organisationId = actor.organisationId ?? undefined;
    }

    const [total, items] = await this.prisma.$transaction([
      this.prisma.allocation.count({ where }),
      this.prisma.allocation.findMany({
        where,
        include: {
          organisation: { select: { id: true, name: true, city: true } },
          inventoryItem: { select: { id: true, itemType: true, variant: true } },
          request: {
            select: {
              id: true,
              reference: true,
              status: true,
              organisation: { select: { id: true, name: true } },
            },
          },
          delivery: { select: { id: true, reference: true, status: true } },
        },
        orderBy: { createdAt: 'desc' },
        ...toPagination(query.page, query.limit),
      }),
    ]);

    return { items, pagination: buildPagination(total, query.page, query.limit) };
  }

  private async resolveSourceOrganisations(
    requestedOrganisationId: string | undefined,
    actor: AuthUser,
  ): Promise<string[]> {
    if (actor.role === Role.COLLECTION_CENTRE) {
      if (!actor.organisationId) {
        throw new ForbiddenException({
          code: 'ORGANISATION_REQUIRED',
          message: 'Your account is not linked to a collection centre.',
        });
      }
      if (requestedOrganisationId && requestedOrganisationId !== actor.organisationId) {
        throw new ForbiddenException({
          code: 'ALLOCATION_SOURCE_FORBIDDEN',
          message: 'You can only confirm supplies from your own collection centre.',
        });
      }
      return [actor.organisationId];
    }

    if (actor.role !== Role.ADMIN) {
      throw new ForbiddenException({
        code: 'ALLOCATION_FORBIDDEN',
        message: 'Only administrators and collection centres can confirm supplies.',
      });
    }

    if (requestedOrganisationId) {
      const organisation = await this.prisma.organisation.findUnique({
        where: { id: requestedOrganisationId },
      });
      if (
        !organisation ||
        !organisation.isActive ||
        organisation.type !== OrganisationType.COLLECTION_CENTRE
      ) {
        throw new ConflictException({
          code: 'INVALID_ALLOCATION_SOURCE',
          message: 'Select an active collection centre.',
        });
      }
      return [requestedOrganisationId];
    }

    const centres = await this.prisma.organisation.findMany({
      where: { type: OrganisationType.COLLECTION_CENTRE, isActive: true },
      select: { id: true },
    });
    if (centres.length === 0) {
      throw new ConflictException({
        code: 'NO_ACTIVE_CENTRES',
        message: 'There are no active collection centres to confirm supplies from.',
      });
    }
    return centres.map((centre) => centre.id);
  }
}
