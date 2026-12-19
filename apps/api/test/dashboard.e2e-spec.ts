import { INestApplication } from '@nestjs/common';
import { ItemType } from '@prisma/client';
import request from 'supertest';
import {
  BaseFixture,
  bearer,
  createBaseFixture,
  createInventoryItem,
  createRequest,
} from './utils/fixtures';
import { createTestApp, resetDatabase, TestContext } from './utils/test-app';

describe('Role dashboards (e2e)', () => {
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

  async function setupScenario(): Promise<BaseFixture> {
    const fixture = await createBaseFixture(app, context.prisma);
    await createInventoryItem(context.prisma, fixture.centreOrg.id, {
      totalQuantity: 20,
    });
    const requestRecord = await createRequest(context.prisma, {
      organisationId: fixture.shelterOrg.id,
      requestedById: fixture.shelterUser.id,
      status: 'APPROVED',
      items: [{ itemType: ItemType.BLANKET, quantity: 5 }],
    });
    await request(app.getHttpServer())
      .post(`/api/v1/allocations/request/${requestRecord.id}`)
      .set(bearer(fixture.adminToken))
      .send({})
      .expect(200);
    return fixture;
  }

  it('returns a complete admin snapshot', async () => {
    const fixture = await setupScenario();
    const response = await request(app.getHttpServer())
      .get('/api/v1/dashboard')
      .set(bearer(fixture.adminToken))
      .expect(200);

    expect(response.body.data.role).toBe('ADMIN');
    expect(response.body.data.inventory.availableUnits).toBeGreaterThanOrEqual(0);
    expect(response.body.data.requests.ALLOCATED).toBeGreaterThanOrEqual(1);
    expect(response.body.data.deliveriesLast7Days).toHaveLength(7);
    expect(Array.isArray(response.body.data.lowStock)).toBe(true);
  });

  it('returns centre, shelter and volunteer payloads with scoped data', async () => {
    const fixture = await setupScenario();

    const centre = await request(app.getHttpServer())
      .get('/api/v1/dashboard')
      .set(bearer(fixture.centreToken))
      .expect(200);
    expect(centre.body.data.role).toBe('COLLECTION_CENTRE');
    expect(centre.body.data.recentRequests.length).toBeGreaterThanOrEqual(1);
    expect(centre.body.data.deliveries.AVAILABLE).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(centre.body.data.recentRequests)).toBe(true);

    const shelter = await request(app.getHttpServer())
      .get('/api/v1/dashboard')
      .set(bearer(fixture.shelterToken))
      .expect(200);
    expect(shelter.body.data.role).toBe('SHELTER');
    expect(shelter.body.data.requests.ALLOCATED).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(shelter.body.data.activeDeliveries)).toBe(true);

    const volunteer = await request(app.getHttpServer())
      .get('/api/v1/dashboard')
      .set(bearer(fixture.volunteerToken))
      .expect(200);
    expect(volunteer.body.data.role).toBe('VOLUNTEER');
    expect(volunteer.body.data.stats.availableTasks).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(volunteer.body.data.availableTasks)).toBe(true);
  });

  it('exposes an anonymous aggregate summary for the landing page', async () => {
    await setupScenario();

    const response = await request(app.getHttpServer())
      .get('/api/v1/public/summary')
      .expect(200);

    expect(response.body.data.network).toMatchObject({
      collectionCentres: 1,
      shelters: 1,
      volunteers: 1,
      reservedUnits: 5,
      availableUnits: 15,
      fulfilledRequests: 0,
      completedDeliveries: 0,
    });
    expect(response.body.data.movements).toEqual([]);
    expect(JSON.stringify(response.body)).not.toContain('Test Shelter');
  });
});
