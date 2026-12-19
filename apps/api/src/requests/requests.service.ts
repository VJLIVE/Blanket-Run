import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  OrganisationType,
  Prisma,
  Role,
} from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { buildPagination, toPagination } from '../common/dto/pagination.dto';
import { generateReference } from '../common/utils/reference';
import { toJsonValue } from '../common/utils/json';
import {
  CreateRequestDto,
  DecisionDto,
  QueryRequestsDto,
} from './dto/requests.dto';

const REQUEST_INCLUDE = {
  organisation: {
    select: {
      id: true,
      name: true,
      city: true,
      type: true,
      addressLine1: true,
      postcode: true,
      contactPhone: true,
    },
  },
  requestedBy: { select: { id: true, fullName: true, email: true } },
  decidedBy: { select: { id: true, fullName: true } },
  items: {
    orderBy: { itemType: 'asc' as const },
    select: { id: true, itemType: true, quantity: true, allocatedQuantity: true },
  },
  allocations: {
    orderBy: { createdAt: 'asc' as const },
    select: {
      id: true,
      quantity: true,
      organisationId: true,
      releasedAt: true,
      createdAt: true,
      organisation: { select: { id: true, name: true } },
      inventoryItem: { select: { id: true, itemType: true, variant: true } },
      delivery: { select: { id: true, reference: true, status: true } },
    },
  },
} satisfies Prisma.RequestInclude;

type RequestWithRelations = Prisma.RequestGetPayload<{ include: typeof REQUEST_INCLUDE }>;

@Injectable()
export class RequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  serialize(request: RequestWithRelations) {
    return {
      ...request,
      items: request.items.map((item) => ({
        ...item,
        remainingQuantity: Math.max(0, item.quantity - item.allocatedQuantity),
      })),
    };
  }

  async create(dto: CreateRequestDto, actor: AuthUser) {
    if (actor.role !== Role.SHELTER || !actor.organisationId) {
      throw new ForbiddenException({
        code: 'REQUEST_CREATE_FORBIDDEN',
        message: 'Only shelters can ask for supplies.',
      });
    }

    const organisation = await this.prisma.organisation.findUnique({
      where: { id: actor.organisationId },
    });
    if (!organisation || !organisation.isActive || organisation.type !== OrganisationType.SHELTER) {
      throw new ConflictException({
        code: 'SHELTER_INACTIVE',
        message: 'Your organisation must be active to ask for supplies.',
      });
    }

    const seen = new Set<string>();
    for (const item of dto.items) {
      if (seen.has(item.itemType)) {
        throw new BadRequestException({
          code: 'DUPLICATE_ITEM_TYPE',
          message: 'Choose each item once per request.',
          details: { itemType: item.itemType },
        });
      }
      seen.add(item.itemType);
    }

    const request = await this.prisma.request.create({
      data: {
        reference: generateReference('REQ'),
        organisationId: actor.organisationId,
        requestedById: actor.id,
        priority: dto.priority ?? 'NORMAL',
        neededBy: dto.neededBy ? new Date(dto.neededBy) : null,
        notes: dto.notes?.trim() || null,
        items: {
          create: dto.items.map((item) => ({
            itemType: item.itemType,
            quantity: item.quantity,
          })),
        },
      },
      include: REQUEST_INCLUDE,
    });

    await this.audit.log({
      actorId: actor.id,
      action: 'request.created',
      entityType: 'request',
      entityId: request.id,
          summary: `${actor.fullName} asked for supplies for ${organisation.name}`,
      metadata: toJsonValue({
        reference: request.reference,
        priority: request.priority,
        items: dto.items,
      }),
    });

    return this.serialize(request);
  }

  async list(query: QueryRequestsDto, actor: AuthUser) {
    if (actor.role === Role.VOLUNTEER) {
      throw new ForbiddenException({
        code: 'REQUEST_VIEW_FORBIDDEN',
        message: 'Volunteers cannot view shelter requests.',
      });
    }

    const filters: Prisma.RequestWhereInput[] = [await this.scopeWhere(actor)];
    if (query.status) {
      filters.push({ status: query.status });
    }
    if (query.priority) {
      filters.push({ priority: query.priority });
    }
    if (query.organisationId) {
      if (actor.role !== Role.ADMIN && query.organisationId !== actor.organisationId) {
        throw new ForbiddenException({
          code: 'REQUEST_SCOPE_FORBIDDEN',
          message: 'You can only filter requests for your own organisation.',
        });
      }
      filters.push({ organisationId: query.organisationId });
    }
    if (query.search) {
      filters.push({
        OR: [
          { reference: { contains: query.search, mode: 'insensitive' } },
          { organisation: { name: { contains: query.search, mode: 'insensitive' } } },
          { organisation: { city: { contains: query.search, mode: 'insensitive' } } },
          { notes: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }

    const where: Prisma.RequestWhereInput = { AND: filters };

    const [total, items] = await this.prisma.$transaction([
      this.prisma.request.count({ where }),
      this.prisma.request.findMany({
        where,
        include: REQUEST_INCLUDE,
        orderBy: { createdAt: 'desc' },
        ...toPagination(query.page, query.limit),
      }),
    ]);

    return {
      items: items.map((request) => this.serialize(request)),
      pagination: buildPagination(total, query.page, query.limit),
    };
  }

  async get(id: string, actor: AuthUser) {
    const request = await this.findRequest(id);
    await this.assertCanView(request, actor);
    return this.serialize(request);
  }

  async approve(id: string, dto: DecisionDto, actor: AuthUser) {
    return this.decide(id, dto, actor, 'APPROVED');
  }

  async reject(id: string, dto: DecisionDto, actor: AuthUser) {
    if (!dto.notes?.trim()) {
      throw new BadRequestException({
        code: 'REJECTION_REASON_REQUIRED',
        message: 'Choose a reason before rejecting this request.',
      });
    }
    return this.decide(id, dto, actor, 'REJECTED');
  }

  async cancel(id: string, actor: AuthUser) {
    if (actor.role !== Role.SHELTER || !actor.organisationId) {
      throw new ForbiddenException({
        code: 'REQUEST_CANCEL_FORBIDDEN',
        message: 'Only the requesting shelter can cancel a request.',
      });
    }

    const request = await this.findRequest(id);
    if (request.organisationId !== actor.organisationId) {
      throw new ForbiddenException({
        code: 'REQUEST_CANCEL_FORBIDDEN',
        message: 'You can only cancel your own organisation’s requests.',
      });
    }
    if (!['PENDING', 'APPROVED'].includes(request.status)) {
      throw new ConflictException({
        code: 'REQUEST_NOT_CANCELLABLE',
        message:
          'Only pending or approved requests can be cancelled. Contact an administrator about allocated deliveries.',
        details: { status: request.status },
      });
    }

    const updated = await this.prisma.request.updateMany({
      where: { id, status: { in: ['PENDING', 'APPROVED'] } },
      data: { status: 'CANCELLED' },
    });
    if (updated.count !== 1) {
      throw new ConflictException({
        code: 'REQUEST_NOT_CANCELLABLE',
        message: 'This request changed while you were cancelling it. Refresh and try again.',
      });
    }

    await this.audit.log({
      actorId: actor.id,
      action: 'request.cancelled',
      entityType: 'request',
      entityId: request.id,
          summary: `${actor.fullName} cancelled a supply request`,
    });

    return this.get(id, actor);
  }

  private async decide(
    id: string,
    dto: DecisionDto,
    actor: AuthUser,
    nextStatus: 'APPROVED' | 'REJECTED',
  ) {
    if (actor.role !== Role.ADMIN && actor.role !== Role.COLLECTION_CENTRE) {
      throw new ForbiddenException({
        code: 'REQUEST_DECISION_FORBIDDEN',
        message: 'Only administrators and collection centres can review requests.',
      });
    }

    const request = await this.findRequest(id);
    if (actor.role === Role.COLLECTION_CENTRE) {
      await this.assertCentreRelevance(request, actor);
    }
    if (request.status !== 'PENDING') {
      throw new ConflictException({
        code: 'REQUEST_NOT_PENDING',
        message: 'Only pending requests can be approved or rejected.',
        details: { status: request.status },
      });
    }

    const result = await this.prisma.request.updateMany({
      where: { id, status: 'PENDING' },
      data: {
        status: nextStatus,
        decidedById: actor.id,
        decidedAt: new Date(),
        decisionNotes: dto.notes?.trim() || null,
      },
    });
    if (result.count !== 1) {
      throw new ConflictException({
        code: 'REQUEST_ALREADY_DECIDED',
        message: 'This request was already handled by another person.',
      });
    }

    await this.audit.log({
      actorId: actor.id,
      action: nextStatus === 'APPROVED' ? 'request.approved' : 'request.rejected',
      entityType: 'request',
      entityId: request.id,
          summary: `${actor.fullName} ${nextStatus === 'APPROVED' ? 'approved a supply request' : 'could not approve a supply request'}`,
      metadata: { notes: dto.notes ?? null },
    });

    return this.get(id, actor);
  }

  private async findRequest(id: string): Promise<RequestWithRelations> {
    const request = await this.prisma.request.findUnique({
      where: { id },
      include: REQUEST_INCLUDE,
    });
    if (!request) {
      throw new NotFoundException({
        code: 'REQUEST_NOT_FOUND',
        message: 'This request could not be found.',
      });
    }
    return request;
  }

  private async scopeWhere(actor: AuthUser): Promise<Prisma.RequestWhereInput> {
    if (actor.role === Role.ADMIN) {
      return {};
    }
    if (actor.role === Role.SHELTER) {
      return actor.organisationId
        ? { organisationId: actor.organisationId }
        : { id: { equals: '00000000-0000-0000-0000-000000000000' } };
    }
    if (actor.role === Role.COLLECTION_CENTRE && actor.organisationId) {
      const itemTypes = await this.centreItemTypes(actor.organisationId);
      const matchingDemand: Prisma.RequestWhereInput =
        itemTypes.length > 0
          ? {
              status: { in: ['PENDING', 'APPROVED'] },
              items: { some: { itemType: { in: itemTypes } } },
            }
          : {};
      return {
        OR: [
          matchingDemand,
          { allocations: { some: { organisationId: actor.organisationId } } },
        ].filter((clause) => Object.keys(clause).length > 0),
      };
    }
    return { id: { equals: '00000000-0000-0000-0000-000000000000' } };
  }

  private async assertCanView(request: RequestWithRelations, actor: AuthUser): Promise<void> {
    if (actor.role === Role.ADMIN) {
      return;
    }
    if (actor.role === Role.SHELTER) {
      if (request.organisationId === actor.organisationId) {
        return;
      }
    }
    if (actor.role === Role.COLLECTION_CENTRE && actor.organisationId) {
      const visible = await this.canCentreView(request, actor.organisationId);
      if (visible) {
        return;
      }
    }
    throw new ForbiddenException({
      code: 'REQUEST_VIEW_FORBIDDEN',
      message: 'You do not have access to this request.',
    });
  }

  private async canCentreView(
    request: RequestWithRelations,
    organisationId: string,
  ): Promise<boolean> {
    if (request.allocations.some((allocation) => allocation.organisationId === organisationId)) {
      return true;
    }
    if (!['PENDING', 'APPROVED'].includes(request.status)) {
      return false;
    }
    const itemTypes = await this.centreItemTypes(organisationId);
    return request.items.some((item) => itemTypes.includes(item.itemType));
  }

  private async assertCentreRelevance(
    request: RequestWithRelations,
    actor: AuthUser,
  ): Promise<void> {
    if (!actor.organisationId) {
      throw new ForbiddenException({
        code: 'ORGANISATION_REQUIRED',
        message: 'Your account is not linked to a collection centre.',
      });
    }
    const itemTypes = await this.centreItemTypes(actor.organisationId);
    if (!request.items.some((item) => itemTypes.includes(item.itemType))) {
      throw new ForbiddenException({
        code: 'REQUEST_NOT_RELEVANT',
        message: 'This request does not match any supplies held by your collection centre.',
      });
    }
  }

  private async centreItemTypes(organisationId: string) {
    const rows = await this.prisma.inventoryItem.findMany({
      where: { organisationId, isActive: true },
      distinct: ['itemType'],
      select: { itemType: true },
    });
    return rows.map((row) => row.itemType);
  }
}
