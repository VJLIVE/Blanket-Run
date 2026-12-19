import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PASSWORD, createBaseFixture, bearer } from './utils/fixtures';
import { createTestApp, resetDatabase, TestContext } from './utils/test-app';

describe('Authentication and RBAC (e2e)', () => {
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

  const volunteerRegistration = {
    email: 'new.volunteer@test.org',
    password: PASSWORD,
    fullName: 'New Volunteer',
    role: 'VOLUNTEER',
  };

  it('registers a volunteer and sets secure session cookies', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(volunteerRegistration)
      .expect(201);

    expect(response.body.data.user.email).toBe(volunteerRegistration.email);
    expect(response.body.data.user.role).toBe('VOLUNTEER');
    expect(response.body.data.accessToken).toEqual(expect.any(String));

    const cookies = response.headers['set-cookie'] as unknown as string[];
    const joined = cookies.join(';');
    expect(joined).toContain('br_access=');
    expect(joined).toContain('br_refresh=');
    expect(joined.toLowerCase()).toContain('httponly');
  });

  it('creates an organisation when a collection centre registers', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'new.centre@test.org',
        password: PASSWORD,
        fullName: 'Centre Lead',
        role: 'COLLECTION_CENTRE',
        organisationName: 'New North Centre',
        contactName: 'Centre Lead',
        contactEmail: 'hello@newnorth.org',
        contactPhone: '+44 7700 900010',
        addressLine1: '5 Depot Way',
        city: 'Leeds',
        postcode: 'LS1 1AA',
      })
      .expect(201);

    expect(response.body.data.user.organisation).toMatchObject({
      name: 'New North Centre',
      type: 'COLLECTION_CENTRE',
      city: 'Leeds',
    });
  });

  it('rejects organisation roles without organisation details', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'shelter.no.org@test.org',
        password: PASSWORD,
        fullName: 'Shelter Lead',
        role: 'SHELTER',
      })
      .expect(400);

    expect(response.body.error.code).toBe('MISSING_ORGANISATION_DETAILS');
    expect(response.body.error.details).toEqual(
      expect.arrayContaining(['organisationName', 'city']),
    );
  });

  it('validates weak passwords and duplicate accounts', async () => {
    const weak = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ ...volunteerRegistration, password: 'short' })
      .expect(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(volunteerRegistration)
      .expect(201);

    const duplicate = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(volunteerRegistration)
      .expect(409);
    expect(duplicate.body.error.code).toBe('EMAIL_IN_USE');
  });

  it('supports cookie login, refresh rotation, profile access and logout', async () => {
    const agent = request.agent(app.getHttpServer());
    await agent.post('/api/v1/auth/register').send(volunteerRegistration).expect(201);

    const me = await agent.get('/api/v1/auth/me').expect(200);
    expect(me.body.data.email).toBe(volunteerRegistration.email);

    await agent.post('/api/v1/auth/refresh').expect(200);
    await agent.get('/api/v1/auth/me').expect(200);

    await agent.post('/api/v1/auth/logout').expect(200);
    const afterLogout = await agent.get('/api/v1/auth/me').expect(401);
    expect(afterLogout.body.error.code).toBe('AUTH_REQUIRED');
  });

  it('rejects invalid credentials and inactive accounts', async () => {
    const fixture = await createBaseFixture(app, context.prisma);
    await context.prisma.user.update({
      where: { id: fixture.volunteer.id },
      data: { isActive: false },
    });

    const wrongPassword = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: fixture.admin.email, password: 'WrongPassword1' })
      .expect(401);
    expect(wrongPassword.body.error.code).toBe('INVALID_CREDENTIALS');

    const inactive = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: fixture.volunteer.email, password: PASSWORD })
      .expect(401);
    expect(inactive.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('enforces role-based access on the backend', async () => {
    const fixture = await createBaseFixture(app, context.prisma);

    const forbidden = await request(app.getHttpServer())
      .get('/api/v1/users')
      .set(bearer(fixture.volunteerToken))
      .expect(403);
    expect(forbidden.body.error.code).toBe('FORBIDDEN');

    await request(app.getHttpServer())
      .get('/api/v1/users')
      .set(bearer(fixture.adminToken))
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/inventory')
      .set(bearer(fixture.shelterToken))
      .send({ itemType: 'BLANKET', totalQuantity: 10 })
      .expect(403);

    const unauthenticated = await request(app.getHttpServer())
      .get('/api/v1/dashboard')
      .expect(401);
    expect(unauthenticated.body.error.code).toBe('AUTH_REQUIRED');
  });
});
