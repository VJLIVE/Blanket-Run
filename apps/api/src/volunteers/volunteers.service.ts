import { ForbiddenException, Injectable } from '@nestjs/common';
import { DeliveryStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { buildPagination, toPagination } from '../common/dto/pagination.dto';
import { ACTIVE_DELIVERY_STATUSES } from '../deliveries/delivery-status';
import { DELIVERY_INCLUDE } from '../deliveries/deliveries.service';
import {
  QueryVolunteerDeliveriesDto,
  QueryVolunteersDto,
} from './dto/volunteers.dto';

@Injectable()
export class VolunteersService {
  constructor(private readonly prisma: PrismaService) {}

  async myDeliveries(actor: AuthUser, query: QueryVolunteerDeliveriesDto) {
    this.assertVolunteer(actor);
    const where: Prisma.DeliveryWhereInput = {
      claimedById: actor.id,
      ...(query.status ? { status: query.status } : {}),
    };

    const [total, items] = await this.prisma.$transaction([
      this.prisma.delivery.count({ where }),
      this.prisma.delivery.findMany({
        where,
        include: DELIVERY_INCLUDE,
        orderBy: { updatedAt: 'desc' },
        ...toPagination(query.page, query.limit),
      }),
    ]);

    return { items, pagination: buildPagination(total, query.page, query.limit) };
  }

  async myStats(actor: AuthUser) {
    this.assertVolunteer(actor);
    const [available, active, delivered, cancelled, totalClaimed, lastDelivery] =
      await this.prisma.$transaction([
        this.prisma.delivery.count({ where: { status: DeliveryStatus.AVAILABLE } }),
        this.prisma.delivery.count({
          where: { claimedById: actor.id, status: { in: ACTIVE_DELIVERY_STATUSES } },
        }),
        this.prisma.delivery.count({
          where: { claimedById: actor.id, status: DeliveryStatus.DELIVERED },
        }),
        this.prisma.delivery.count({
          where: { claimedById: actor.id, status: DeliveryStatus.CANCELLED },
        }),
        this.prisma.delivery.count({ where: { claimedById: actor.id } }),
        this.prisma.delivery.findFirst({
          where: { claimedById: actor.id, status: DeliveryStatus.DELIVERED },
          orderBy: { deliveredAt: 'desc' },
          select: { reference: true, deliveredAt: true },
        }),
      ]);

    return {
      availableTasks: available,
      activeDeliveries: active,
      deliveredTotal: delivered,
      cancelledTotal: cancelled,
      claimedTotal: totalClaimed,
      lastDelivery,
    };
  }

  async listVolunteers(query: QueryVolunteersDto) {
    const where: Prisma.UserWhereInput = {
      role: Role.VOLUNTEER,
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { email: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, volunteers] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { fullName: 'asc' },
        ...toPagination(query.page, query.limit),
      }),
    ]);

    const ids = volunteers.map((volunteer) => volunteer.id);
    const grouped = ids.length
      ? await this.prisma.delivery.groupBy({
          by: ['claimedById', 'status'],
          where: { claimedById: { in: ids } },
          _count: { _all: true },
        })
      : [];

    const stats = new Map<string, { active: number; delivered: number; cancelled: number; total: number }>();
    for (const id of ids) {
      stats.set(id, { active: 0, delivered: 0, cancelled: 0, total: 0 });
    }
    for (const row of grouped) {
      if (!row.claimedById) continue;
      const entry = stats.get(row.claimedById);
      if (!entry) continue;
      const count = row._count._all;
      entry.total += count;
      if (ACTIVE_DELIVERY_STATUSES.includes(row.status)) {
        entry.active += count;
      } else if (row.status === DeliveryStatus.DELIVERED) {
        entry.delivered += count;
      } else if (row.status === DeliveryStatus.CANCELLED) {
        entry.cancelled += count;
      }
    }

    return {
      items: volunteers.map((volunteer) => ({
        ...volunteer,
        stats: stats.get(volunteer.id) ?? { active: 0, delivered: 0, cancelled: 0, total: 0 },
      })),
      pagination: buildPagination(total, query.page, query.limit),
    };
  }

  private assertVolunteer(actor: AuthUser): void {
    if (actor.role !== Role.VOLUNTEER) {
      throw new ForbiddenException({
        code: 'VOLUNTEER_ONLY',
        message: 'This endpoint is only available to volunteers.',
      });
    }
  }
}
