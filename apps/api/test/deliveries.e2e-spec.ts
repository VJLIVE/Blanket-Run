import { INestApplication } from '@nestjs/common';
import { ItemType, Role } from '@prisma/client';
import request from 'supertest';
import {
  BaseFixture,
  bearer,
  createBaseFixture,
  createInventoryItem,
  createRequest,
  createUser,
  login,
} from './utils/fixtures';
import { createTestApp, resetDatabase, TestContext } from './utils/test-app';

describe('Volunteer deliveries and concurrency (e2e)', () => {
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

  async function allocateDelivery(
    fixture: BaseFixture,
    options: { totalQuantity?: number; quantity?: number } = {},
  ) {
    const totalQuantity = options.totalQuantity ?? 20;
    const quantity = options.quantity ?? 5;
    const item = await createInventoryItem(context.prisma, fixture.centreOrg.id, {
      totalQuantity,
    });
    const requestRecord = await createRequest(context.prisma, {
      organisationId: fixture.shelterOrg.id,
      requestedById: fixture.shelterUser.id,
      status: 'APPROVED',
      items: [{ itemType: ItemType.BLANKET, quantity }],
    });

    const allocation = await request(app.getHttpServer())
      .post(`/api/v1/allocations/request/${requestRecord.id}`)
      .set(bearer(fixture.adminToken))
      .send({})
      .expect(200);

    return {
      item,
      requestId: requestRecord.id,
      deliveryId: allocation.body.data.request.allocations[0].delivery.id as string,
    };
  }

  it('allows exactly one of many simultaneous claims and returns 409 to the rest', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    const { deliveryId } = await allocateDelivery(fixture);

    const volunteers = await Promise.all(
      Array.from({ length: 10 }, (_, index) =>
        createUser(context.prisma, {
          email: `claim-volunteer-${index}@test.org`,
          role: Role.VOLUNTEER,
          fullName: `Claim Volunteer ${index}`,
        }),
      ),
    );
    const tokens = await Promise.all(volunteers.map((volunteer) => login(app, volunteer.email)));

    const attempts = await Promise.all(
      Array.from({ length: 20 }, (_, index) => {
        const token = tokens[index % tokens.length];
        return request(app.getHttpServer())
          .post(`/api/v1/deliveries/${deliveryId}/claim`)
          .set(bearer(token))
          .then((response) => ({ status: response.status, token, body: response.body }));
      }),
    );

    const successes = attempts.filter((attempt) => attempt.status === 200);
    const conflicts = attempts.filter((attempt) => attempt.status === 409);
    expect(successes).toHaveLength(1);
    expect(conflicts).toHaveLength(19);
    expect(conflicts.every((attempt) => attempt.body.error.code === 'DELIVERY_ALREADY_CLAIMED')).toBe(
      true,
    );

    const delivery = await context.prisma.delivery.findUniqueOrThrow({
      where: { id: deliveryId },
      include: { events: true },
    });
    expect(delivery.status).toBe('CLAIMED');
    expect(delivery.claimedById).not.toBeNull();
    expect(delivery.events.filter((event) => event.status === 'CLAIMED')).toHaveLength(1);

    const winnerToken = successes[0].token;
    const losingToken = tokens.find((token) => token !== winnerToken)!;

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/status`)
      .set(bearer(losingToken))
      .send({ status: 'PICKED_UP' })
      .expect(403);

    const pickedUp = await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/status`)
      .set(bearer(winnerToken))
      .send({ status: 'PICKED_UP', note: 'Collected from the centre' })
      .expect(200);
    expect(pickedUp.body.data.status).toBe('PICKED_UP');
    expect(pickedUp.body.data.pickedUpAt).toEqual(expect.any(String));

    const inTransit = await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/status`)
      .set(bearer(winnerToken))
      .send({ status: 'IN_TRANSIT' })
      .expect(200);
    expect(inTransit.body.data.status).toBe('IN_TRANSIT');

    const delivered = await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/status`)
      .set(bearer(winnerToken))
      .send({ status: 'DELIVERED', note: 'Handed to the night coordinator' })
      .expect(200);
    expect(delivered.body.data.status).toBe('DELIVERED');
    expect(delivered.body.data.deliveredAt).toEqual(expect.any(String));
    expect(delivered.body.data.events.map((event: { status: string }) => event.status)).toEqual([
      'AVAILABLE',
      'CLAIMED',
      'PICKED_UP',
      'IN_TRANSIT',
      'DELIVERED',
    ]);

    const requestRecord = await context.prisma.request.findUniqueOrThrow({
      where: { id: delivered.body.data.allocation.request.id },
    });
    expect(requestRecord.status).toBe('FULFILLED');
    expect(requestRecord.fulfilledAt).not.toBeNull();

    const inventory = await context.prisma.inventoryItem.findUniqueOrThrow({
      where: { id: delivered.body.data.allocation.inventoryItem.id },
    });
    expect(inventory.totalQuantity).toBe(15);
    expect(inventory.reservedQuantity).toBe(0);

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/status`)
      .set(bearer(winnerToken))
      .send({ status: 'IN_TRANSIT' })
      .expect(409);

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/claim`)
      .set(bearer(tokens[0]))
      .expect(409);
  });

  it('rejects skipping workflow steps and claiming as a non-volunteer', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    const { deliveryId } = await allocateDelivery(fixture);

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/claim`)
      .set(bearer(fixture.adminToken))
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/status`)
      .set(bearer(fixture.adminToken))
      .send({ status: 'PICKED_UP' })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/status`)
      .set(bearer(fixture.volunteerToken))
      .send({ status: 'PICKED_UP' })
      .expect(403);

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/claim`)
      .set(bearer(fixture.volunteerToken))
      .expect(200);

    const skipped = await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/status`)
      .set(bearer(fixture.volunteerToken))
      .send({ status: 'IN_TRANSIT' })
      .expect(409);
    expect(skipped.body.error.code).toBe('INVALID_STATUS_TRANSITION');
    expect(skipped.body.error.details).toMatchObject({
      currentStatus: 'CLAIMED',
      requestedStatus: 'IN_TRANSIT',
    });
  });

  it('cancels an active delivery, releases the reservation and reopens the request', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    const { deliveryId, item, requestId } = await allocateDelivery(fixture);

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/claim`)
      .set(bearer(fixture.volunteerToken))
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/status`)
      .set(bearer(fixture.volunteerToken))
      .send({ status: 'CANCELLED' })
      .expect(403);

    const cancelled = await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/status`)
      .set(bearer(fixture.adminToken))
      .send({ status: 'CANCELLED', note: 'Centre closed due to flooding' })
      .expect(200);
    expect(cancelled.body.data.status).toBe('CANCELLED');
    expect(cancelled.body.data.cancelledAt).toEqual(expect.any(String));
    expect(cancelled.body.data.cancellationReason).toBe('Centre closed due to flooding');

    const inventory = await context.prisma.inventoryItem.findUniqueOrThrow({
      where: { id: item.id },
    });
    expect(inventory.reservedQuantity).toBe(0);

    const requestRecord = await context.prisma.request.findUniqueOrThrow({
      where: { id: requestId },
    });
    expect(requestRecord.status).toBe('APPROVED');

    const allocation = await context.prisma.allocation.findFirstOrThrow({
      where: { requestId },
    });
    expect(allocation.releasedAt).not.toBeNull();

    await request(app.getHttpServer())
      .post(`/api/v1/deliveries/${deliveryId}/status`)
      .set(bearer(fixture.volunteerToken))
      .send({ status: 'PICKED_UP' })
      .expect(409);
  });
});
