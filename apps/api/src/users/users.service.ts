import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { OrganisationType, Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { AuthUser } from '../common/decorators/current-user.decorator';
import { buildPagination, toPagination } from '../common/dto/pagination.dto';
import { toJsonValue } from '../common/utils/json';
import { CreateUserDto, QueryUsersDto, UpdateUserDto } from './dto/users.dto';

const USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  role: true,
  organisationId: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  organisation: { select: { id: true, name: true, type: true, city: true } },
} satisfies Prisma.UserSelect;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(query: QueryUsersDto) {
    const where: Prisma.UserWhereInput = {};
    if (query.role) {
      where.role = query.role;
    }
    if (query.isActive !== undefined) {
      where.isActive = query.isActive;
    }
    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { organisation: { name: { contains: query.search, mode: 'insensitive' } } },
      ];
    }

    const [total, items] = await this.prisma.$transaction([
      this.prisma.user.count({ where }),
      this.prisma.user.findMany({
        where,
        select: USER_SELECT,
        orderBy: [{ role: 'asc' }, { createdAt: 'desc' }],
        ...toPagination(query.page, query.limit),
      }),
    ]);

    return { items, pagination: buildPagination(total, query.page, query.limit) };
  }

  async create(dto: CreateUserDto, actor: AuthUser) {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException({
        code: 'EMAIL_IN_USE',
        message: 'An account with this email address already exists.',
      });
    }

    await this.assertOrganisationAssignment(dto.role, dto.organisationId);
    const passwordHash = await bcrypt.hash(dto.password, 12);

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        fullName: dto.fullName.trim(),
        role: dto.role,
        organisationId: dto.organisationId ?? null,
      },
      select: USER_SELECT,
    });

    await this.audit.log({
      actorId: actor.id,
      action: 'user.created',
      entityType: 'user',
      entityId: user.id,
      summary: `${actor.fullName} added ${user.fullName} as ${user.role === 'COLLECTION_CENTRE' ? 'a collection centre' : user.role === 'SHELTER' ? 'a shelter' : user.role === 'VOLUNTEER' ? 'a volunteer' : 'an administrator'}`,
      metadata: { email: user.email, role: user.role, organisationId: user.organisationId },
    });

    return user;
  }

  async update(id: string, dto: UpdateUserDto, actor: AuthUser) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });
    }

    const isSelf = id === actor.id;
    if (isSelf && dto.isActive === false) {
      throw new BadRequestException({
        code: 'CANNOT_DEACTIVATE_SELF',
        message: 'You cannot deactivate your own account.',
      });
    }
    if (isSelf && dto.role && dto.role !== target.role) {
      throw new BadRequestException({
        code: 'CANNOT_CHANGE_OWN_ROLE',
        message: 'You cannot change your own role.',
      });
    }

    const removingAdmin =
      target.role === Role.ADMIN &&
      ((dto.role && dto.role !== Role.ADMIN) || dto.isActive === false);
    if (removingAdmin) {
      const remainingAdmins = await this.prisma.user.count({
        where: { role: Role.ADMIN, isActive: true, id: { not: target.id } },
      });
      if (remainingAdmins === 0) {
        throw new ConflictException({
          code: 'LAST_ADMIN',
          message: 'At least one active administrator is required.',
        });
      }
    }

    const nextRole = dto.role ?? target.role;
    const nextOrganisationId =
      dto.organisationId !== undefined ? dto.organisationId : target.organisationId;

    if (dto.role !== undefined || dto.organisationId !== undefined) {
      await this.assertOrganisationAssignment(nextRole, nextOrganisationId ?? undefined);
      if (nextRole !== Role.COLLECTION_CENTRE && nextRole !== Role.SHELTER) {
        if (dto.organisationId) {
          throw new BadRequestException({
            code: 'ORGANISATION_NOT_ALLOWED',
            message: 'Only collection centre and shelter users can belong to an organisation.',
          });
        }
      }
    }

    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.role !== undefined || dto.organisationId !== undefined
          ? { organisationId: dto.organisationId ?? null }
          : {}),
      },
      select: USER_SELECT,
    });

    await this.audit.log({
      actorId: actor.id,
      action: 'user.updated',
      entityType: 'user',
      entityId: updated.id,
      summary: `${actor.fullName} updated ${updated.fullName}`,
      metadata: toJsonValue({ changes: dto }),
    });

    return updated;
  }

  private async assertOrganisationAssignment(role: Role, organisationId?: string): Promise<void> {
    if (role !== Role.COLLECTION_CENTRE && role !== Role.SHELTER) {
      return;
    }
    if (!organisationId) {
      throw new BadRequestException({
        code: 'ORGANISATION_REQUIRED',
        message: 'This role must be linked to a centre or shelter.',
      });
    }
    const expectedType =
      role === Role.COLLECTION_CENTRE
        ? OrganisationType.COLLECTION_CENTRE
        : OrganisationType.SHELTER;
    const organisation = await this.prisma.organisation.findUnique({
      where: { id: organisationId },
    });
    if (!organisation || !organisation.isActive || organisation.type !== expectedType) {
      throw new BadRequestException({
        code: 'INVALID_ORGANISATION',
        message: 'Choose an active centre or shelter that matches this role.',
      });
    }
  }
}
