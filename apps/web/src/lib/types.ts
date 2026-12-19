export type Role = 'ADMIN' | 'COLLECTION_CENTRE' | 'SHELTER' | 'VOLUNTEER';
export type OrganisationType = 'COLLECTION_CENTRE' | 'SHELTER';
export type ItemType =
  | 'BLANKET'
  | 'JACKET'
  | 'SWEATER'
  | 'SLEEPING_BAG'
  | 'THERMAL_WEAR'
  | 'SOCKS'
  | 'GLOVES'
  | 'HAT'
  | 'OTHER';
export type RequestStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'REJECTED'
  | 'ALLOCATED'
  | 'FULFILLED'
  | 'CANCELLED';
export type Priority = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';
export type DeliveryStatus =
  | 'AVAILABLE'
  | 'CLAIMED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'CANCELLED';

export interface Organisation {
  id: string;
  name: string;
  type: OrganisationType;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  addressLine1: string;
  addressLine2?: string | null;
  city: string;
  region?: string | null;
  postcode: string;
  country: string;
  latitude?: number | null;
  longitude?: number | null;
  logoUrl?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  _count?: { users: number; inventoryItems: number };
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role: Role;
  organisationId: string | null;
  isActive: boolean;
  createdAt?: string;
  organisation?: Pick<Organisation, 'id' | 'name' | 'type' | 'city'> | null;
}

export interface InventoryItem {
  id: string;
  organisationId: string;
  itemType: ItemType;
  variant: string;
  description?: string | null;
  totalQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  organisation?: Pick<Organisation, 'id' | 'name' | 'city' | 'type'>;
}

export interface RequestItem {
  id: string;
  itemType: ItemType;
  quantity: number;
  allocatedQuantity: number;
  remainingQuantity: number;
}

export interface Allocation {
  id: string;
  quantity: number;
  organisationId: string;
  releasedAt: string | null;
  createdAt: string;
  organisation?: { id: string; name: string };
  inventoryItem?: { id: string; itemType: ItemType; variant: string };
  delivery?: { id: string; reference: string; status: DeliveryStatus } | null;
}

export interface RequestRecord {
  id: string;
  reference: string;
  organisationId: string;
  requestedById: string;
  status: RequestStatus;
  priority: Priority;
  neededBy: string | null;
  notes: string | null;
  decisionNotes: string | null;
  decidedAt: string | null;
  allocatedAt: string | null;
  fulfilledAt: string | null;
  createdAt: string;
  updatedAt: string;
  organisation: {
    id: string;
    name: string;
    city: string;
    type: OrganisationType;
    addressLine1?: string;
    postcode?: string;
    contactPhone?: string;
  };
  requestedBy: { id: string; fullName: string; email: string };
  decidedBy: { id: string; fullName: string } | null;
  items: RequestItem[];
  allocations: Allocation[];
}

export interface DeliveryEvent {
  id: string;
  status: DeliveryStatus;
  note: string | null;
  createdAt: string;
  actor: { id: string; fullName: string; role?: Role };
}

export interface Delivery {
  id: string;
  reference: string;
  status: DeliveryStatus;
  claimedById: string | null;
  claimedAt: string | null;
  pickedUpAt: string | null;
  inTransitAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  allocation: {
    id: string;
    quantity: number;
    releasedAt: string | null;
    inventoryItem: { id: string; itemType: ItemType; variant: string; description?: string | null };
    request: {
      id: string;
      reference: string;
      status: RequestStatus;
      priority: Priority;
      neededBy?: string | null;
      organisation: { id: string; name: string; city: string };
    };
  };
  pickupOrganisation: {
    id: string;
    name: string;
    city: string;
    addressLine1: string;
    addressLine2?: string | null;
    postcode: string;
    contactName: string;
    contactPhone: string;
  };
  destinationOrganisation: {
    id: string;
    name: string;
    city: string;
    addressLine1: string;
    addressLine2?: string | null;
    postcode: string;
    contactName: string;
    contactPhone: string;
  };
  claimedBy: { id: string; fullName: string; email: string } | null;
  events: DeliveryEvent[];
}

export interface AuditEvent {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  createdAt: string;
  actor: { id: string; fullName: string; role: Role; email?: string } | null;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Page<T> {
  items: T[];
  pagination: PaginationMeta;
}

export interface LowStockItem {
  id: string;
  itemType: ItemType;
  variant: string;
  totalQuantity: number;
  reservedQuantity: number;
  lowStockThreshold: number;
  organisationId: string;
  organisationName: string;
}

export interface RecentRequest {
  id: string;
  reference: string;
  status: RequestStatus;
  priority: Priority;
  neededBy: string | null;
  createdAt: string;
  organisation: { id: string; name: string; city: string };
  items: Array<{ itemType: ItemType; quantity: number; allocatedQuantity: number }>;
}

export interface RecentDelivery {
  id: string;
  reference: string;
  status: DeliveryStatus;
  updatedAt: string;
  claimedAt: string | null;
  claimedBy: { id: string; fullName: string } | null;
  pickupOrganisation: { id: string; name: string; city: string };
  destinationOrganisation: { id: string; name: string; city: string };
  allocation: {
    quantity: number;
    inventoryItem: { itemType: ItemType; variant: string };
    request: { id: string; reference: string; priority: Priority };
  };
}

export interface AdminDashboard {
  role: 'ADMIN';
  generatedAt: string;
  inventory: { totalUnits: number; reservedUnits: number; availableUnits: number; lowStockCount: number };
  requests: Record<RequestStatus, number> & { total: number };
  deliveries: Record<DeliveryStatus, number> & { active: number; total: number };
  volunteers: { total: number; active: number };
  inventoryByItemType: Array<{ itemType: ItemType; total: number; reserved: number; available: number }>;
  deliveriesLast7Days: Array<{ date: string; delivered: number }>;
  lowStock: LowStockItem[];
  recentEvents: AuditEvent[];
  recentDeliveries: RecentDelivery[];
  pendingRequests: RecentRequest[];
  topCentres: Array<{ id: string; name: string; city: string; total: number; reserved: number }>;
}

export interface CentreDashboard {
  role: 'COLLECTION_CENTRE';
  generatedAt?: string;
  unlinked?: boolean;
  inventory: { totalUnits: number; reservedUnits: number; availableUnits: number; lowStockCount: number };
  requests: { pending: number; approved: number };
  deliveries: Record<DeliveryStatus, number> & { active: number };
  lowStock: LowStockItem[];
  recentRequests: RecentRequest[];
  recentDeliveries: RecentDelivery[];
}

export interface ShelterDashboard {
  role: 'SHELTER';
  generatedAt?: string;
  unlinked?: boolean;
  requests: Record<RequestStatus, number> & { total: number; open: number };
  deliveries: Record<DeliveryStatus, number> & { active: number };
  recentRequests: RecentRequest[];
  activeDeliveries: RecentDelivery[];
}

export interface VolunteerDashboard {
  role: 'VOLUNTEER';
  generatedAt: string;
  stats: {
    availableTasks: number;
    activeDeliveries: number;
    deliveredTotal: number;
    claimedTotal: number;
  };
  availableTasks: Delivery[];
  activeDeliveries: Delivery[];
}

export type DashboardData =
  | AdminDashboard
  | CentreDashboard
  | ShelterDashboard
  | VolunteerDashboard;

export interface VolunteerSummary {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  stats: { active: number; delivered: number; cancelled: number; total: number };
}

export interface VolunteerStats {
  availableTasks: number;
  activeDeliveries: number;
  deliveredTotal: number;
  cancelledTotal: number;
  claimedTotal: number;
  lastDelivery: { reference: string; deliveredAt: string | null } | null;
}

export interface PublicSummary {
  generatedAt: string;
  network: {
    collectionCentres: number;
    shelters: number;
    volunteers: number;
    availableUnits: number;
    reservedUnits: number;
    fulfilledRequests: number;
    completedDeliveries: number;
  };
  movements: Array<{
    reference: string;
    itemType: ItemType;
    quantity: number;
    priority: Priority;
    pickupCity: string;
    destinationCity: string;
    deliveredAt: string;
  }>;
}
