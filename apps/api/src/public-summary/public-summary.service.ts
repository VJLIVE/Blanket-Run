import { Injectable } from '@nestjs/common';
import { DeliveryStatus, OrganisationType, RequestStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PublicSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    const [collectionCentres, shelters, volunteers, inventory, fulfilledRequests, completedDeliveries, movements] =
      await Promise.all([
        this.prisma.organisation.count({
          where: { type: OrganisationType.COLLECTION_CENTRE, isActive: true },
        }),
        this.prisma.organisation.count({
          where: { type: OrganisationType.SHELTER, isActive: true },
        }),
        this.prisma.user.count({ where: { role: Role.VOLUNTEER, isActive: true } }),
        this.prisma.inventoryItem.aggregate({
          where: {
            isActive: true,
            organisation: { isActive: true, type: OrganisationType.COLLECTION_CENTRE },
          },
          _sum: { totalQuantity: true, reservedQuantity: true },
        }),
        this.prisma.request.count({ where: { status: RequestStatus.FULFILLED } }),
        this.prisma.delivery.count({ where: { status: DeliveryStatus.DELIVERED } }),
        this.prisma.delivery.findMany({
          where: { status: DeliveryStatus.DELIVERED, deliveredAt: { not: null } },
          orderBy: { deliveredAt: 'desc' },
          take: 5,
          select: {
            reference: true,
            deliveredAt: true,
            pickupOrganisation: { select: { city: true } },
            destinationOrganisation: { select: { city: true } },
            allocation: {
              select: {
                quantity: true,
                inventoryItem: { select: { itemType: true } },
                request: { select: { priority: true } },
              },
            },
          },
        }),
      ]);

    const totalUnits = inventory._sum.totalQuantity ?? 0;
    const reservedUnits = inventory._sum.reservedQuantity ?? 0;

    return {
      generatedAt: new Date().toISOString(),
      network: {
        collectionCentres,
        shelters,
        volunteers,
        availableUnits: totalUnits - reservedUnits,
        reservedUnits,
        fulfilledRequests,
        completedDeliveries,
      },
      movements: movements.map((movement) => ({
        reference: movement.reference,
        itemType: movement.allocation.inventoryItem.itemType,
        quantity: movement.allocation.quantity,
        priority: movement.allocation.request.priority,
        pickupCity: movement.pickupOrganisation.city,
        destinationCity: movement.destinationOrganisation.city,
        deliveredAt: movement.deliveredAt,
      })),
    };
  }
}
