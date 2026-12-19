import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationQueryDto, buildPagination, toPagination } from '../common/dto/pagination.dto';

type DbClient = PrismaService | Prisma.TransactionClient;
type AnyPrismaClient = PrismaClient;

export interface AuditEventInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  metadata?: Prisma.InputJsonValue;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(event: AuditEventInput, client: DbClient = this.prisma): Promise<void> {
    await (client as AnyPrismaClient).auditLog.create({
      data: {
        actorId: event.actorId ?? null,
        action: event.action,
        entityType: event.entityType,
        entityId: event.entityId ?? null,
        summary: event.summary,
        metadata: event.metadata,
      },
    });
  }

  async list(
    query: PaginationQueryDto & { action?: string; search?: string },
  ) {
    const where: Prisma.AuditLogWhereInput = {};
    if (query.action) {
      where.action = { contains: query.action, mode: 'insensitive' };
    }
    if (query.search) {
      where.OR = [
        { summary: { contains: query.search, mode: 'insensitive' } },
        { entityType: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [total, items] = await this.prisma.$transaction([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({
        where,
        include: { actor: { select: { id: true, fullName: true, role: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        ...toPagination(query.page, query.limit),
      }),
    ]);

    return {
      items,
      pagination: buildPagination(total, query.page, query.limit),
    };
  }
}
