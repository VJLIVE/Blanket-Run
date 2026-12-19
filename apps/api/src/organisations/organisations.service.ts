import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Organisation, Prisma, Role } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { StorageService } from '../storage/storage.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { buildPagination, toPagination } from '../common/dto/pagination.dto';
import { toJsonValue } from '../common/utils/json';
import {
  CreateOrganisationDto,
  QueryOrganisationsDto,
  UpdateOrganisationDto,
} from './dto/organisations.dto';

export type OrganisationRecord = Organisation & {
  _count?: { users: number; inventoryItems: number };
};

@Injectable()
export class OrganisationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
  ) {}

  private serialize(organisation: OrganisationRecord) {
    const { logoKey, logoMimeType: _logoMimeType, ...rest } = organisation;
    return {
      ...rest,
      logoUrl: logoKey ? `/api/v1/organisations/${organisation.id}/logo?v=${organisation.updatedAt.getTime()}` : null,
      _count: rest._count,
    };
  }

  async list(query: QueryOrganisationsDto, actor: AuthUser) {
    const where: Prisma.OrganisationWhereInput = {};
    if (query.type) {
      where.type = query.type;
    }
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { city: { contains: query.search, mode: 'insensitive' } },
        { contactName: { contains: query.search, mode: 'insensitive' } },
        { postcode: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    } else if (actor.role !== Role.ADMIN) {
      where.isActive = true;
    }

    const [total, items] = await this.prisma.$transaction([
      this.prisma.organisation.count({ where }),
      this.prisma.organisation.findMany({
        where,
        orderBy: { name: 'asc' },
        include: { _count: { select: { users: true, inventoryItems: true } } },
        ...toPagination(query.page, query.limit),
      }),
    ]);

    return {
      items: items.map((organisation) => this.serialize(organisation)),
      pagination: buildPagination(total, query.page, query.limit),
    };
  }

  async get(id: string, actor: AuthUser) {
    const organisation = await this.prisma.organisation.findUnique({
      where: { id },
      include: { _count: { select: { users: true, inventoryItems: true } } },
    });
    if (!organisation) {
      throw new NotFoundException({
        code: 'ORGANISATION_NOT_FOUND',
        message: 'This centre or shelter could not be found.',
      });
    }
    if (
      !organisation.isActive &&
      actor.role !== Role.ADMIN &&
      actor.organisationId !== organisation.id
    ) {
      throw new NotFoundException({
        code: 'ORGANISATION_NOT_FOUND',
        message: 'This centre or shelter could not be found.',
      });
    }
    return this.serialize(organisation);
  }

  async create(dto: CreateOrganisationDto, actor: AuthUser) {
    const organisation = await this.prisma.organisation.create({
      data: {
        name: dto.name.trim(),
        type: dto.type,
        contactName: dto.contactName.trim(),
        contactEmail: dto.contactEmail.toLowerCase().trim(),
        contactPhone: dto.contactPhone.trim(),
        addressLine1: dto.addressLine1.trim(),
        addressLine2: dto.addressLine2?.trim() || null,
        city: dto.city.trim(),
        region: dto.region?.trim() || null,
        postcode: dto.postcode.trim(),
        country: dto.country?.trim() || 'United Kingdom',
        latitude: dto.latitude ?? null,
        longitude: dto.longitude ?? null,
      },
    });

    await this.audit.log({
      actorId: actor.id,
      action: 'organisation.created',
      entityType: 'organisation',
      entityId: organisation.id,
      summary: `${actor.fullName} created ${organisation.name}`,
      metadata: { type: organisation.type },
    });

    return this.serialize(organisation);
  }

  async update(id: string, dto: UpdateOrganisationDto, actor: AuthUser) {
    const organisation = await this.prisma.organisation.findUnique({ where: { id } });
    if (!organisation) {
      throw new NotFoundException({
        code: 'ORGANISATION_NOT_FOUND',
        message: 'This centre or shelter could not be found.',
      });
    }

    const isAdmin = actor.role === Role.ADMIN;
    const isOwnOrganisation = actor.organisationId === organisation.id;
    if (!isAdmin) {
      if (
        !isOwnOrganisation ||
        (actor.role !== Role.COLLECTION_CENTRE && actor.role !== Role.SHELTER)
      ) {
        throw new ForbiddenException({
          code: 'ORGANISATION_UPDATE_FORBIDDEN',
          message: 'You can only update your own details.',
        });
      }
      if (dto.isActive !== undefined) {
        throw new ForbiddenException({
          code: 'ORGANISATION_STATUS_FORBIDDEN',
          message: 'Only administrators can pause or restore a centre or shelter.',
        });
      }
    }

    const updated = await this.prisma.organisation.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.contactName !== undefined ? { contactName: dto.contactName.trim() } : {}),
        ...(dto.contactEmail !== undefined
          ? { contactEmail: dto.contactEmail.toLowerCase().trim() }
          : {}),
        ...(dto.contactPhone !== undefined ? { contactPhone: dto.contactPhone.trim() } : {}),
        ...(dto.addressLine1 !== undefined ? { addressLine1: dto.addressLine1.trim() } : {}),
        ...(dto.addressLine2 !== undefined ? { addressLine2: dto.addressLine2?.trim() || null } : {}),
        ...(dto.city !== undefined ? { city: dto.city.trim() } : {}),
        ...(dto.region !== undefined ? { region: dto.region?.trim() || null } : {}),
        ...(dto.postcode !== undefined ? { postcode: dto.postcode.trim() } : {}),
        ...(dto.country !== undefined ? { country: dto.country.trim() } : {}),
        ...(dto.latitude !== undefined ? { latitude: dto.latitude } : {}),
        ...(dto.longitude !== undefined ? { longitude: dto.longitude } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: { _count: { select: { users: true, inventoryItems: true } } },
    });

    await this.audit.log({
      actorId: actor.id,
      action: 'organisation.updated',
      entityType: 'organisation',
      entityId: updated.id,
      summary: `${actor.fullName} updated ${updated.name}`,
      metadata: toJsonValue({ changes: dto }),
    });

    return this.serialize(updated);
  }

  async setLogo(id: string, file: Express.Multer.File, actor: AuthUser) {
    const organisation = await this.prisma.organisation.findUnique({ where: { id } });
    if (!organisation) {
      throw new NotFoundException({
        code: 'ORGANISATION_NOT_FOUND',
        message: 'This centre or shelter could not be found.',
      });
    }
    if (actor.role !== Role.ADMIN && actor.organisationId !== id) {
      throw new ForbiddenException({
        code: 'ORGANISATION_LOGO_FORBIDDEN',
        message: 'You can only change your own organisation logo.',
      });
    }
    if (!file) {
      throw new BadRequestException({
        code: 'FILE_REQUIRED',
        message: 'Choose an image to upload.',
      });
    }

    const extension = this.storage.extensionFor(file.mimetype);
    const key = `logos/${id}/${randomUUID()}.${extension}`;
    await this.storage.put(key, file.buffer, file.mimetype);

    if (organisation.logoKey) {
      await this.storage.delete(organisation.logoKey);
    }

    const updated = await this.prisma.organisation.update({
      where: { id },
      data: { logoKey: key, logoMimeType: file.mimetype },
      include: { _count: { select: { users: true, inventoryItems: true } } },
    });

    await this.audit.log({
      actorId: actor.id,
      action: 'organisation.logo_updated',
      entityType: 'organisation',
      entityId: id,
      summary: `${actor.fullName} updated the logo for ${updated.name}`,
    });

    return this.serialize(updated);
  }

  async getLogo(id: string) {
    const organisation = await this.prisma.organisation.findUnique({ where: { id } });
    if (!organisation?.logoKey) {
      throw new NotFoundException({
        code: 'LOGO_NOT_FOUND',
        message: 'This centre or shelter does not have a logo.',
      });
    }
    const file = await this.storage.get(organisation.logoKey);
    if (!file) {
      throw new NotFoundException({
        code: 'LOGO_NOT_FOUND',
        message: 'This centre or shelter does not have a logo.',
      });
    }
    return {
      body: file.body,
      contentType: organisation.logoMimeType ?? file.contentType ?? 'application/octet-stream',
    };
  }
}
