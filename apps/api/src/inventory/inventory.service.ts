import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InventoryItem, OrganisationType, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { buildPagination, toPagination } from '../common/dto/pagination.dto';
import { toJsonValue } from '../common/utils/json';
import { availableQuantity, isLowStock } from './availability';
import {
  CreateInventoryDto,
  QueryInventoryDto,
  UpdateInventoryDto,
} from './dto/inventory.dto';

type InventoryRecord = InventoryItem & {
  organisation?: { id: string; name: string; city: string; type: OrganisationType } | null;
};

const ORGANISATION_SELECT = { select: { id: true, name: true, city: true, type: true } };

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  serialize(item: InventoryRecord) {
    const available = availableQuantity(item.totalQuantity, item.reservedQuantity);
    const { organisation, ...rest } = item;
    return {
      ...rest,
      ...(organisation !== undefined ? { organisation } : {}),
      availableQuantity: available,
      isLowStock: isLowStock(item.totalQuantity, item.reservedQuantity, item.lowStockThreshold),
    };
  }

  async list(query: QueryInventoryDto, actor: AuthUser) {
    const isAdmin = actor.role === Role.ADMIN;
    const where: Prisma.InventoryItemWhereInput = {
      ...(!(isAdmin && query.includeInactive) ? { isActive: true } : {}),
      ...(query.organisationId ? { organisationId: query.organisationId } : {}),
      ...(query.itemType ? { itemType: query.itemType } : {}),
      ...(!isAdmin ? { organisation: { isActive: true } } : {}),
      ...(query.search
        ? {
            OR: [
              { variant: { contains: query.search, mode: 'insensitive' } },
              { description: { contains: query.search, mode: 'insensitive' } },
              { organisation: { name: { contains: query.search, mode: 'insensitive' } } },
              { organisation: { city: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    if (query.availableOnly) {
      return this.listAvailableOnly(query, where);
    }

    const [total, items] = await this.prisma.$transaction([
      this.prisma.inventoryItem.count({ where }),
      this.prisma.inventoryItem.findMany({
        where,
        include: { organisation: ORGANISATION_SELECT },
        orderBy: [{ itemType: 'asc' }, { organisation: { name: 'asc' } }, { variant: 'asc' }],
        ...toPagination(query.page, query.limit),
      }),
    ]);

    return {
      items: items.map((item) => this.serialize(item)),
      pagination: buildPagination(total, query.page, query.limit),
    };
  }

  private async listAvailableOnly(
    query: QueryInventoryDto,
    where: Prisma.InventoryItemWhereInput,
  ) {
    const conditions: Prisma.Sql[] = [
      Prisma.sql`i."isActive" = true`,
      Prisma.sql`o."isActive" = true`,
      Prisma.sql`i."totalQuantity" > i."reservedQuantity"`,
    ];
    if (query.organisationId) {
      conditions.push(Prisma.sql`i."organisationId" = ${query.organisationId}::uuid`);
    }
    if (query.itemType) {
      conditions.push(Prisma.sql`i."itemType"::text = ${query.itemType}`);
    }
    if (query.search) {
      const term = `%${query.search}%`;
      conditions.push(
        Prisma.sql`(i.variant ILIKE ${term} OR i.description ILIKE ${term} OR o.name ILIKE ${term} OR o.city ILIKE ${term})`,
      );
    }
    const conditionSql = Prisma.join(conditions, ' AND ');
    const skip = (query.page - 1) * query.limit;

    const [rows, countRows] = await Promise.all([
      this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT i.id
        FROM "InventoryItem" i
        JOIN "Organisation" o ON o.id = i."organisationId"
        WHERE ${conditionSql}
        ORDER BY (i."totalQuantity" - i."reservedQuantity") DESC, i."itemType" ASC
        LIMIT ${query.limit} OFFSET ${skip}
      `),
      this.prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
        SELECT count(*)::int AS count
        FROM "InventoryItem" i
        JOIN "Organisation" o ON o.id = i."organisationId"
        WHERE ${conditionSql}
      `),
    ]);

    const ids = rows.map((row) => row.id);
    const items = ids.length
      ? await this.prisma.inventoryItem.findMany({
          where: { id: { in: ids }, ...where },
          include: { organisation: ORGANISATION_SELECT },
        })
      : [];
    const byId = new Map(items.map((item) => [item.id, item]));
    const ordered = ids
      .map((id) => byId.get(id))
      .filter((item): item is NonNullable<typeof item> => Boolean(item));

    return {
      items: ordered.map((item) => this.serialize(item)),
      pagination: buildPagination(Number(countRows[0]?.count ?? 0), query.page, query.limit),
    };
  }

  async get(id: string, actor: AuthUser) {
    const item = await this.prisma.inventoryItem.findUnique({
      where: { id },
      include: { organisation: ORGANISATION_SELECT },
    });
    if (!item) {
      throw new NotFoundException({
        code: 'INVENTORY_NOT_FOUND',
        message: 'These supplies could not be found.',
      });
    }
    if (!item.isActive && actor.role !== Role.ADMIN) {
      throw new NotFoundException({
        code: 'INVENTORY_NOT_FOUND',
        message: 'These supplies could not be found.',
      });
    }
    return this.serialize(item);
  }

  async create(dto: CreateInventoryDto, actor: AuthUser) {
    const organisationId = await this.resolveOrganisationId(dto.organisationId, actor);
    const organisation = await this.prisma.organisation.findUnique({
      where: { id: organisationId },
    });
    if (!organisation || organisation.type !== OrganisationType.COLLECTION_CENTRE) {
      throw new NotFoundException({
        code: 'COLLECTION_CENTRE_NOT_FOUND',
        message: 'Collection centre not found.',
      });
    }
    if (!organisation.isActive) {
      throw new ConflictException({
        code: 'COLLECTION_CENTRE_INACTIVE',
        message: 'This collection centre is not active.',
      });
    }

    try {
      const item = await this.prisma.inventoryItem.create({
        data: {
          organisationId,
          itemType: dto.itemType,
          variant: dto.variant?.trim() ?? '',
          description: dto.description?.trim() || null,
          totalQuantity: dto.totalQuantity,
          lowStockThreshold: dto.lowStockThreshold ?? 5,
        },
        include: { organisation: ORGANISATION_SELECT },
      });

      await this.audit.log({
        actorId: actor.id,
        action: 'inventory.created',
        entityType: 'inventory_item',
        entityId: item.id,
        summary: `${actor.fullName} added ${item.totalQuantity} ${item.itemType.toLowerCase()} at ${organisation.name}`,
        metadata: { organisationId, itemType: item.itemType, quantity: item.totalQuantity },
      });

      return this.serialize(item);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({
          code: 'INVENTORY_EXISTS',
          message:
            'This collection centre already has inventory for that item type and variant. Update the existing record instead.',
        });
      }
      throw error;
    }
  }

  async update(id: string, dto: UpdateInventoryDto, actor: AuthUser) {
    const item = await this.prisma.inventoryItem.findUnique({ where: { id } });
    if (!item) {
      throw new NotFoundException({
        code: 'INVENTORY_NOT_FOUND',
        message: 'These supplies could not be found.',
      });
    }
    this.assertCanManage(item.organisationId, actor);

    if (dto.totalQuantity !== undefined && dto.totalQuantity < item.reservedQuantity) {
      throw new ConflictException({
        code: 'INVENTORY_BELOW_RESERVED',
        message: `The total cannot be lower than the ${item.reservedQuantity} items already promised.`,
        details: { reservedQuantity: item.reservedQuantity },
      });
    }

    try {
      const updated = await this.prisma.inventoryItem.update({
        where: { id },
        data: {
          ...(dto.totalQuantity !== undefined ? { totalQuantity: dto.totalQuantity } : {}),
          ...(dto.variant !== undefined ? { variant: dto.variant.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: dto.description.trim() || null }
            : {}),
          ...(dto.lowStockThreshold !== undefined
            ? { lowStockThreshold: dto.lowStockThreshold }
            : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
        include: { organisation: ORGANISATION_SELECT },
      });

      await this.audit.log({
        actorId: actor.id,
        action: 'inventory.updated',
        entityType: 'inventory_item',
        entityId: updated.id,
        summary: `${actor.fullName} updated inventory ${updated.itemType.toLowerCase()} (${updated.variant || 'standard'})`,
        metadata: toJsonValue({ changes: dto }),
      });

      return this.serialize(updated);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({
          code: 'INVENTORY_EXISTS',
          message: 'These supplies are already listed. Update the existing entry instead.',
        });
      }
      if (error instanceof Error && error.message.includes('inventory_items_quantity_check')) {
        throw new ConflictException({
          code: 'INVENTORY_BELOW_RESERVED',
          message: 'The total cannot be lower than the amount already promised.',
        });
      }
      throw error;
    }
  }

  async remove(id: string, actor: AuthUser) {
    const item = await this.prisma.inventoryItem.findUnique({
      where: { id },
      include: { _count: { select: { allocations: true } } },
    });
    if (!item) {
      throw new NotFoundException({
        code: 'INVENTORY_NOT_FOUND',
        message: 'These supplies could not be found.',
      });
    }
    this.assertCanManage(item.organisationId, actor);

    if (item.reservedQuantity > 0) {
      throw new ConflictException({
        code: 'INVENTORY_RESERVED',
        message: 'These supplies are promised to a shelter and cannot be removed.',
        details: { reservedQuantity: item.reservedQuantity },
      });
    }
    if (item._count.allocations > 0) {
      throw new ConflictException({
        code: 'INVENTORY_HAS_HISTORY',
        message:
          'This item has allocation history and cannot be deleted. Deactivate it instead to hide it from new allocations.',
      });
    }

    await this.prisma.inventoryItem.delete({ where: { id } });

    await this.audit.log({
      actorId: actor.id,
      action: 'inventory.deleted',
      entityType: 'inventory_item',
      entityId: id,
      summary: `${actor.fullName} removed inventory ${item.itemType.toLowerCase()} (${item.variant || 'standard'})`,
      metadata: { organisationId: item.organisationId, quantity: item.totalQuantity },
    });

    return { id };
  }

  private async resolveOrganisationId(
    requestedOrganisationId: string | undefined,
    actor: AuthUser,
  ): Promise<string> {
    if (actor.role === Role.ADMIN) {
      if (!requestedOrganisationId) {
        throw new ForbiddenException({
          code: 'ORGANISATION_REQUIRED',
          message: 'Choose the collection centre for these supplies.',
        });
      }
      return requestedOrganisationId;
    }

    if (actor.role !== Role.COLLECTION_CENTRE || !actor.organisationId) {
      throw new ForbiddenException({
        code: 'INVENTORY_WRITE_FORBIDDEN',
        message: 'Only collection centres can manage supplies.',
      });
    }
    if (requestedOrganisationId && requestedOrganisationId !== actor.organisationId) {
      throw new ForbiddenException({
        code: 'INVENTORY_WRITE_FORBIDDEN',
        message: 'You can only manage supplies for your own collection centre.',
      });
    }
    return actor.organisationId;
  }

  private assertCanManage(organisationId: string, actor: AuthUser): void {
    if (actor.role === Role.ADMIN) {
      return;
    }
    if (
      actor.role !== Role.COLLECTION_CENTRE ||
      !actor.organisationId ||
      actor.organisationId !== organisationId
    ) {
      throw new ForbiddenException({
        code: 'INVENTORY_WRITE_FORBIDDEN',
        message: 'You can only manage supplies for your own collection centre.',
      });
    }
  }
}
