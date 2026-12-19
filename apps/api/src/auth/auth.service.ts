import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { OrganisationType, Prisma, Role } from '@prisma/client';
import { createHash, randomBytes } from 'crypto';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';

interface RequestMetadata {
  userAgent?: string;
  ipAddress?: string;
}

const USER_WITH_ORG = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  role: true,
  organisationId: true,
  isActive: true,
  createdAt: true,
  organisation: { select: { id: true, name: true, type: true, city: true } },
} satisfies Prisma.UserSelect;

type UserWithOrganisation = Prisma.UserGetPayload<{ select: typeof USER_WITH_ORG }>;

export interface AuthSession {
  user: UserWithOrganisation;
  accessToken: string;
  refreshToken: string;
  accessExpiresInSeconds: number;
  refreshExpiresInSeconds: number;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async register(dto: RegisterDto, metadata: RequestMetadata): Promise<AuthSession> {
    const email = dto.email.toLowerCase().trim();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException({
        code: 'EMAIL_IN_USE',
        message: 'An account with this email address already exists.',
      });
    }

    const organisationType =
      dto.role === Role.COLLECTION_CENTRE
        ? OrganisationType.COLLECTION_CENTRE
        : dto.role === Role.SHELTER
          ? OrganisationType.SHELTER
          : null;

    if (organisationType) {
      this.requireOrganisationDetails(dto);
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    let user: UserWithOrganisation;
    try {
      user = await this.prisma.$transaction(async (tx) => {
        let organisationId: string | null = null;
        if (organisationType) {
          const organisation = await tx.organisation.create({
            data: {
              name: dto.organisationName!.trim(),
              type: organisationType,
              contactName: dto.contactName!.trim(),
              contactEmail: dto.contactEmail!.toLowerCase().trim(),
              contactPhone: dto.contactPhone!.trim(),
              addressLine1: dto.addressLine1!.trim(),
              addressLine2: dto.addressLine2?.trim() || null,
              city: dto.city!.trim(),
              region: dto.region?.trim() || null,
              postcode: dto.postcode!.trim(),
            },
          });
          organisationId = organisation.id;
        }

        return tx.user.create({
          data: {
            email,
            passwordHash,
            fullName: dto.fullName.trim(),
            phone: dto.phone?.trim() || null,
            role: dto.role,
            organisationId,
          },
          select: USER_WITH_ORG,
        });
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException({
          code: 'EMAIL_IN_USE',
          message: 'An account with this email address already exists.',
        });
      }
      throw error;
    }

    await this.audit.log({
      actorId: user.id,
      action: 'auth.registered',
      entityType: 'user',
      entityId: user.id,
          summary: `${user.fullName} joined as ${user.role === 'COLLECTION_CENTRE' ? 'a collection centre' : user.role === 'SHELTER' ? 'a shelter' : user.role === 'VOLUNTEER' ? 'a volunteer' : 'an administrator'}`,
      metadata: { role: user.role, organisationId: user.organisationId },
    });

    return this.issueSession(user, metadata);
  }

  async login(dto: LoginDto, metadata: RequestMetadata): Promise<AuthSession> {
    const email = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email },
      select: { ...USER_WITH_ORG, passwordHash: true },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect.',
      });
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Email or password is incorrect.',
      });
    }

    const { passwordHash: _passwordHash, ...publicUser } = user;

    await this.audit.log({
      actorId: user.id,
      action: 'auth.login',
      entityType: 'user',
      entityId: user.id,
      summary: `${user.fullName} signed in`,
      metadata: { role: user.role },
    });

    return this.issueSession(publicUser, metadata);
  }

  async refresh(rawRefreshToken: string | undefined, metadata: RequestMetadata): Promise<AuthSession> {
    if (!rawRefreshToken) {
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_MISSING',
        message: 'No active session was found. Please sign in again.',
      });
    }

    const session = await this.prisma.session.findUnique({
      where: { tokenHash: hashToken(rawRefreshToken) },
      include: { user: { select: USER_WITH_ORG } },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now() ||
      !session.user.isActive
    ) {
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'Your session has expired. Please sign in again.',
      });
    }

    const revoked = await this.prisma.session.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (revoked.count !== 1) {
      throw new UnauthorizedException({
        code: 'SESSION_EXPIRED',
        message: 'Your session has expired. Please sign in again.',
      });
    }

    return this.issueSession(session.user, metadata);
  }

  async logout(rawRefreshToken: string | undefined): Promise<void> {
    if (!rawRefreshToken) {
      return;
    }
    await this.prisma.session.updateMany({
      where: { tokenHash: hashToken(rawRefreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string): Promise<UserWithOrganisation> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: USER_WITH_ORG,
    });
    if (!user) {
      throw new UnauthorizedException({ code: 'ACCOUNT_NOT_FOUND', message: 'Account not found.' });
    }
    return user;
  }

  private async issueSession(
    user: UserWithOrganisation,
    metadata: RequestMetadata,
  ): Promise<AuthSession> {
    const accessTtlMinutes = this.configService.get<number>('ACCESS_TOKEN_TTL_MINUTES') ?? 15;
    const refreshTtlDays = this.configService.get<number>('REFRESH_TOKEN_TTL_DAYS') ?? 7;

    const accessToken = await this.jwtService.signAsync(
      { sub: user.id, email: user.email, role: user.role, type: 'access' },
      { expiresIn: accessTtlMinutes * 60 },
    );
    const refreshToken = randomBytes(48).toString('base64url');

    await this.prisma.$transaction([
      this.prisma.session.deleteMany({
        where: { userId: user.id, expiresAt: { lt: new Date() } },
      }),
      this.prisma.session.create({
        data: {
          userId: user.id,
          tokenHash: hashToken(refreshToken),
          expiresAt: new Date(Date.now() + refreshTtlDays * 24 * 60 * 60 * 1000),
          userAgent: metadata.userAgent?.slice(0, 255),
          ipAddress: metadata.ipAddress?.slice(0, 64),
        },
      }),
    ]);

    return {
      user,
      accessToken,
      refreshToken,
      accessExpiresInSeconds: accessTtlMinutes * 60,
      refreshExpiresInSeconds: refreshTtlDays * 24 * 60 * 60,
    };
  }

  private requireOrganisationDetails(dto: RegisterDto): void {
    const required: Array<keyof RegisterDto> = [
      'organisationName',
      'contactName',
      'contactEmail',
      'contactPhone',
      'addressLine1',
      'city',
      'postcode',
    ];
    const missing = required.filter((field) => !dto[field]);
    if (missing.length > 0) {
      throw new BadRequestException({
        code: 'MISSING_ORGANISATION_DETAILS',
        message: 'Organisation details are required for this role.',
        details: missing,
      });
    }
  }
}
