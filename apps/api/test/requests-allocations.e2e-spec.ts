import { INestApplication } from '@nestjs/common';
import { ItemType } from '@prisma/client';
import request from 'supertest';
import {
  bearer,
  createBaseFixture,
  createInventoryItem,
  createRequest,
} from './utils/fixtures';
import { createTestApp, resetDatabase, TestContext } from './utils/test-app';

describe('Shelter requests and transactional allocation (e2e)', () => {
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

  function submitRequest(
    shelterToken: string,
    items: Array<{ itemType: ItemType; quantity: number }>,
    priority = 'HIGH',
  ) {
    return request(app.getHttpServer())
      .post('/api/v1/requests')
      .set(bearer(shelterToken))
      .send({ priority, items, notes: 'Test request' });
  }

  it('runs the full shelter → approval → allocation workflow', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    const item = await createInventoryItem(context.prisma, fixture.centreOrg.id, {
      totalQuantity: 100,
    });
    await createInventoryItem(context.prisma, fixture.centreOrg.id, {
      itemType: ItemType.JACKET,
      totalQuantity: 10,
    });

    const created = await submitRequest(fixture.shelterToken, [
      { itemType: ItemType.BLANKET, quantity: 40 },
      { itemType: ItemType.JACKET, quantity: 5 },
    ]).expect(201);

    const requestId = created.body.data.id as string;
    expect(created.body.data.reference).toMatch(/^REQ-\d{4}-[A-F0-9]{6}$/);
    expect(created.body.data.status).toBe('PENDING');
    expect(created.body.data.items).toHaveLength(2);

    const approved = await request(app.getHttpServer())
      .post(`/api/v1/requests/${requestId}/approve`)
      .set(bearer(fixture.adminToken))
      .send({ notes: 'Approved for allocation' })
      .expect(200);
    expect(approved.body.data.status).toBe('APPROVED');
    expect(approved.body.data.decidedBy.fullName).toBe(fixture.admin.fullName);

    const allocated = await request(app.getHttpServer())
      .post(`/api/v1/allocations/request/${requestId}`)
      .set(bearer(fixture.centreToken))
      .send({})
      .expect(200);

    expect(allocated.body.data.unitsAllocated).toBe(45);
    expect(allocated.body.data.deliveriesCreated).toBe(2);
    expect(allocated.body.data.request.status).toBe('ALLOCATED');
    expect(allocated.body.data.request.allocations).toHaveLength(2);
    expect(
      allocated.body.data.request.allocations.every(
        (allocation: { delivery: { status: string } }) =>
          allocation.delivery.status === 'AVAILABLE',
      ),
    ).toBe(true);

    const inventory = await context.prisma.inventoryItem.findUniqueOrThrow({
      where: { id: item.id },
    });
    expect(inventory.reservedQuantity).toBe(40);
    expect(inventory.totalQuantity - inventory.reservedQuantity).toBe(60);

    const deliveries = await request(app.getHttpServer())
      .get('/api/v1/deliveries?status=AVAILABLE')
      .set(bearer(fixture.volunteerToken))
      .expect(200);
    expect(deliveries.body.data).toHaveLength(2);

    const audit = await context.prisma.auditLog.findMany({
      where: { entityId: requestId },
      orderBy: { createdAt: 'asc' },
    });
    expect(audit.map((entry) => entry.action)).toEqual(
      expect.arrayContaining(['request.created', 'request.approved', 'request.allocated']),
    );
  });

  it('validates request payloads and role permissions', async () => {
    const fixture = await createBaseFixture(app, context.prisma);

    const empty = await request(app.getHttpServer())
      .post('/api/v1/requests')
      .set(bearer(fixture.shelterToken))
      .send({ items: [] })
      .expect(400);
    expect(empty.body.error.code).toBe('VALIDATION_ERROR');

    const duplicate = await submitRequest(fixture.shelterToken, [
      { itemType: ItemType.BLANKET, quantity: 5 },
      { itemType: ItemType.BLANKET, quantity: 6 },
    ]).expect(400);
    expect(duplicate.body.error.code).toBe('DUPLICATE_ITEM_TYPE');

    await submitRequest(fixture.volunteerToken, [
      { itemType: ItemType.BLANKET, quantity: 5 },
    ]).expect(403);

    await request(app.getHttpServer())
      .get('/api/v1/requests')
      .set(bearer(fixture.volunteerToken))
      .expect(403);
  });

  it('rejects and cancels requests with the right safeguards', async () => {
    const fixture = await createBaseFixture(app, context.prisma);

    const created = await submitRequest(fixture.shelterToken, [
      { itemType: ItemType.SWEATER, quantity: 12 },
    ]).expect(201);
    const requestId = created.body.data.id as string;

    const noReason = await request(app.getHttpServer())
      .post(`/api/v1/requests/${requestId}/reject`)
      .set(bearer(fixture.adminToken))
      .send({})
      .expect(400);
    expect(noReason.body.error.code).toBe('REJECTION_REASON_REQUIRED');

    const rejected = await request(app.getHttpServer())
      .post(`/api/v1/requests/${requestId}/reject`)
      .set(bearer(fixture.adminToken))
      .send({ notes: 'No stock available this week' })
      .expect(200);
    expect(rejected.body.data.status).toBe('REJECTED');

    const doubleDecision = await request(app.getHttpServer())
      .post(`/api/v1/requests/${requestId}/approve`)
      .set(bearer(fixture.adminToken))
      .send({})
      .expect(409);
    expect(doubleDecision.body.error.code).toBe('REQUEST_NOT_PENDING');

    const second = await submitRequest(fixture.shelterToken, [
      { itemType: ItemType.HAT, quantity: 8 },
    ]).expect(201);
    const cancelled = await request(app.getHttpServer())
      .post(`/api/v1/requests/${second.body.data.id}/cancel`)
      .set(bearer(fixture.shelterToken))
      .expect(200);
    expect(cancelled.body.data.status).toBe('CANCELLED');

    await request(app.getHttpServer())
      .post(`/api/v1/requests/${second.body.data.id}/cancel`)
      .set(bearer(fixture.adminToken))
      .expect(403);
  });

  it('rolls back allocation when stock is insufficient', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    const item = await createInventoryItem(context.prisma, fixture.centreOrg.id, {
      totalQuantity: 50,
    });

    const created = await submitRequest(fixture.shelterToken, [
      { itemType: ItemType.BLANKET, quantity: 80 },
    ]).expect(201);
    const requestId = created.body.data.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/requests/${requestId}/approve`)
      .set(bearer(fixture.adminToken))
      .send({})
      .expect(200);

    const conflict = await request(app.getHttpServer())
      .post(`/api/v1/allocations/request/${requestId}`)
      .set(bearer(fixture.centreToken))
      .send({})
      .expect(409);

    expect(conflict.body.error.code).toBe('INSUFFICIENT_STOCK');
    expect(conflict.body.error.details.shortages).toEqual([
      expect.objectContaining({ itemType: 'BLANKET', requested: 80, available: 50 }),
    ]);

    const inventory = await context.prisma.inventoryItem.findUniqueOrThrow({
      where: { id: item.id },
    });
    expect(inventory.reservedQuantity).toBe(0);
    expect(await context.prisma.allocation.count()).toBe(0);
    expect(await context.prisma.delivery.count()).toBe(0);

    const requestRecord = await context.prisma.request.findUniqueOrThrow({
      where: { id: requestId },
    });
    expect(requestRecord.status).toBe('APPROVED');
  });

  it('only allows approved requests to be allocated, and only by authorised roles', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    await createInventoryItem(context.prisma, fixture.centreOrg.id, { totalQuantity: 50 });

    const pending = await submitRequest(fixture.shelterToken, [
      { itemType: ItemType.BLANKET, quantity: 10 },
    ]).expect(201);

    const notApproved = await request(app.getHttpServer())
      .post(`/api/v1/allocations/request/${pending.body.data.id}`)
      .set(bearer(fixture.centreToken))
      .send({})
      .expect(409);
    expect(notApproved.body.error.code).toBe('REQUEST_NOT_ALLOCATABLE');

    await request(app.getHttpServer())
      .post(`/api/v1/requests/${pending.body.data.id}/approve`)
      .set(bearer(fixture.adminToken))
      .send({})
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/allocations/request/${pending.body.data.id}`)
      .set(bearer(fixture.volunteerToken))
      .send({})
      .expect(403);
  });

  it('does not expose unrelated demand to a centre with no matching stock', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    await createRequest(context.prisma, {
      organisationId: fixture.shelterOrg.id,
      requestedById: fixture.shelterUser.id,
      status: 'PENDING',
      items: [{ itemType: ItemType.SLEEPING_BAG, quantity: 6 }],
    });

    const centreView = await request(app.getHttpServer())
      .get('/api/v1/requests')
      .set(bearer(fixture.centreToken))
      .expect(200);
    expect(centreView.body.meta.pagination.total).toBe(0);

    const adminView = await request(app.getHttpServer())
      .get('/api/v1/requests')
      .set(bearer(fixture.adminToken))
      .expect(200);
    expect(adminView.body.meta.pagination.total).toBe(1);
  });

  it('prevents overselling under two concurrent allocation attempts', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    const item = await createInventoryItem(context.prisma, fixture.centreOrg.id, {
      totalQuantity: 10,
    });

    const first = await createRequest(context.prisma, {
      organisationId: fixture.shelterOrg.id,
      requestedById: fixture.shelterUser.id,
      status: 'APPROVED',
      items: [{ itemType: ItemType.BLANKET, quantity: 8 }],
    });
    const second = await createRequest(context.prisma, {
      organisationId: fixture.shelterOrg.id,
      requestedById: fixture.shelterUser.id,
      status: 'APPROVED',
      items: [{ itemType: ItemType.BLANKET, quantity: 8 }],
    });

    const [firstResponse, secondResponse] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/v1/allocations/request/${first.id}`)
        .set(bearer(fixture.centreToken))
        .send({}),
      request(app.getHttpServer())
        .post(`/api/v1/allocations/request/${second.id}`)
        .set(bearer(fixture.centreToken))
        .send({}),
    ]);

    const statuses = [firstResponse.status, secondResponse.status].sort();
    expect(statuses).toEqual([200, 409]);

    const failed = firstResponse.status === 409 ? firstResponse : secondResponse;
    expect(failed.body.error.code).toBe('INSUFFICIENT_STOCK');

    const inventory = await context.prisma.inventoryItem.findUniqueOrThrow({
      where: { id: item.id },
    });
    expect(inventory.reservedQuantity).toBe(8);
    expect(inventory.totalQuantity - inventory.reservedQuantity).toBe(2);
    expect(await context.prisma.allocation.count()).toBe(1);
    expect(await context.prisma.delivery.count()).toBe(1);

    const requestStatuses = await context.prisma.request.findMany({
      where: { id: { in: [first.id, second.id] } },
      select: { status: true },
    });
    expect(requestStatuses.map((row) => row.status).sort()).toEqual(['ALLOCATED', 'APPROVED']);
  });
});
