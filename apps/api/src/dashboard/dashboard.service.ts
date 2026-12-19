import { Injectable } from '@nestjs/common';
import {
  DeliveryStatus,
  ItemType,
  Prisma,
  RequestStatus,
  Role,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import {
  ACTIVE_DELIVERY_STATUSES,
} from '../deliveries/delivery-status';
import { DELIVERY_INCLUDE } from '../deliveries/deliveries.service';

const RECENT_DELIVERY_SELECT = {
  id: true,
  reference: true,
  status: true,
  updatedAt: true,
  claimedAt: true,
  claimedBy: { select: { id: true, fullName: true } },
  pickupOrganisation: { select: { id: true, name: true, city: true } },
  destinationOrganisation: { select: { id: true, name: true, city: true } },
  allocation: {
    select: {
      quantity: true,
      inventoryItem: { select: { itemType: true, variant: true } },
      request: { select: { id: true, reference: true, priority: true } },
    },
  },
} satisfies Prisma.DeliverySelect;

const RECENT_REQUEST_SELECT = {
  id: true,
  reference: true,
  status: true,
  priority: true,
  neededBy: true,
  createdAt: true,
  organisation: { select: { id: true, name: true, city: true } },
  items: { select: { itemType: true, quantity: true, allocatedQuantity: true } },
} satisfies Prisma.RequestSelect;

function zeroCounts<T extends string>(values: readonly T[]): Record<T, number> {
  return values.reduce(
    (accumulator, value) => ({ ...accumulator, [value]: 0 }),
    {} as Record<T, number>,
  );
}

const REQUEST_STATUSES = Object.values(RequestStatus);
const DELIVERY_STATUSES = Object.values(DeliveryStatus);

export interface LowStockRow {
  id: string;
  itemType: ItemType;
  variant: string;
  totalQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  organisationId: string;
  organisationName: string;
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async get(actor: AuthUser) {
    switch (actor.role) {
      case Role.ADMIN:
        return this.adminDashboard();
      case Role.COLLECTION_CENTRE:
        return this.centreDashboard(actor);
      case Role.SHELTER:
        return this.shelterDashboard(actor);
      case Role.VOLUNTEER:
        return this.volunteerDashboard(actor);
      default:
        return { role: actor.role };
    }
  }

  private async adminDashboard() {
    const [
      inventoryTotals,
      requestGroups,
      deliveryGroups,
      volunteerTotal,
      activeVolunteerGroups,
      inventoryTypeGroups,
      lowStock,
      lowStockTotal,
      recentEvents,
      recentDeliveries,
      pendingRequests,
      deliveredDaily,
      topCentres,
    ] = await Promise.all([
      this.prisma.inventoryItem.aggregate({
        where: { isActive: true, organisation: { isActive: true } },
        _sum: { totalQuantity: true, reservedQuantity: true },
      }),
      this.prisma.request.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.delivery.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.user.count({ where: { role: Role.VOLUNTEER, isActive: true } }),
      this.prisma.delivery.groupBy({
        by: ['claimedById'],
        where: {
          claimedById: { not: null },
          status: { in: ACTIVE_DELIVERY_STATUSES },
        },
      }),
      this.prisma.inventoryItem.groupBy({
        by: ['itemType'],
        where: { isActive: true, organisation: { isActive: true } },
        _sum: { totalQuantity: true, reservedQuantity: true },
      }),
      this.lowStock(),
      this.lowStockCount(),
      this.prisma.auditLog.findMany({
        where: { action: { not: { startsWith: 'auth.' } } },
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { id: true, fullName: true, role: true } } },
      }),
      this.prisma.delivery.findMany({
        take: 6,
        where: { status: { in: ['AVAILABLE', 'CLAIMED', 'PICKED_UP', 'IN_TRANSIT'] } },
        orderBy: { updatedAt: 'desc' },
        select: RECENT_DELIVERY_SELECT,
      }),
      this.prisma.request.findMany({
        take: 5,
        where: { status: 'PENDING' },
        orderBy: { createdAt: 'asc' },
        select: RECENT_REQUEST_SELECT,
      }),
      this.deliveriesLast7Days(),
      this.topCentres(),
    ]);

    const totalQuantity = inventoryTotals._sum.totalQuantity ?? 0;
    const reservedQuantity = inventoryTotals._sum.reservedQuantity ?? 0;
    const requestCounts = zeroCounts(REQUEST_STATUSES);
    for (const row of requestGroups) requestCounts[row.status] = row._count._all;
    const deliveryCounts = zeroCounts(DELIVERY_STATUSES);
    for (const row of deliveryGroups) deliveryCounts[row.status] = row._count._all;

    return {
      role: Role.ADMIN,
      generatedAt: new Date().toISOString(),
      inventory: {
        totalUnits: totalQuantity,
        reservedUnits: reservedQuantity,
        availableUnits: totalQuantity - reservedQuantity,
        lowStockCount: lowStockTotal,
      },
      requests: {
        ...requestCounts,
        total: Object.values(requestCounts).reduce((sum, value) => sum + value, 0),
      },
      deliveries: {
        ...deliveryCounts,
        active:
          deliveryCounts.CLAIMED + deliveryCounts.PICKED_UP + deliveryCounts.IN_TRANSIT,
        total: Object.values(deliveryCounts).reduce((sum, value) => sum + value, 0),
      },
      volunteers: {
        total: volunteerTotal,
        active: activeVolunteerGroups.length,
      },
      inventoryByItemType: inventoryTypeGroups
        .map((row) => ({
          itemType: row.itemType,
          total: row._sum.totalQuantity ?? 0,
          reserved: row._sum.reservedQuantity ?? 0,
          available: (row._sum.totalQuantity ?? 0) - (row._sum.reservedQuantity ?? 0),
        }))
        .sort((a, b) => b.available - a.available),
      deliveriesLast7Days: deliveredDaily,
      lowStock,
      recentEvents,
      recentDeliveries,
      pendingRequests,
      topCentres,
    };
  }

  private async centreDashboard(actor: AuthUser) {
    const organisationId = actor.organisationId;
    if (!organisationId) {
      return { role: Role.COLLECTION_CENTRE, unlinked: true };
    }

    const itemTypes = await this.prisma.inventoryItem.findMany({
      where: { organisationId, isActive: true },
      distinct: ['itemType'],
      select: { itemType: true },
    });
    const types = itemTypes.map((row) => row.itemType);

    const visibleRequestWhere: Prisma.RequestWhereInput = {
      OR: [
        {
          status: { in: ['PENDING', 'APPROVED'] },
          ...(types.length
            ? { items: { some: { itemType: { in: types } } } }
            : { id: { equals: '00000000-0000-0000-0000-000000000000' } }),
        },
        { allocations: { some: { organisationId } } },
      ],
    };

    const [
      inventoryTotals,
      requestPending,
      requestApproved,
      deliveryGroups,
      lowStock,
      lowStockTotal,
      recentRequests,
      recentDeliveries,
    ] = await Promise.all([
      this.prisma.inventoryItem.aggregate({
        where: { organisationId, isActive: true },
        _sum: { totalQuantity: true, reservedQuantity: true },
      }),
      this.prisma.request.count({
        where: { AND: [visibleRequestWhere, { status: 'PENDING' }] },
      }),
      this.prisma.request.count({
        where: { AND: [visibleRequestWhere, { status: 'APPROVED' }] },
      }),
      this.prisma.delivery.groupBy({
        by: ['status'],
        where: { pickupOrganisationId: organisationId },
        _count: { _all: true },
      }),
      this.lowStock(organisationId),
      this.lowStockCount(organisationId),
      this.prisma.request.findMany({
        where: visibleRequestWhere,
        orderBy: { createdAt: 'desc' },
        take: 5,
        select: RECENT_REQUEST_SELECT,
      }),
      this.prisma.delivery.findMany({
        where: { pickupOrganisationId: organisationId },
        orderBy: { updatedAt: 'desc' },
        take: 5,
        select: RECENT_DELIVERY_SELECT,
      }),
    ]);

    const deliveryCounts = zeroCounts(DELIVERY_STATUSES);
    for (const row of deliveryGroups) deliveryCounts[row.status] = row._count._all;

    const totalQuantity = inventoryTotals._sum.totalQuantity ?? 0;
    const reservedQuantity = inventoryTotals._sum.reservedQuantity ?? 0;

    return {
      role: Role.COLLECTION_CENTRE,
      generatedAt: new Date().toISOString(),
      inventory: {
        totalUnits: totalQuantity,
        reservedUnits: reservedQuantity,
        availableUnits: totalQuantity - reservedQuantity,
        lowStockCount: lowStockTotal,
      },
      requests: { pending: requestPending, approved: requestApproved },
      deliveries: {
        ...deliveryCounts,
        active: deliveryCounts.CLAIMED + deliveryCounts.PICKED_UP + deliveryCounts.IN_TRANSIT,
      },
      lowStock,
      recentRequests,
      recentDeliveries,
    };
  }

  private async shelterDashboard(actor: AuthUser) {
    const organisationId = actor.organisationId;
    if (!organisationId) {
      return { role: Role.SHELTER, unlinked: true };
    }

    const [requestGroups, deliveryGroups, recentRequests, activeDeliveries] =
      await Promise.all([
        this.prisma.request.groupBy({
          by: ['status'],
          where: { organisationId },
          _count: { _all: true },
        }),
        this.prisma.delivery.groupBy({
          by: ['status'],
          where: { destinationOrganisationId: organisationId },
          _count: { _all: true },
        }),
        this.prisma.request.findMany({
          where: { organisationId },
          orderBy: { createdAt: 'desc' },
          take: 5,
          select: RECENT_REQUEST_SELECT,
        }),
        this.prisma.delivery.findMany({
          where: {
            destinationOrganisationId: organisationId,
            status: { in: ['AVAILABLE', 'CLAIMED', 'PICKED_UP', 'IN_TRANSIT'] },
          },
          orderBy: { updatedAt: 'desc' },
          take: 5,
          select: RECENT_DELIVERY_SELECT,
        }),
      ]);

    const requestCounts = zeroCounts(REQUEST_STATUSES);
    for (const row of requestGroups) requestCounts[row.status] = row._count._all;
    const deliveryCounts = zeroCounts(DELIVERY_STATUSES);
    for (const row of deliveryGroups) deliveryCounts[row.status] = row._count._all;

    return {
      role: Role.SHELTER,
      generatedAt: new Date().toISOString(),
      requests: {
        ...requestCounts,
        total: Object.values(requestCounts).reduce((sum, value) => sum + value, 0),
        open: requestCounts.PENDING + requestCounts.APPROVED + requestCounts.ALLOCATED,
      },
      deliveries: {
        ...deliveryCounts,
        active:
          deliveryCounts.AVAILABLE +
          deliveryCounts.CLAIMED +
          deliveryCounts.PICKED_UP +
          deliveryCounts.IN_TRANSIT,
      },
      recentRequests,
      activeDeliveries,
    };
  }

  private async volunteerDashboard(actor: AuthUser) {
    const [available, active, delivered, claimedTotal, availableTasks, activeDeliveries] =
      await Promise.all([
        this.prisma.delivery.count({ where: { status: 'AVAILABLE' } }),
        this.prisma.delivery.count({
          where: { claimedById: actor.id, status: { in: ACTIVE_DELIVERY_STATUSES } },
        }),
        this.prisma.delivery.count({
          where: { claimedById: actor.id, status: 'DELIVERED' },
        }),
        this.prisma.delivery.count({ where: { claimedById: actor.id } }),
        this.prisma.delivery.findMany({
          where: { status: 'AVAILABLE' },
          orderBy: { createdAt: 'asc' },
          take: 4,
          include: DELIVERY_INCLUDE,
        }),
        this.prisma.delivery.findMany({
          where: { claimedById: actor.id, status: { in: ACTIVE_DELIVERY_STATUSES } },
          orderBy: { updatedAt: 'desc' },
          take: 4,
          include: DELIVERY_INCLUDE,
        }),
      ]);

    return {
      role: Role.VOLUNTEER,
      generatedAt: new Date().toISOString(),
      stats: { availableTasks: available, activeDeliveries: active, deliveredTotal: delivered, claimedTotal },
      availableTasks,
      activeDeliveries,
    };
  }

  private async lowStock(organisationId?: string): Promise<LowStockRow[]> {
    const scope = organisationId
      ? Prisma.sql`AND i."organisationId" = ${organisationId}::uuid`
      : Prisma.empty;

    return this.prisma.$queryRaw<LowStockRow[]>(Prisma.sql`
      SELECT
        i.id,
        i."itemType" AS "itemType",
        i.variant,
        i."totalQuantity" AS "totalQuantity",
        i."reservedQuantity" AS "reservedQuantity",
        i."lowStockThreshold" AS "lowStockThreshold",
        o.id AS "organisationId",
        o.name AS "organisationName"
      FROM "InventoryItem" i
      JOIN "Organisation" o ON o.id = i."organisationId"
      WHERE i."isActive" = true
        AND o."isActive" = true
        AND i."totalQuantity" - i."reservedQuantity" <= i."lowStockThreshold"
        ${scope}
      ORDER BY (i."totalQuantity" - i."reservedQuantity") ASC, o.name ASC
      LIMIT 6
    `);
  }

  private async lowStockCount(organisationId?: string): Promise<number> {
    const scope = organisationId
      ? Prisma.sql`AND i."organisationId" = ${organisationId}::uuid`
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<Array<{ count: number }>>(Prisma.sql`
      SELECT count(*)::int AS count
      FROM "InventoryItem" i
      JOIN "Organisation" o ON o.id = i."organisationId"
      WHERE i."isActive" = true
        AND o."isActive" = true
        AND i."totalQuantity" - i."reservedQuantity" <= i."lowStockThreshold"
        ${scope}
    `);
    return Number(rows[0]?.count ?? 0);
  }

  private async deliveriesLast7Days() {
    const rows = await this.prisma.$queryRaw<Array<{ day: string; count: number }>>(Prisma.sql`
      SELECT to_char(date_trunc('day', "createdAt"), 'YYYY-MM-DD') AS day,
             count(*)::int AS count
      FROM "DeliveryEvent"
      WHERE status = 'DELIVERED'
        AND "createdAt" >= now() - interval '6 days'
      GROUP BY 1
      ORDER BY 1
    `);
    const byDay = new Map(rows.map((row) => [row.day, Number(row.count)]));
    const result: Array<{ date: string; delivered: number }> = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const date = new Date();
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() - offset);
      const key = date.toISOString().slice(0, 10);
      result.push({ date: key, delivered: byDay.get(key) ?? 0 });
    }
    return result;
  }

  private async topCentres() {
    return this.prisma.$queryRaw<
      Array<{ id: string; name: string; city: string; total: number; reserved: number }>
    >(Prisma.sql`
      SELECT
        o.id,
        o.name,
        o.city,
        COALESCE(SUM(i."totalQuantity"), 0)::int AS total,
        COALESCE(SUM(i."reservedQuantity"), 0)::int AS reserved
      FROM "Organisation" o
      LEFT JOIN "InventoryItem" i ON i."organisationId" = o.id AND i."isActive" = true
      WHERE o.type = 'COLLECTION_CENTRE' AND o."isActive" = true
      GROUP BY o.id, o.name, o.city
      ORDER BY total DESC, o.name ASC
      LIMIT 5
    `);
  }
}
