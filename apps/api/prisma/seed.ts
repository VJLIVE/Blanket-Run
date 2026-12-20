import {
  DeliveryStatus,
  ItemType,
  OrganisationType,
  Priority,
  PrismaClient,
  RequestStatus,
  Role,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';

const prisma = new PrismaClient();

function reference(prefix: string, offsetDays = 0): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return `${prefix}-${date.getUTCFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
}

function daysAgo(days: number, hours = 0): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000 - hours * 60 * 60 * 1000);
}

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

async function main(): Promise<void> {
  const isProduction = process.env.NODE_ENV === 'production';
  const adminEmail = process.env.SEED_ADMIN_EMAIL?.trim() || 'admin@blanketrun.org';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (isProduction && (!adminPassword || adminPassword.length < 12)) {
    throw new Error(
      'SEED_ADMIN_PASSWORD must be set to at least 12 characters when seeding production.',
    );
  }

  const resolvedAdminPassword = adminPassword || 'Admin123!';

  console.log('Resetting demo data...');
  await prisma.$transaction([
    prisma.deliveryEvent.deleteMany(),
    prisma.delivery.deleteMany(),
    prisma.allocation.deleteMany(),
    prisma.requestItem.deleteMany(),
    prisma.request.deleteMany(),
    prisma.inventoryItem.deleteMany(),
    prisma.session.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.user.deleteMany(),
    prisma.organisation.deleteMany(),
  ]);

  console.log('Creating organisations...');
  const northside = await prisma.organisation.create({
    data: {
      name: 'Northside Collection Hub',
      type: OrganisationType.COLLECTION_CENTRE,
      contactName: 'Priya Shah',
      contactEmail: 'priya@northsidehub.org',
      contactPhone: '+44 161 496 0142',
      addressLine1: 'Unit 4, Northside Industrial Estate',
      addressLine2: 'Delaunays Road',
      city: 'Manchester',
      region: 'Greater Manchester',
      postcode: 'M4 6AJ',
    },
  });

  const riverside = await prisma.organisation.create({
    data: {
      name: 'Riverside Depot',
      type: OrganisationType.COLLECTION_CENTRE,
      contactName: 'Marcus Reed',
      contactEmail: 'marcus@riversidedepot.org',
      contactPhone: '+44 20 7946 0381',
      addressLine1: 'Arch 12, Riverside Yard',
      city: 'London',
      region: 'Greater London',
      postcode: 'SE16 4RT',
    },
  });

  const harbour = await prisma.organisation.create({
    data: {
      name: 'Harbour Light Shelter',
      type: OrganisationType.SHELTER,
      contactName: 'Jordan Ellis',
      contactEmail: 'jordan@harbourlight.org',
      contactPhone: '+44 23 9284 0117',
      addressLine1: '14 Quay Street',
      city: 'Portsmouth',
      region: 'Hampshire',
      postcode: 'PO1 3HH',
    },
  });

  const oakfield = await prisma.organisation.create({
    data: {
      name: 'Oakfield Community Trust',
      type: OrganisationType.SHELTER,
      contactName: 'Amara Okafor',
      contactEmail: 'amara@oakfieldtrust.org',
      contactPhone: '+44 117 496 0288',
      addressLine1: 'Oakfield Hall, 2 Ash Lane',
      city: 'Bristol',
      region: 'Bristol',
      postcode: 'BS2 9QN',
    },
  });

  console.log('Creating users...');
  const [adminHash, centreHash, shelterHash, volunteerHash] = await Promise.all([
    bcrypt.hash(resolvedAdminPassword, 12),
    bcrypt.hash('Centre123!', 12),
    bcrypt.hash('Shelter123!', 12),
    bcrypt.hash('Volunteer123!', 12),
  ]);

  const admin = await prisma.user.create({
    data: {
      email: adminEmail,
      passwordHash: adminHash,
      fullName: 'Elena Novak',
      role: Role.ADMIN,
      phone: '+44 7700 900001',
    },
  });

  const northUser = await prisma.user.create({
    data: {
      email: 'north@blanketrun.org',
      passwordHash: centreHash,
      fullName: 'Priya Shah',
      role: Role.COLLECTION_CENTRE,
      organisationId: northside.id,
      phone: '+44 7700 900002',
    },
  });

  const riversideUser = await prisma.user.create({
    data: {
      email: 'riverside@blanketrun.org',
      passwordHash: centreHash,
      fullName: 'Marcus Reed',
      role: Role.COLLECTION_CENTRE,
      organisationId: riverside.id,
      phone: '+44 7700 900003',
    },
  });

  const harbourUser = await prisma.user.create({
    data: {
      email: 'harbour@blanketrun.org',
      passwordHash: shelterHash,
      fullName: 'Jordan Ellis',
      role: Role.SHELTER,
      organisationId: harbour.id,
      phone: '+44 7700 900004',
    },
  });

  const oakfieldUser = await prisma.user.create({
    data: {
      email: 'oakfield@blanketrun.org',
      passwordHash: shelterHash,
      fullName: 'Amara Okafor',
      role: Role.SHELTER,
      organisationId: oakfield.id,
      phone: '+44 7700 900005',
    },
  });

  const maya = await prisma.user.create({
    data: {
      email: 'maya@blanketrun.org',
      passwordHash: volunteerHash,
      fullName: 'Maya Chen',
      role: Role.VOLUNTEER,
      phone: '+44 7700 900006',
    },
  });

  const tom = await prisma.user.create({
    data: {
      email: 'tom@blanketrun.org',
      passwordHash: volunteerHash,
      fullName: 'Tom Whitfield',
      role: Role.VOLUNTEER,
      phone: '+44 7700 900007',
    },
  });

  const aisha = await prisma.user.create({
    data: {
      email: 'aisha@blanketrun.org',
      passwordHash: volunteerHash,
      fullName: 'Aisha Khan',
      role: Role.VOLUNTEER,
      phone: '+44 7700 900008',
    },
  });

  console.log('Creating inventory...');
  const inventory = {
    northBlankets: await prisma.inventoryItem.create({
      data: {
        organisationId: northside.id,
        itemType: ItemType.BLANKET,
        variant: 'Single / adult',
        description: 'Washed, folded and bagged thermal blankets.',
        totalQuantity: 260,
        reservedQuantity: 25,
        lowStockThreshold: 20,
      },
    }),
    northJackets: await prisma.inventoryItem.create({
      data: {
        organisationId: northside.id,
        itemType: ItemType.JACKET,
        variant: 'Mixed adult',
        description: 'Water-resistant padded coats, sizes S–XL.',
        totalQuantity: 140,
        reservedQuantity: 0,
        lowStockThreshold: 15,
      },
    }),
    northSweaters: await prisma.inventoryItem.create({
      data: {
        organisationId: northside.id,
        itemType: ItemType.SWEATER,
        variant: 'Adult',
        totalQuantity: 90,
        reservedQuantity: 10,
        lowStockThreshold: 10,
      },
    }),
    northSleepingBags: await prisma.inventoryItem.create({
      data: {
        organisationId: northside.id,
        itemType: ItemType.SLEEPING_BAG,
        variant: '3 season',
        totalQuantity: 60,
        reservedQuantity: 0,
        lowStockThreshold: 8,
      },
    }),
    northHats: await prisma.inventoryItem.create({
      data: {
        organisationId: northside.id,
        itemType: ItemType.HAT,
        variant: 'Knitted beanie',
        totalQuantity: 80,
        reservedQuantity: 0,
        lowStockThreshold: 10,
      },
    }),
    northGloves: await prisma.inventoryItem.create({
      data: {
        organisationId: northside.id,
        itemType: ItemType.GLOVES,
        variant: 'Thermal pair',
        totalQuantity: 120,
        reservedQuantity: 0,
        lowStockThreshold: 15,
      },
    }),
    riversideBlankets: await prisma.inventoryItem.create({
      data: {
        organisationId: riverside.id,
        itemType: ItemType.BLANKET,
        variant: 'Single / adult',
        totalQuantity: 180,
        reservedQuantity: 0,
        lowStockThreshold: 20,
      },
    }),
    riversideJackets: await prisma.inventoryItem.create({
      data: {
        organisationId: riverside.id,
        itemType: ItemType.JACKET,
        variant: 'Mixed adult',
        totalQuantity: 70,
        reservedQuantity: 15,
        lowStockThreshold: 10,
      },
    }),
    riversideThermal: await prisma.inventoryItem.create({
      data: {
        organisationId: riverside.id,
        itemType: ItemType.THERMAL_WEAR,
        variant: 'Base layer set',
        totalQuantity: 55,
        reservedQuantity: 0,
        lowStockThreshold: 8,
      },
    }),
    riversideSocks: await prisma.inventoryItem.create({
      data: {
        organisationId: riverside.id,
        itemType: ItemType.SOCKS,
        variant: 'Thermal, sealed 2-pack',
        totalQuantity: 200,
        reservedQuantity: 0,
        lowStockThreshold: 30,
      },
    }),
    riversideSleepingBags: await prisma.inventoryItem.create({
      data: {
        organisationId: riverside.id,
        itemType: ItemType.SLEEPING_BAG,
        variant: '3 season',
        totalQuantity: 40,
        reservedQuantity: 0,
        lowStockThreshold: 5,
      },
    }),
  };

  console.log('Creating requests and deliveries...');

  await prisma.request.create({
    data: {
      reference: reference('REQ'),
      organisationId: harbour.id,
      requestedById: harbourUser.id,
      status: RequestStatus.PENDING,
      priority: Priority.HIGH,
      neededBy: daysFromNow(3),
      notes: 'Two extra night shelter beds are open this week. Priority for adults sleeping rough.',
      createdAt: daysAgo(1, 3),
      items: {
        create: [
          { itemType: ItemType.BLANKET, quantity: 40 },
          { itemType: ItemType.JACKET, quantity: 20 },
        ],
      },
    },
  });

  await prisma.request.create({
    data: {
      reference: reference('REQ'),
      organisationId: oakfield.id,
      requestedById: oakfieldUser.id,
      status: RequestStatus.APPROVED,
      priority: Priority.NORMAL,
      neededBy: daysFromNow(6),
      notes: 'Replacing worn stock in the family rooms.',
      decidedById: admin.id,
      decidedAt: daysAgo(1, 1),
      decisionNotes: 'Approved. Supplies can be confirmed from any centre with stock.',
      createdAt: daysAgo(2),
      items: {
        create: [
          { itemType: ItemType.SWEATER, quantity: 15 },
          { itemType: ItemType.SLEEPING_BAG, quantity: 10 },
        ],
      },
    },
  });

  const allocatedHarbour = await prisma.request.create({
    data: {
      reference: reference('REQ'),
      organisationId: harbour.id,
      requestedById: harbourUser.id,
      status: RequestStatus.ALLOCATED,
      priority: Priority.CRITICAL,
      neededBy: daysFromNow(1),
      notes: 'Cold weather escalation - outreach team needs blankets tonight.',
      decidedById: admin.id,
      decidedAt: daysAgo(1, 5),
      allocatedAt: daysAgo(1, 4),
      createdAt: daysAgo(1, 8),
      items: {
        create: [{ itemType: ItemType.BLANKET, quantity: 25, allocatedQuantity: 25 }],
      },
    },
    include: { items: true },
  });

  const harbourBlanketItem = allocatedHarbour.items[0];
  const harbourAllocation = await prisma.allocation.create({
    data: {
      requestId: allocatedHarbour.id,
      requestItemId: harbourBlanketItem.id,
      inventoryItemId: inventory.northBlankets.id,
      organisationId: northside.id,
      quantity: 25,
      createdById: admin.id,
      createdAt: daysAgo(1, 4),
    },
  });
  const harbourDelivery = await prisma.delivery.create({
    data: {
      reference: reference('DEL'),
      allocationId: harbourAllocation.id,
      pickupOrganisationId: northside.id,
      destinationOrganisationId: harbour.id,
      status: DeliveryStatus.AVAILABLE,
      createdAt: daysAgo(1, 4),
    },
  });
  await prisma.deliveryEvent.create({
    data: {
      deliveryId: harbourDelivery.id,
      status: DeliveryStatus.AVAILABLE,
      actorId: admin.id,
      note: 'Task generated from allocation',
      createdAt: daysAgo(1, 4),
    },
  });

  const fulfilledOakfield = await prisma.request.create({
    data: {
      reference: reference('REQ'),
      organisationId: oakfield.id,
      requestedById: oakfieldUser.id,
      status: RequestStatus.FULFILLED,
      priority: Priority.HIGH,
      neededBy: daysAgo(2),
      notes: 'Emergency blankets for the weekend cold snap.',
      decidedById: admin.id,
      decidedAt: daysAgo(4, 2),
      allocatedAt: daysAgo(4),
      fulfilledAt: daysAgo(3),
      createdAt: daysAgo(5),
      items: {
        create: [{ itemType: ItemType.BLANKET, quantity: 30, allocatedQuantity: 30 }],
      },
    },
    include: { items: true },
  });

  const oakfieldBlanketItem = fulfilledOakfield.items[0];
  const oakfieldAllocation = await prisma.allocation.create({
    data: {
      requestId: fulfilledOakfield.id,
      requestItemId: oakfieldBlanketItem.id,
      inventoryItemId: inventory.riversideBlankets.id,
      organisationId: riverside.id,
      quantity: 30,
      createdById: admin.id,
      createdAt: daysAgo(4),
    },
  });
  const deliveredDelivery = await prisma.delivery.create({
    data: {
      reference: reference('DEL'),
      allocationId: oakfieldAllocation.id,
      pickupOrganisationId: riverside.id,
      destinationOrganisationId: oakfield.id,
      status: DeliveryStatus.DELIVERED,
      claimedById: tom.id,
      claimedAt: daysAgo(4, 4),
      pickedUpAt: daysAgo(4, 2),
      inTransitAt: daysAgo(4, 1),
      deliveredAt: daysAgo(3),
      createdAt: daysAgo(4),
    },
  });
  const deliveredTimeline: Array<{ status: DeliveryStatus; hours: number; note: string }> = [
    { status: DeliveryStatus.AVAILABLE, hours: 24, note: 'Delivery created' },
    { status: DeliveryStatus.CLAIMED, hours: 20, note: 'Delivery taken' },
    { status: DeliveryStatus.PICKED_UP, hours: 18, note: 'Collected from Riverside Depot' },
    { status: DeliveryStatus.IN_TRANSIT, hours: 17, note: 'On the way to Oakfield' },
    { status: DeliveryStatus.DELIVERED, hours: 16, note: 'Handed to the night coordinator' },
  ];
  for (const event of deliveredTimeline) {
    await prisma.deliveryEvent.create({
      data: {
        deliveryId: deliveredDelivery.id,
        status: event.status,
        actorId: event.status === DeliveryStatus.AVAILABLE ? admin.id : tom.id,
        note: event.note,
        createdAt: daysAgo(3, event.hours),
      },
    });
  }

  await prisma.request.create({
    data: {
      reference: reference('REQ'),
      organisationId: oakfield.id,
      requestedById: oakfieldUser.id,
      status: RequestStatus.REJECTED,
      priority: Priority.LOW,
      notes: 'Spare gloves for the welcome packs.',
      decidedById: admin.id,
      decidedAt: daysAgo(2, 6),
      decisionNotes: 'Supplies are already promised to a very urgent blanket request this week.',
      createdAt: daysAgo(3),
      items: { create: [{ itemType: ItemType.GLOVES, quantity: 50 }] },
    },
  });

  const claimedHarbour = await prisma.request.create({
    data: {
      reference: reference('REQ'),
      organisationId: harbour.id,
      requestedById: harbourUser.id,
      status: RequestStatus.ALLOCATED,
      priority: Priority.HIGH,
      neededBy: daysFromNow(2),
      decidedById: admin.id,
      decidedAt: daysAgo(1),
      allocatedAt: daysAgo(0, 12),
      createdAt: daysAgo(2, 4),
      items: {
        create: [{ itemType: ItemType.JACKET, quantity: 15, allocatedQuantity: 15 }],
      },
    },
    include: { items: true },
  });
  const claimedAllocation = await prisma.allocation.create({
    data: {
      requestId: claimedHarbour.id,
      requestItemId: claimedHarbour.items[0].id,
      inventoryItemId: inventory.riversideJackets.id,
      organisationId: riverside.id,
      quantity: 15,
      createdById: riversideUser.id,
      createdAt: daysAgo(0, 12),
    },
  });
  const claimedDelivery = await prisma.delivery.create({
    data: {
      reference: reference('DEL'),
      allocationId: claimedAllocation.id,
      pickupOrganisationId: riverside.id,
      destinationOrganisationId: harbour.id,
      status: DeliveryStatus.CLAIMED,
      claimedById: maya.id,
      claimedAt: daysAgo(0, 8),
      createdAt: daysAgo(0, 12),
    },
  });
  await prisma.deliveryEvent.createMany({
    data: [
      {
        deliveryId: claimedDelivery.id,
        status: DeliveryStatus.AVAILABLE,
        actorId: riversideUser.id,
        note: 'Delivery created',
        createdAt: daysAgo(0, 12),
      },
      {
        deliveryId: claimedDelivery.id,
        status: DeliveryStatus.CLAIMED,
        actorId: maya.id,
        note: 'Collected after work',
        createdAt: daysAgo(0, 8),
      },
    ],
  });

  const transitRequest = await prisma.request.create({
    data: {
      reference: reference('REQ'),
      organisationId: harbour.id,
      requestedById: harbourUser.id,
      status: RequestStatus.ALLOCATED,
      priority: Priority.NORMAL,
      neededBy: daysFromNow(4),
      decidedById: admin.id,
      decidedAt: daysAgo(3),
      allocatedAt: daysAgo(2),
      createdAt: daysAgo(4),
      items: {
        create: [{ itemType: ItemType.SWEATER, quantity: 10, allocatedQuantity: 10 }],
      },
    },
    include: { items: true },
  });
  const transitAllocation = await prisma.allocation.create({
    data: {
      requestId: transitRequest.id,
      requestItemId: transitRequest.items[0].id,
      inventoryItemId: inventory.northSweaters.id,
      organisationId: northside.id,
      quantity: 10,
      createdById: northUser.id,
      createdAt: daysAgo(2),
    },
  });
  const transitDelivery = await prisma.delivery.create({
    data: {
      reference: reference('DEL'),
      allocationId: transitAllocation.id,
      pickupOrganisationId: northside.id,
      destinationOrganisationId: harbour.id,
      status: DeliveryStatus.IN_TRANSIT,
      claimedById: maya.id,
      claimedAt: daysAgo(1, 6),
      pickedUpAt: daysAgo(0, 4),
      inTransitAt: daysAgo(0, 2),
      createdAt: daysAgo(2),
    },
  });
  await prisma.deliveryEvent.createMany({
    data: [
      {
        deliveryId: transitDelivery.id,
        status: DeliveryStatus.AVAILABLE,
        actorId: northUser.id,
        note: 'Delivery created',
        createdAt: daysAgo(2),
      },
      {
        deliveryId: transitDelivery.id,
        status: DeliveryStatus.CLAIMED,
        actorId: maya.id,
        note: 'Delivery taken',
        createdAt: daysAgo(1, 6),
      },
      {
        deliveryId: transitDelivery.id,
        status: DeliveryStatus.PICKED_UP,
        actorId: maya.id,
        note: 'Collected from Northside',
        createdAt: daysAgo(0, 4),
      },
      {
        deliveryId: transitDelivery.id,
        status: DeliveryStatus.IN_TRANSIT,
        actorId: maya.id,
        note: 'Leaving Manchester now',
        createdAt: daysAgo(0, 2),
      },
    ],
  });

  await prisma.request.create({
    data: {
      reference: reference('REQ'),
      organisationId: oakfield.id,
      requestedById: oakfieldUser.id,
      status: RequestStatus.CANCELLED,
      priority: Priority.LOW,
      notes: 'Thermal layers for the outreach team.',
      decidedById: admin.id,
      decidedAt: daysAgo(5),
      createdAt: daysAgo(6),
      items: { create: [{ itemType: ItemType.THERMAL_WEAR, quantity: 20 }] },
    },
  });

  console.log('Creating audit events...');
  const auditEvents = [
    {
      actorId: admin.id,
      action: 'request.approved',
      entityType: 'request',
      entityId: allocatedHarbour.id,
      summary: `Elena Novak approved a supply request from Harbour Light Shelter`,
      createdAt: daysAgo(1, 5),
    },
    {
      actorId: admin.id,
      action: 'request.allocated',
      entityType: 'request',
      entityId: allocatedHarbour.id,
      summary: `Elena Novak set aside 25 items for Harbour Light Shelter`,
      createdAt: daysAgo(1, 4),
    },
    {
      actorId: tom.id,
      action: 'delivery.claimed',
      entityType: 'delivery',
      entityId: deliveredDelivery.id,
      summary: 'Tom Whitfield took a delivery',
      createdAt: daysAgo(4, 4),
    },
    {
      actorId: tom.id,
      action: 'delivery.delivered',
      entityType: 'delivery',
      entityId: deliveredDelivery.id,
      summary: 'Tom Whitfield delivered the supplies',
      createdAt: daysAgo(3),
    },
    {
      actorId: maya.id,
      action: 'delivery.claimed',
      entityType: 'delivery',
      entityId: claimedDelivery.id,
      summary: 'Maya Chen took a delivery',
      createdAt: daysAgo(0, 8),
    },
    {
      actorId: maya.id,
      action: 'delivery.in_transit',
      entityType: 'delivery',
      entityId: transitDelivery.id,
      summary: 'Maya Chen is on the way',
      createdAt: daysAgo(0, 2),
    },
    {
      actorId: northUser.id,
      action: 'inventory.updated',
      entityType: 'inventory_item',
      entityId: inventory.northBlankets.id,
      summary: 'Priya Shah updated blankets (single / adult)',
      createdAt: daysAgo(2, 3),
    },
    {
      actorId: harbourUser.id,
      action: 'request.created',
      entityType: 'request',
      entityId: allocatedHarbour.id,
      summary: 'Jordan Ellis asked for blankets (very urgent)',
      createdAt: daysAgo(1, 8),
    },
  ];
  await prisma.auditLog.createMany({ data: auditEvents });

  console.log('Seed complete.');
  console.log('');
  if (isProduction) {
    console.log('Demo data created. Production credentials were not printed.');
  } else {
    console.log('Demo accounts');
    console.log(`  ${adminEmail}      / ${resolvedAdminPassword}      (ADMIN)`);
    console.log('  north@blanketrun.org      / Centre123!     (COLLECTION_CENTRE - Northside)');
    console.log('  riverside@blanketrun.org  / Centre123!     (COLLECTION_CENTRE - Riverside)');
    console.log('  harbour@blanketrun.org    / Shelter123!    (SHELTER - Harbour Light)');
    console.log('  oakfield@blanketrun.org   / Shelter123!    (SHELTER - Oakfield)');
    console.log('  maya@blanketrun.org       / Volunteer123!  (VOLUNTEER)');
    console.log('  tom@blanketrun.org        / Volunteer123!  (VOLUNTEER)');
    console.log('  aisha@blanketrun.org      / Volunteer123!  (VOLUNTEER)');
  }
  console.log('');
  console.log(`Seeded volunteers: ${maya.fullName}, ${tom.fullName}, ${aisha.fullName}`);
  console.log(`Seeded centres: ${northside.name}, ${riverside.name}`);
  console.log(`Seeded shelters: ${harbour.name}, ${oakfield.name}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
