import { DocumentBuilder } from '@nestjs/swagger';

export function buildSwaggerConfig() {
  return new DocumentBuilder()
    .setTitle('Blanket Run API')
    .setDescription(
      'Winter relief coordination API. Covers authentication, organisations, inventory, shelter requests, transactional allocation, volunteer deliveries and admin reporting. All successful responses are wrapped as { data, meta? }; errors use { error: { code, message, details? }, meta }.',
    )
    .setVersion('1.0.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'access-token')
    .addTag('auth', 'Registration, login, refresh, logout and profile')
    .addTag('organisations', 'Collection centres and shelters')
    .addTag('inventory', 'Stock publishing and availability')
    .addTag('requests', 'Shelter supply requests')
    .addTag('allocations', 'Transactional stock reservation and delivery generation')
    .addTag('deliveries', 'Volunteer claim workflow and delivery state transitions')
    .addTag('volunteers', 'Volunteer history and activity')
    .addTag('dashboard', 'Role-specific operational dashboards')
    .addTag('admin', 'Audit logs and administration')
    .addTag('users', 'Account and role management')
    .addTag('health', 'Liveness and readiness probes')
    .addTag('public', 'Aggregate public network summary used by the landing page')
    .build();
}
