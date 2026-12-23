export interface MenuCategory {
  id: string;
  slug: string;
  name: string;
  imageUrl: string;
  sortOrder: number;
  isActive: boolean;
}

export interface CustomizationOption {
  label: string;
  priceDelta: number;
}

export interface CustomizationGroup {
  group: string;
  options: CustomizationOption[];
}

export interface MenuItem {
  id: string;
  categoryId: string;
  categoryName?: string;
  categorySlug?: string;
  name: string;
  description: string;
  priceInr: number;
  imageUrl: string;
  isVeg: boolean;
  isAvailable: boolean;
  badge: string | null;
  isPopular: boolean;
  isRecommended: boolean;
  isTodaysSpecial: boolean;
  prepMinutes: number;
  rating: number;
  ratingCount: number;
  customizations: CustomizationGroup[];
}

export interface VerifiedTable {
  id: string;
  code: string;
  label: string;
  capacity: number;
  zone: string;
  sig: string;
}

export interface PublicTableItem extends VerifiedTable {
  qrUrl: string;
}

export interface CartItem {
  cartKey: string;
  menuItem: MenuItem;
  quantity: number;
  selectedOptions: string[];
  extraDelta: number;
  notes: string;
}

export interface OrderLineItem {
  menuItemId: string;
  name: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
  customizations: { group: string; label: string; priceDelta: number }[];
  notes: string;
}

export type OrderStatus = 'received' | 'accepted' | 'preparing' | 'ready' | 'served' | 'rejected';
export type PaymentStatus = 'unpaid' | 'cash_pending' | 'paid' | 'failed' | 'refunded';

export interface Order {
  id: string;
  orderNumber: string;
  tableId: string;
  tableLabel: string;
  tableSessionId: string | null;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  items: OrderLineItem[];
  subtotalInr: number;
  taxPercent: number;
  taxInr: number;
  totalInr: number;
  specialInstructions: string;
  etaMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  tableId: string;
  tableLabel: string;
  method: 'upi' | 'gpay' | 'phonepe' | 'card' | 'netbanking' | 'cash';
  provider: string;
  providerOrderId: string | null;
  providerPaymentId: string | null;
  transactionRef: string;
  amountInr: number;
  splitCount: number;
  status: 'created' | 'cash_pending' | 'paid' | 'failed' | 'refunded';
  verifiedServerSide: boolean;
  createdAt: string;
  paidAt: string | null;
}

export interface WaiterRequest {
  id: string;
  tableId: string;
  tableLabel: string;
  requestType: 'water' | 'plates' | 'tissue' | 'menu' | 'bill' | 'assistance';
  note: string;
  status: 'pending' | 'acknowledged' | 'completed';
  createdAt: string;
  completedAt: string | null;
}

export interface CustomerReview {
  id: string;
  tableId: string | null;
  guestName: string;
  overallRating: number;
  foodRating: number;
  serviceRating: number;
  atmosphereRating: number;
  comment: string;
  isApproved: boolean;
  createdAt: string;
}

export interface IntegrationStatus {
  database: {
    mode: string;
    supabaseConfigured: boolean;
    ephemeral?: boolean;
    missingEnv: string[];
    schemaPath: string;
  };
  payments: {
    provider: string;
    configured: boolean;
    webhookConfigured: boolean;
    missingEnv: string[];
    cashAtCounterEnabled: boolean;
  };
  realtime: {
    mode: string;
    status: string;
  };
}

export interface LeaderboardEntry {
  tableLabel: string;
  nickname: string;
  points: number;
  wins: number;
  games: number;
}
