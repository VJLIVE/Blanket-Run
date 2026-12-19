import { ItemType, OrganisationType, PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { INestApplication } from '@nestjs/common';

export const PASSWORD = 'Password123!';

export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

export async function createUser(
  prisma: PrismaClient,
  options: {
    email: string;
    role: Role;
    fullName?: string;
    organisationId?: string | null;
    isActive?: boolean;
    password?: string;
  },
) {
  const passwordHash = await bcrypt.hash(options.password ?? PASSWORD, 4);
  return prisma.user.create({
    data: {
      email: options.email,
      passwordHash,
      fullName: options.fullName ?? options.email.split('@')[0],
      role: options.role,
      organisationId: options.organisationId ?? null,
      isActive: options.isActive ?? true,
    },
  });
}

export async function createOrganisation(
  prisma: PrismaClient,
  type: OrganisationType,
  name: string,
) {
  return prisma.organisation.create({
    data: {
      name,
      type,
      contactName: 'Test Contact',
      contactEmail: `${name.toLowerCase().replace(/[^a-z]/g, '')}@example.org`,
      contactPhone: '+44 7700 900000',
      addressLine1: '1 Test Street',
      city: 'Testville',
      postcode: 'TE1 1ST',
    },
  });
}

export async function login(
  app: INestApplication,
  email: string,
  password = PASSWORD,
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password });
  if (response.status !== 200) {
    throw new Error(`Login failed for ${email}: ${response.status} ${JSON.stringify(response.body)}`);
  }
  return response.body.data.accessToken as string;
}

export interface BaseFixture {
  admin: Awaited<ReturnType<typeof createUser>>;
  centreOrg: Awaited<ReturnType<typeof createOrganisation>>;
  centreUser: Awaited<ReturnType<typeof createUser>>;
  shelterOrg: Awaited<ReturnType<typeof createOrganisation>>;
  shelterUser: Awaited<ReturnType<typeof createUser>>;
  volunteer: Awaited<ReturnType<typeof createUser>>;
  adminToken: string;
  centreToken: string;
  shelterToken: string;
  volunteerToken: string;
}

export async function createBaseFixture(
  app: INestApplication,
  prisma: PrismaClient,
): Promise<BaseFixture> {
  const centreOrg = await createOrganisation(
    prisma,
    OrganisationType.COLLECTION_CENTRE,
    'Test Collection Centre',
  );
  const shelterOrg = await createOrganisation(
    prisma,
    OrganisationType.SHELTER,
    'Test Shelter',
  );
  const admin = await createUser(prisma, {
    email: 'admin@test.org',
    role: Role.ADMIN,
    fullName: 'Admin User',
  });
  const centreUser = await createUser(prisma, {
    email: 'centre@test.org',
    role: Role.COLLECTION_CENTRE,
    fullName: 'Centre User',
    organisationId: centreOrg.id,
  });
  const shelterUser = await createUser(prisma, {
    email: 'shelter@test.org',
    role: Role.SHELTER,
    fullName: 'Shelter User',
    organisationId: shelterOrg.id,
  });
  const volunteer = await createUser(prisma, {
    email: 'volunteer@test.org',
    role: Role.VOLUNTEER,
    fullName: 'Volunteer User',
  });

  return {
    admin,
    centreOrg,
    centreUser,
    shelterOrg,
    shelterUser,
    volunteer,
    adminToken: await login(app, admin.email),
    centreToken: await login(app, centreUser.email),
    shelterToken: await login(app, shelterUser.email),
    volunteerToken: await login(app, volunteer.email),
  };
}

export async function createInventoryItem(
  prisma: PrismaClient,
  organisationId: string,
  options: {
    itemType?: ItemType;
    totalQuantity: number;
    reservedQuantity?: number;
    variant?: string;
  },
) {
  return prisma.inventoryItem.create({
    data: {
      organisationId,
      itemType: options.itemType ?? ItemType.BLANKET,
      variant: options.variant ?? '',
      totalQuantity: options.totalQuantity,
      reservedQuantity: options.reservedQuantity ?? 0,
      lowStockThreshold: 5,
    },
  });
}

export async function createRequest(
  prisma: PrismaClient,
  options: {
    organisationId: string;
    requestedById: string;
    status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALLOCATED' | 'FULFILLED' | 'CANCELLED';
    items: Array<{ itemType: ItemType; quantity: number }>;
    priority?: 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
  },
) {
  return prisma.request.create({
    data: {
      reference: `REQ-TEST-${randomUUID().slice(0, 8).toUpperCase()}`,
      organisationId: options.organisationId,
      requestedById: options.requestedById,
      status: options.status ?? 'PENDING',
      priority: options.priority ?? 'NORMAL',
      items: { create: options.items },
    },
    include: { items: true },
  });
}
