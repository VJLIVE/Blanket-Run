import { INestApplication } from '@nestjs/common';
import { ItemType } from '@prisma/client';
import request from 'supertest';
import { bearer, createBaseFixture, createInventoryItem } from './utils/fixtures';
import { createTestApp, resetDatabase, TestContext } from './utils/test-app';

describe('Inventory management (e2e)', () => {
  let context: TestContext;
  let app: INestApplication;

  beforeAll(async () => {
    context = await createTestApp();
    app = context.app;
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(context.prisma);
  });

  it('lets a collection centre publish inventory with computed availability', async () => {
    const fixture = await createBaseFixture(app, context.prisma);

    const created = await request(app.getHttpServer())
      .post('/api/v1/inventory')
      .set(bearer(fixture.centreToken))
      .send({
        itemType: ItemType.BLANKET,
        variant: 'Single / adult',
        description: 'Washed and bagged.',
        totalQuantity: 40,
        lowStockThreshold: 8,
      })
      .expect(201);

    expect(created.body.data).toMatchObject({
      itemType: 'BLANKET',
      variant: 'Single / adult',
      totalQuantity: 40,
      reservedQuantity: 0,
      availableQuantity: 40,
      isLowStock: false,
      organisation: { id: fixture.centreOrg.id },
    });

    const list = await request(app.getHttpServer())
      .get(`/api/v1/inventory?organisationId=${fixture.centreOrg.id}`)
      .set(bearer(fixture.shelterToken))
      .expect(200);

    expect(list.body.data).toHaveLength(1);
    expect(list.body.meta.pagination.total).toBe(1);

    const availableOnly = await request(app.getHttpServer())
      .get('/api/v1/inventory?availableOnly=true')
      .set(bearer(fixture.shelterToken))
      .expect(200);
    expect(availableOnly.body.data[0].availableQuantity).toBe(40);
  });

  it('allows administrators to publish for any collection centre', async () => {
    const fixture = await createBaseFixture(app, context.prisma);

    const created = await request(app.getHttpServer())
      .post('/api/v1/inventory')
      .set(bearer(fixture.adminToken))
      .send({
        organisationId: fixture.centreOrg.id,
        itemType: ItemType.JACKET,
        totalQuantity: 12,
      })
      .expect(201);

    expect(created.body.data.organisationId).toBe(fixture.centreOrg.id);
  });

  it('rejects invalid quantities and unauthorised roles', async () => {
    const fixture = await createBaseFixture(app, context.prisma);

    const negative = await request(app.getHttpServer())
      .post('/api/v1/inventory')
      .set(bearer(fixture.centreToken))
      .send({ itemType: ItemType.BLANKET, totalQuantity: -1 })
      .expect(400);
    expect(negative.body.error.code).toBe('VALIDATION_ERROR');

    await request(app.getHttpServer())
      .post('/api/v1/inventory')
      .set(bearer(fixture.volunteerToken))
      .send({ itemType: ItemType.BLANKET, totalQuantity: 10 })
      .expect(403);
  });

  it('prevents decreasing total stock below the reserved quantity', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    const item = await createInventoryItem(context.prisma, fixture.centreOrg.id, {
      totalQuantity: 30,
      reservedQuantity: 12,
    });

    const response = await request(app.getHttpServer())
      .patch(`/api/v1/inventory/${item.id}`)
      .set(bearer(fixture.centreToken))
      .send({ totalQuantity: 10 })
      .expect(409);
    expect(response.body.error.code).toBe('INVENTORY_BELOW_RESERVED');

    const refreshed = await context.prisma.inventoryItem.findUniqueOrThrow({
      where: { id: item.id },
    });
    expect(refreshed.totalQuantity).toBe(30);
    expect(refreshed.reservedQuantity).toBe(12);
  });

  it('relies on a database check constraint, not just application logic', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    const item = await createInventoryItem(context.prisma, fixture.centreOrg.id, {
      totalQuantity: 10,
    });

    await expect(
      context.prisma.inventoryItem.update({
        where: { id: item.id },
        data: { reservedQuantity: 11 },
      }),
    ).rejects.toThrow();
  });

  it('blocks deleting inventory with reserved stock or history', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    const reserved = await createInventoryItem(context.prisma, fixture.centreOrg.id, {
      totalQuantity: 15,
      reservedQuantity: 5,
      variant: 'Reserved',
    });

    const blocked = await request(app.getHttpServer())
      .delete(`/api/v1/inventory/${reserved.id}`)
      .set(bearer(fixture.centreToken))
      .expect(409);
    expect(blocked.body.error.code).toBe('INVENTORY_RESERVED');

    const unused = await createInventoryItem(context.prisma, fixture.centreOrg.id, {
      totalQuantity: 5,
      variant: 'Unused',
    });
    await request(app.getHttpServer())
      .delete(`/api/v1/inventory/${unused.id}`)
      .set(bearer(fixture.centreToken))
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/inventory/${reserved.id}`)
      .set(bearer(fixture.centreToken))
      .send({ isActive: false })
      .expect(200);
  });

  it('scopes collection centre writes to its own organisation', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    const otherCentre = await context.prisma.organisation.create({
      data: {
        name: 'Other Centre',
        type: 'COLLECTION_CENTRE',
        contactName: 'Other',
        contactEmail: 'other@example.org',
        contactPhone: '+44 7700 900099',
        addressLine1: '9 Other Road',
        city: 'York',
        postcode: 'YO1 1AA',
      },
    });
    const item = await createInventoryItem(context.prisma, otherCentre.id, {
      totalQuantity: 10,
    });

    await request(app.getHttpServer())
      .patch(`/api/v1/inventory/${item.id}`)
      .set(bearer(fixture.centreToken))
      .send({ totalQuantity: 20 })
      .expect(403);
  });
});
