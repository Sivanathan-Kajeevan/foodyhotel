export type OrderStatus = 'New' | 'Accepted' | 'Preparing' | 'Ready' | 'Completed' | 'Cancelled';

export interface KitchenNote {
  id: string;
  chefId: string;
  chefName: string;
  note: string;
  text?: string;
  createdAt: string;
}

export interface OrderStatusHistory {
  id: string;
  previousStatus: string;
  newStatus: string;
  changedBy: string;
  changedByName?: string;
  userRole: 'admin' | 'chef' | 'customer' | 'waiter' | 'staff';
  timestamp: string;
  note?: string;
}

export interface KitchenActivityLog {
  id: string;
  orderId: string;
  tableNumber: string;
  action: string;
  status: string;
  performedByName: string;
  performedByRole: string;
  timestamp: string;
  details: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  displayOrder: number;
  isActive: boolean;
  icon?: string;
}

export interface CustomizationOption {
  id: string;
  name: string;
  priceDelta: number; // in LKR (0 if included)
  isAvailable?: boolean;
  displayOrder?: number;
  chillies?: number; // 0 to 4 for spicy visual indicators
  description?: string;
}

export interface CustomizationGroup {
  id: string;
  name: string; // e.g. "Spicy Level", "Sugar Level", "Milk Level", "Temperature", "Portion Size", "Extra Add-ons", "Flavour", "Scoops", "Toppings", "Serving Type"
  type: 'single' | 'multiple';
  required: boolean;
  minSelections?: number;
  maxSelections?: number;
  options: CustomizationOption[];
  displayOrder?: number;
}

export interface SelectedCustomizationOption {
  optionId: string;
  id?: string;
  name: string;
  priceDelta: number;
  chillies?: number;
}

export interface SelectedCustomizationGroup {
  groupId: string;
  groupName: string;
  selectedOptions: SelectedCustomizationOption[];
}

export interface FoodItem {
  id: string;
  name: string;
  categoryId: string;
  categoryName: string;
  price: number; // in LKR (base price)
  description: string;
  image: string;
  isAvailable: boolean;
  isPopular?: boolean;
  isSpecial?: boolean;
  preparationTimeMinutes?: number;
  badge?: string;
  customizationGroups?: CustomizationGroup[];
}

export interface CartItem {
  cartItemId: string; // unique identifier
  foodItem: FoodItem;
  quantity: number;
  selectedCustomizations: SelectedCustomizationGroup[];
  specialInstructions?: string;
  unitPrice: number; // base price + sum(priceDelta)
  itemSubtotal: number; // unitPrice * quantity
}

export interface OrderItem {
  foodId: string;
  name: string;
  price: number; // final unit price including customizations
  unitPrice?: number;
  basePrice?: number;
  quantity: number;
  lineTotal?: number;
  subtotal: number;
  categoryName?: string;
  selectedCustomizations?: SelectedCustomizationGroup[];
  specialInstructions?: string;
}

export type WhatsAppBillingStatus =
  | 'not_generated'
  | 'ready_to_send'
  | 'sending'
  | 'sent'
  | 'delivered'
  | 'failed'
  | 'whatsapp_opened';

export interface OrderFeedback {
  rating: number; // 1 to 5
  comment: string;
  tags?: string[];
  submittedAt: string;
  customerName?: string;
}

export interface Order {
  id: string; // e.g. "FDY-0001"
  customerName: string;
  customerPhone: string;
  tableNumber: string;
  tableId?: string;
  items: OrderItem[];
  subtotal: number;
  taxes?: number;
  serviceCharge?: number;
  discount?: number;
  totalAmount: number;
  status: OrderStatus;
  orderType: 'Dine In' | 'Takeaway';
  orderNotes?: string;
  createdAt: string;
  updatedAt: string;
  whatsappMessage: string;
  whatsappStatus: 'pending' | 'sent' | 'acknowledged';

  // Customer WhatsApp Billing & Receipts
  whatsappBillingStatus?: WhatsAppBillingStatus;
  whatsappBillingTimestamp?: string;
  finalBillGeneratedAt?: string;
  finalBillText?: string;
  customerWhatsAppUrl?: string;

  // Waiter & Serving Task Fields
  assignedWaiterId?: string;
  assignedWaiterName?: string;
  assignedWaiterAt?: string;
  targetPrepTimeMinutes?: number;
  isDelayed?: boolean;

  // Commercial Payment & Refund Fields
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paidAt?: string;
  paidAmount?: number;
  refundedAmount?: number;
  refundRecords?: RefundRecord[];

  // Loyalty Rewards
  loyaltyPointsEarned?: number;
  redeemedLoyaltyPoints?: number;

  // Customer Dining Feedback
  feedback?: OrderFeedback;

  // Tracking & Timestamps
  trackingToken?: string;
  assignedChefId?: string;
  assignedChefName?: string;
  acceptedAt?: string;
  preparingAt?: string;
  readyAt?: string;
  completedAt?: string;
  servedAt?: string;
  acceptedTime?: string;
  preparationStartTime?: string;
  readyTime?: string;
  completedTime?: string;
  kitchenConfirmed?: boolean;
  kitchenConfirmedAt?: string;
  confirmedByWaiterId?: string;
  confirmedByWaiterName?: string;
  declinedByWaiterId?: string;
  declinedByWaiterName?: string;
  declinedAt?: string;
  cancellationReason?: string;
  kitchenNotes?: KitchenNote[];
  statusHistory?: OrderStatusHistory[];
}

export type PaymentStatus = 'unpaid' | 'partially_paid' | 'paid' | 'partially_refunded' | 'refunded' | 'payment_failed';
export type PaymentMethod = 'cash' | 'card' | 'online' | 'bank_transfer';

export interface RefundRecord {
  id: string; // e.g. "RFD-2026-0001"
  orderId: string;
  receiptId?: string;
  customerName: string;
  customerPhone: string;
  originalAmount: number;
  refundAmount: number;
  refundReason: string;
  refundMethod: PaymentMethod | 'original';
  processedBy: string;
  processedAt: string;
  notes?: string;
  refundStatus: 'completed' | 'pending' | 'rejected';
  referenceNumber?: string;
}

export interface Receipt {
  id: string; // e.g. "RCP-2026-0001"
  orderId: string;
  receiptNumber: string;
  customerName: string;
  customerPhone: string;
  tableNumber: string;
  items: OrderItem[];
  subtotal: number;
  taxes?: number;
  serviceCharge?: number;
  discount?: number;
  totalAmount: number;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paidAmount: number;
  paidAt: string;
  cashierName?: string;
  restaurantName: string;
  restaurantAddress: string;
  restaurantPhone: string;
  currency: string;
  createdAt: string;
}

export interface TableReservation {
  id: string; // e.g. "RSV-2026-0001"
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  reservationDate: string; // YYYY-MM-DD
  reservationTime: string; // e.g. "19:30"
  durationMinutes?: number; // 60 min (1 hour period)
  endTime?: string; // e.g. "20:30"
  guestCount: number;
  tableId?: string;
  tableNumber: string;
  status: 'pending' | 'confirmed' | 'seated' | 'completed' | 'cancelled';
  preorderItems?: OrderItem[];
  preorderSubtotal?: number;
  specialRequests?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TableAvailabilityItem {
  id: string;
  tableNumber: string;
  tableName: string;
  capacity: number;
  isAvailable: boolean;
  suitableCapacity: boolean;
  capacityDiff: number;
  conflictTime?: string;
  conflictEndTime?: string;
  conflictReason?: string;
}

export interface ReservationAvailabilityResponse {
  date: string;
  time: string;
  endTime: string;
  guestCount: number;
  tables: TableAvailabilityItem[];
  suggestedTables: TableAvailabilityItem[];
}

export interface LoyaltyTransaction {
  id: string;
  orderId?: string;
  points: number; // positive for earn, negative for redeem/refund
  type: 'earned' | 'redeemed' | 'refund_deduction' | 'bonus';
  description: string;
  timestamp: string;
}

export interface LoyaltyAccount {
  customerPhone: string;
  customerName: string;
  pointsBalance: number;
  lifetimePoints: number;
  tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum VIP';
  transactions: LoyaltyTransaction[];
}

export interface RestaurantTable {
  id: string;
  tableNumber: string; // e.g. "01", "02", "05"
  tableName: string; // e.g. "Table 01"
  capacity: number;
  token: string;
  qrUrl: string;
  isActive: boolean;
  activeOrdersCount?: number;
}

export interface RestaurantSettings {
  restaurantName: string;
  tagline: string;
  whatsappNumber: string;
  whatsappInternational: string;
  currency: string;
  currencyCode: string;
  logoUrl: string;
  contactAddress: string;
  contactPhone: string;
  openingHours: string;
  facebookUrl?: string;
  instagramUrl?: string;
  googleReviewUrl?: string;
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'staff';
}

export interface ChefUser {
  id: string;
  username: string;
  email: string;
  name: string;
  role: 'head_chef' | 'line_chef' | 'pastry_chef' | 'chef';
  phone?: string;
  phoneNumber?: string;
  isActive: boolean;
  accountStatus: 'active' | 'inactive';
  isAvailable?: boolean;
  availabilityStatus?: 'available' | 'unavailable';
  specialization?: string;
  activeOrderCount?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface DashboardStats {
  totalOrders: number;
  todayOrders: number;
  totalSales: number;
  todaySales: number;
  pendingOrders: number;
  completedOrders: number;
  totalFoodItems: number;
  availableFoodItems: number;
  activeTables: number;

  // Kitchen Monitoring Stats
  kitchenTotalOrders?: number;
  kitchenNewOrders?: number;
  kitchenAcceptedOrders?: number;
  kitchenPreparingOrders?: number;
  kitchenReadyOrders?: number;
  kitchenCompletedOrders?: number;
}

export interface WaiterUser {
  id: string;
  name: string;
  username: string;
  phone?: string;
  isAvailable: boolean;
  status: 'available' | 'busy' | 'offline';
  activeTasksCount: number;
  servedOrdersCount: number;
  createdAt: string;
}

export interface BatchCookingSuggestion {
  dishId: string;
  dishName: string;
  orderIds: string[];
  tables: string[];
  totalQuantity: number;
  estimatedBatchTime: number;
  timeSaved: number;
}
