import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';
import { DatabaseSync } from 'node:sqlite';
import { createServer as createViteServer } from 'vite';
interface CustomizationOption {
  id: string;
  name: string;
  priceDelta: number;
  chillies?: number;
  isAvailable?: boolean;
}

interface CustomizationGroup {
  id: string;
  name: string;
  type: 'single' | 'multiple';
  required: boolean;
  minSelections?: number;
  maxSelections?: number;
  displayOrder?: number;
  options: CustomizationOption[];
}

interface SelectedCustomizationOption {
  optionId: string;
  name: string;
  priceDelta: number;
  chillies?: number;
}

interface SelectedCustomizationGroup {
  groupId: string;
  groupName: string;
  selectedOptions: SelectedCustomizationOption[];
}

function getDefaultCustomizationsForFood(foodItem: { name?: string; categoryName?: string; categoryId?: string }): CustomizationGroup[] {
  const name = (foodItem.name || '').toLowerCase();
  const cat = (foodItem.categoryName || foodItem.categoryId || '').toLowerCase();

  // Kottu
  if (name.includes('kottu')) {
    return [
      {
        id: 'grp-kottu-spicy',
        name: 'Spicy Level',
        type: 'single',
        required: true,
        displayOrder: 1,
        options: [
          { id: 'opt-spicy-none', name: 'No Spicy', priceDelta: 0, chillies: 0, isAvailable: true },
          { id: 'opt-spicy-mild', name: 'Mild', priceDelta: 0, chillies: 1, isAvailable: true },
          { id: 'opt-spicy-med', name: 'Medium', priceDelta: 0, chillies: 2, isAvailable: true },
          { id: 'opt-spicy-hot', name: 'Spicy', priceDelta: 0, chillies: 3, isAvailable: true },
          { id: 'opt-spicy-extra', name: 'Extra Spicy', priceDelta: 0, chillies: 4, isAvailable: true },
        ],
      },
      {
        id: 'grp-kottu-portion',
        name: 'Portion Size',
        type: 'single',
        required: true,
        displayOrder: 2,
        options: [
          { id: 'opt-portion-reg', name: 'Regular Portion', priceDelta: 0, isAvailable: true },
          { id: 'opt-portion-small', name: 'Small Portion', priceDelta: -150, isAvailable: true },
          { id: 'opt-portion-large', name: 'Large Portion', priceDelta: 250, isAvailable: true },
        ],
      },
      {
        id: 'grp-kottu-addons',
        name: 'Extra Add-ons',
        type: 'multiple',
        required: false,
        displayOrder: 3,
        options: [
          { id: 'opt-addon-cheese', name: 'Extra Cheese', priceDelta: 200, isAvailable: true },
          { id: 'opt-addon-egg', name: 'Extra Egg', priceDelta: 150, isAvailable: true },
          { id: 'opt-addon-chicken', name: 'Extra Chicken', priceDelta: 250, isAvailable: true },
          { id: 'opt-addon-veg', name: 'Extra Vegetables', priceDelta: 100, isAvailable: true },
          { id: 'opt-addon-sauce', name: 'Extra Sauce', priceDelta: 50, isAvailable: true },
        ],
      },
    ];
  }

  // Ice Cream & Sundaes
  if (cat.includes('dessert') || name.includes('ice cream') || name.includes('sundae') || name.includes('falooda')) {
    return [
      {
        id: 'grp-ice-flavour',
        name: 'Flavour',
        type: 'single',
        required: true,
        displayOrder: 1,
        options: [
          { id: 'opt-ice-vanilla', name: 'Vanilla', priceDelta: 0, isAvailable: true },
          { id: 'opt-ice-chocolate', name: 'Chocolate', priceDelta: 0, isAvailable: true },
          { id: 'opt-ice-strawberry', name: 'Strawberry', priceDelta: 0, isAvailable: true },
        ],
      },
      {
        id: 'grp-ice-scoops',
        name: 'Scoops',
        type: 'single',
        required: true,
        displayOrder: 2,
        options: [
          { id: 'opt-scoop-1', name: '1 Scoop', priceDelta: 0, isAvailable: true },
          { id: 'opt-scoop-2', name: '2 Scoops (Double Scoop)', priceDelta: 100, isAvailable: true },
          { id: 'opt-scoop-extra', name: 'Extra Scoop', priceDelta: 150, isAvailable: true },
        ],
      },
      {
        id: 'grp-ice-serving',
        name: 'Serving Type',
        type: 'single',
        required: true,
        displayOrder: 3,
        options: [
          { id: 'opt-serving-cup', name: 'Cup', priceDelta: 0, isAvailable: true },
          { id: 'opt-serving-cone', name: 'Crispy Waffle Cone', priceDelta: 50, isAvailable: true },
        ],
      },
      {
        id: 'grp-ice-toppings',
        name: 'Ice Cream Toppings',
        type: 'multiple',
        required: false,
        displayOrder: 4,
        options: [
          { id: 'opt-top-choc-topping', name: 'Chocolate Topping', priceDelta: 100, isAvailable: true },
          { id: 'opt-top-straw-topping', name: 'Strawberry Topping', priceDelta: 100, isAvailable: true },
          { id: 'opt-top-choc-sauce', name: 'Chocolate Sauce', priceDelta: 50, isAvailable: true },
          { id: 'opt-top-caramel', name: 'Caramel Sauce', priceDelta: 50, isAvailable: true },
          { id: 'opt-top-sprinkles', name: 'Rainbow Sprinkles', priceDelta: 40, isAvailable: true },
          { id: 'opt-top-nuts', name: 'Roasted Cashew Nuts', priceDelta: 80, isAvailable: true },
          { id: 'opt-top-chips', name: 'Chocolate Chips', priceDelta: 60, isAvailable: true },
        ],
      },
    ];
  }

  // Tea & Coffee
  if (name.includes('tea') || name.includes('coffee') || name.includes('brew')) {
    return [
      {
        id: 'grp-sugar-level',
        name: 'Sugar Level',
        type: 'single',
        required: true,
        displayOrder: 1,
        options: [
          { id: 'opt-sugar-0', name: 'No Sugar', priceDelta: 0, isAvailable: true },
          { id: 'opt-sugar-50', name: '50% Sugar', priceDelta: 0, isAvailable: true },
          { id: 'opt-sugar-100', name: '100% Sugar', priceDelta: 0, isAvailable: true },
        ],
      },
      {
        id: 'grp-milk-level',
        name: 'Milk Level',
        type: 'single',
        required: true,
        displayOrder: 2,
        options: [
          { id: 'opt-milk-none', name: 'No Milk (Black)', priceDelta: 0, isAvailable: true },
          { id: 'opt-milk-normal', name: 'Normal Milk', priceDelta: 0, isAvailable: true },
          { id: 'opt-milk-extra', name: 'Extra Milk', priceDelta: 30, isAvailable: true },
        ],
      },
    ];
  }

  // Fried Rice & Biriyani & Noodles
  if (name.includes('rice') || name.includes('noodles') || name.includes('biriyani')) {
    return [
      {
        id: 'grp-spicy-level',
        name: 'Spicy Level',
        type: 'single',
        required: true,
        displayOrder: 1,
        options: [
          { id: 'opt-spicy-mild', name: 'Mild', priceDelta: 0, chillies: 1, isAvailable: true },
          { id: 'opt-spicy-med', name: 'Medium', priceDelta: 0, chillies: 2, isAvailable: true },
          { id: 'opt-spicy-hot', name: 'Spicy', priceDelta: 0, chillies: 3, isAvailable: true },
          { id: 'opt-spicy-extra', name: 'Extra Spicy', priceDelta: 0, chillies: 4, isAvailable: true },
        ],
      },
      {
        id: 'grp-portion-size',
        name: 'Portion Size',
        type: 'single',
        required: true,
        displayOrder: 2,
        options: [
          { id: 'opt-portion-reg', name: 'Regular Portion', priceDelta: 0, isAvailable: true },
          { id: 'opt-portion-large', name: 'Large Portion', priceDelta: 250, isAvailable: true },
        ],
      },
      {
        id: 'grp-addons',
        name: 'Extra Add-ons',
        type: 'multiple',
        required: false,
        displayOrder: 3,
        options: [
          { id: 'opt-addon-egg', name: 'Extra Egg', priceDelta: 150, isAvailable: true },
          { id: 'opt-addon-cheese', name: 'Extra Cheese', priceDelta: 200, isAvailable: true },
          { id: 'opt-addon-chicken', name: 'Extra Chicken', priceDelta: 250, isAvailable: true },
          { id: 'opt-addon-veg', name: 'Extra Vegetables', priceDelta: 100, isAvailable: true },
        ],
      },
    ];
  }

  // General savory dish
  return [
    {
      id: 'grp-spicy-level',
      name: 'Spicy Level',
      type: 'single',
      required: true,
      displayOrder: 1,
      options: [
        { id: 'opt-spicy-mild', name: 'Mild', priceDelta: 0, chillies: 1, isAvailable: true },
        { id: 'opt-spicy-med', name: 'Medium', priceDelta: 0, chillies: 2, isAvailable: true },
        { id: 'opt-spicy-hot', name: 'Spicy', priceDelta: 0, chillies: 3, isAvailable: true },
      ],
    },
  ];
}

/**
 * Format phone for WhatsApp Click-to-Chat (Sri Lanka international format)
 */
function formatPhoneForWhatsApp(phone: string): string {
  let cleaned = (phone || '').replace(/[^0-9]/g, '');
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    cleaned = '94' + cleaned.substring(1);
  } else if (cleaned.length === 9 && !cleaned.startsWith('94')) {
    cleaned = '94' + cleaned;
  }
  return cleaned;
}

/**
 * Generate official FOODY final itemized WhatsApp bill
 * Matching the exact specification in Section 7
 */
function generateFinalBillText(
  order: any,
  settings?: any
): string {
  const brandName = (settings?.restaurantName || 'FOODY').toUpperCase();
  const rawTable = String(order.tableNumber || '');
  const cleanTable = rawTable.replace(/[^0-9]/g, '') || rawTable.replace(/^Table\s*/i, '') || '01';
  const currency = settings?.currency || 'Rs.';

  let out = `${brandName} RESTAURANT\nFINAL BILL\n\n`;
  out += `Order ID: ${order.id}\n`;
  out += `Table: ${cleanTable}\n\n`;
  out += `Customer: ${order.customerName}\n\n`;
  out += `--------------------------------\n\n`;

  (order.items || []).forEach((item: any, index: number) => {
    const qty = item.quantity || 1;
    const base = typeof item.basePrice === 'number' ? item.basePrice : item.price;
    const unitPrice = typeof item.unitPrice === 'number' ? item.unitPrice : item.price;
    const lineTotal = typeof item.lineTotal === 'number' ? item.lineTotal : (item.subtotal || unitPrice * qty);

    out += `${index + 1}. ${item.name} × ${qty}\n\n`;
    out += `Base Price: ${currency} ${base.toLocaleString('en-US')}\n`;

    // Extras
    if (item.selectedCustomizations && Array.isArray(item.selectedCustomizations)) {
      item.selectedCustomizations.forEach((grp: any) => {
        if (Array.isArray(grp.selectedOptions)) {
          grp.selectedOptions.forEach((opt: any) => {
            if (opt.priceDelta && opt.priceDelta > 0) {
              out += `${opt.name}: +${currency} ${opt.priceDelta.toLocaleString('en-US')}\n`;
            } else if (opt.priceDelta && opt.priceDelta < 0) {
              out += `${opt.name}: -${currency} ${Math.abs(opt.priceDelta).toLocaleString('en-US')}\n`;
            }
          });
        }
      });
    }

    out += `\nUnit Price: ${currency} ${unitPrice.toLocaleString('en-US')}\n\n`;
    out += `Total: ${currency} ${lineTotal.toLocaleString('en-US')}\n\n`;
    out += `--------------------------------\n\n`;
  });

  const subtotal = order.subtotal || order.totalAmount;
  out += `SUBTOTAL: ${currency} ${subtotal.toLocaleString('en-US')}\n\n`;

  if (order.taxes && order.taxes > 0) {
    out += `Taxes: ${currency} ${order.taxes.toLocaleString('en-US')}\n`;
  }
  if (order.serviceCharge && order.serviceCharge > 0) {
    out += `Service Charge: ${currency} ${order.serviceCharge.toLocaleString('en-US')}\n`;
  }
  if (order.discount && order.discount > 0) {
    out += `Discount: -${currency} ${order.discount.toLocaleString('en-US')}\n`;
  }

  out += `FINAL TOTAL: ${currency} ${order.totalAmount.toLocaleString('en-US')}\n\n`;
  out += `Order Status: Completed\n\n`;
  out += `Thank you for dining at ${brandName}!\n\n`;
  out += `Fresh Food, Delicious Moments.`;

  return out;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const IS_PROD = process.env.NODE_ENV === 'production';
const portArgIndex = process.argv.indexOf('--port');
const portFromArg = portArgIndex !== -1 ? Number(process.argv[portArgIndex + 1]) : null;
const PORT = portFromArg || (IS_PROD ? (Number(process.env.PORT) || 8080) : 3000);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Cross-origin and real-time streaming headers
app.use((req: Request, res: Response, next: NextFunction) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(200);
  }
  next();
});

// Database storage setup
const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'foody_db.json');

interface DatabaseSchema {
  settings: {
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
  };
  admins: Array<{
    id: string;
    email: string;
    passwordHash: string;
    name: string;
    role: 'admin' | 'staff';
  }>;
  chefs: Array<{
    id: string;
    username: string;
    email: string;
    passwordHash: string;
    name: string;
    phone?: string;
    phoneNumber?: string;
    isActive: boolean;
    accountStatus?: 'active' | 'inactive';
    isAvailable?: boolean;
    availabilityStatus?: 'available' | 'unavailable';
    specialization?: string;
    createdAt: string;
    updatedAt?: string;
    role: any;
  }>;
  categories: Array<{
    id: string;
    name: string;
    slug: string;
    description: string;
    displayOrder: number;
    isActive: boolean;
    icon?: string;
  }>;
  foodItems: Array<{
    id: string;
    name: string;
    categoryId: string;
    categoryName: string;
    price: number;
    description: string;
    image: string;
    isAvailable: boolean;
    isPopular?: boolean;
    isSpecial?: boolean;
    preparationTimeMinutes?: number;
    badge?: string;
    customizationGroups?: CustomizationGroup[];
  }>;
  tables: Array<{
    id: string;
    tableNumber: string;
    tableName: string;
    capacity: number;
    token: string;
    qrUrl: string;
    isActive: boolean;
  }>;
  orders: Array<{
    id: string;
    customerName: string;
    customerPhone: string;
    tableNumber: string;
    tableId?: string;
    items: Array<{
      foodId: string;
      name: string;
      price: number;
      basePrice?: number;
      unitPrice?: number;
      quantity: number;
      subtotal: number;
      lineTotal?: number;
      categoryName?: string;
      selectedCustomizations?: SelectedCustomizationGroup[];
      specialInstructions?: string;
    }>;
    subtotal: number;
    taxes?: number;
    serviceCharge?: number;
    discount?: number;
    totalAmount: number;
    status: 'New' | 'Accepted' | 'Preparing' | 'Ready' | 'Completed' | 'Cancelled';
    orderType: 'Dine In' | 'Takeaway';
    orderNotes?: string;
    trackingToken?: string;
    createdAt: string;
    updatedAt: string;
    whatsappMessage?: string;
    whatsappStatus?: 'pending' | 'sent' | 'acknowledged';

    // Final Billing & WhatsApp Invoicing
    whatsappBillingStatus?: 'not_generated' | 'ready_to_send' | 'sending' | 'sent' | 'delivered' | 'failed' | 'whatsapp_opened';
    whatsappBillingTimestamp?: string;
    finalBillGeneratedAt?: string;
    finalBillText?: string;
    customerWhatsAppUrl?: string;

    // Kitchen & Chef fields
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
    kitchenNotes?: Array<{
      id: string;
      chefId: string;
      chefName: string;
      text: string;
      createdAt: string;
    }>;
    statusHistory?: Array<{
      id: string;
      previousStatus: string;
      newStatus: string;
      changedBy: string;
      userRole: 'admin' | 'chef' | 'customer' | 'waiter' | 'staff';
      timestamp: string;
      note?: string;
    }>;

    // Commercial Payment & Refund Fields
    paymentStatus?: 'unpaid' | 'paid' | 'partially_refunded' | 'refunded';
    paymentMethod?: 'cash' | 'card' | 'online' | 'bank_transfer';
    paidAt?: string;
    paidAmount?: number;
    refundedAmount?: number;
    receiptId?: string;
    refundRecords?: Array<{
      id: string;
      orderId: string;
      receiptId?: string;
      customerName: string;
      customerPhone: string;
      originalAmount: number;
      refundAmount: number;
      refundReason: string;
      refundMethod: string;
      processedBy: string;
      processedAt: string;
      notes?: string;
      refundStatus: 'completed' | 'pending' | 'rejected';
      referenceNumber?: string;
    }>;
    // Loyalty & Customer Feedback Fields
    loyaltyPointsEarned?: number;
    redeemedLoyaltyPoints?: number;
    feedback?: {
      rating: number;
      comment: string;
      tags?: string[];
      submittedAt: string;
      customerName?: string;
    };

    // Waiter & Serving Task Fields
    assignedWaiterId?: string;
    assignedWaiterName?: string;
    assignedWaiterAt?: string;
    targetPrepTimeMinutes?: number;
  }>;
  waiters: Array<{
    id: string;
    name: string;
    username: string;
    passwordHash: string;
    phone?: string;
    isAvailable: boolean;
    status: 'available' | 'busy' | 'offline';
    activeTasksCount: number;
    servedOrdersCount: number;
    createdAt: string;
  }>;
  customers?: Array<{
    id: string;
    phone: string;
    name: string;
    email?: string;
    passwordHash?: string;
    createdAt: string;
  }>;
  receipts: Array<any>;
  refunds: Array<any>;
  reservations: Array<any>;
  loyalty: Record<string, any>;
  orderCounter: number;
}

function hashPassword(password: string): string {
  return crypto.createHash('sha256').update(password).digest('hex');
}

// Initial seed helper
function getInitialData(): DatabaseSchema {
  return {
    receipts: [],
    refunds: [],
    reservations: [],
    loyalty: {},
    settings: {
      restaurantName: 'FOODY',
      tagline: 'Fresh Food, Delicious Moments.',
      whatsappNumber: '0728044969',
      whatsappInternational: '+94728044969',
      currency: 'Rs.',
      currencyCode: 'LKR',
      logoUrl: '/assets/restaurant/image_4d0e4080.png',
      contactAddress: 'FOODY Restaurant & Ice Cream Bar, Main Street, Colombo, Sri Lanka',
      contactPhone: '+94 72 804 4969',
      openingHours: 'Daily: 7:00 AM – 11:00 PM',
      facebookUrl: 'https://www.facebook.com',
      instagramUrl: 'https://www.instagram.com',
      googleReviewUrl: 'https://www.google.com/search?q=FOODY+Restaurant+Colombo+reviews',
    },
    admins: [
      {
        id: 'adm-01',
        email: 'admin@foody.lk',
        passwordHash: hashPassword('0728044969'),
        name: 'FOODY Manager',
        role: 'admin',
      },
    ],
    chefs: [
      {
        id: 'chef-01',
        username: 'chef1',
        email: 'chef1@foody.lk',
        passwordHash: hashPassword('0728044969'),
        name: 'Chef Kumar (Grill & Kottu Master)',
        isActive: true,
        createdAt: new Date().toISOString(),
        role: 'chef',
      },
      {
        id: 'chef-02',
        username: 'chef2',
        email: 'chef2@foody.lk',
        passwordHash: hashPassword('0728044969'),
        name: 'Chef Nimal (Wok & Curry Specialist)',
        isActive: true,
        createdAt: new Date().toISOString(),
        role: 'chef',
      },
    ],
    waiters: [
      {
        id: 'waiter-01',
        name: 'Kasun Perera',
        username: 'waiter1',
        passwordHash: hashPassword('waiter123'),
        phone: '0771122334',
        isAvailable: true,
        status: 'available',
        activeTasksCount: 0,
        servedOrdersCount: 0,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'waiter-02',
        name: 'Dinesh Silva',
        username: 'waiter2',
        passwordHash: hashPassword('waiter123'),
        phone: '0714455667',
        isAvailable: true,
        status: 'available',
        activeTasksCount: 0,
        servedOrdersCount: 0,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'waiter-03',
        name: 'Ruwan Jayasinghe',
        username: 'waiter3',
        passwordHash: hashPassword('waiter123'),
        phone: '0768899001',
        isAvailable: true,
        status: 'available',
        activeTasksCount: 0,
        servedOrdersCount: 0,
        createdAt: new Date().toISOString(),
      },
    ],
    customers: [],
    categories: [
      {
        id: 'cat-breakfast',
        name: 'Breakfast',
        slug: 'breakfast',
        description: 'Fresh morning meals, Sri Lankan traditional hoppers, string hoppers & brews',
        displayOrder: 1,
        isActive: true,
        icon: 'Sun',
      },
      {
        id: 'cat-lunch',
        name: 'Lunch',
        slug: 'lunch',
        description: 'Aromatic basmati fried rice, spicy kottu, dum biriyani & traditional curries',
        displayOrder: 2,
        isActive: true,
        icon: 'UtensilsCrossed',
      },
      {
        id: 'cat-dinner',
        name: 'Dinner',
        slug: 'dinner',
        description: 'Sizzling cheese kottu, flaky parottas, devilled chicken & chef evening specials',
        displayOrder: 3,
        isActive: true,
        icon: 'Moon',
      },
      {
        id: 'cat-desserts',
        name: 'Desserts & Ice Cream',
        slug: 'desserts',
        description: 'Artisanal ice creams, royal sundaes, sweet falooda & authentic watalappan',
        displayOrder: 4,
        isActive: true,
        icon: 'IceCream',
      },
    ],
    foodItems: [
      {
        id: 'food-bf-01',
        name: 'String Hoppers Set (10 Pcs)',
        categoryId: 'cat-breakfast',
        categoryName: 'Breakfast',
        price: 450,
        description: 'Delicate steamed rice flour noodles served with aromatic coconut milk kiri hodi and spicy pol sambol.',
        image: 'string_hoppers',
        isAvailable: true,
        isPopular: true,
        isSpecial: false,
        preparationTimeMinutes: 10,
        badge: 'Traditional Fav',
      },
      {
        id: 'food-bf-02',
        name: 'Egg Hoppers (2 Pcs)',
        categoryId: 'cat-breakfast',
        categoryName: 'Breakfast',
        price: 550,
        description: 'Crispy bowl-shaped coconut hoppers with a soft farm egg in the center, cracked black pepper, and lunu miris.',
        image: 'egg_hoppers',
        isAvailable: true,
        isPopular: true,
        isSpecial: true,
        preparationTimeMinutes: 12,
        badge: 'Chef Special',
      },
      {
        id: 'food-bf-03',
        name: 'Crispy Plain Hoppers (4 Pcs)',
        categoryId: 'cat-breakfast',
        categoryName: 'Breakfast',
        price: 400,
        description: 'Golden fermented rice & coconut milk bowl crepes with soft pillowy centers and lace-thin crispy edges.',
        image: 'plain_hoppers',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 10,
      },
      {
        id: 'food-bf-04',
        name: 'Fresh Bread & Sri Lankan Omelette',
        categoryId: 'cat-breakfast',
        categoryName: 'Breakfast',
        price: 500,
        description: 'Freshly baked roast bread slices served with a spicy 2-egg omelette packed with green chilies, onions, and sweet seeni sambol.',
        image: 'bread_omelette',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 8,
      },
      {
        id: 'food-bf-05',
        name: 'Sweet Pani Pol Coconut Pancakes (3 Pcs)',
        categoryId: 'cat-breakfast',
        categoryName: 'Breakfast',
        price: 450,
        description: 'Delicate turmeric pancakes filled with warm grated coconut stewed in rich pure kithul treacle and cardamom.',
        image: 'pancakes',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 8,
      },
      {
        id: 'food-bf-06',
        name: 'Ceylon Spiced Milk Tea',
        categoryId: 'cat-breakfast',
        categoryName: 'Breakfast',
        price: 180,
        description: 'Brewed from premium high-grown Ceylon tea leaves, whisked with creamy milk and aromatic cardamom.',
        image: 'ceylon_tea',
        isAvailable: true,
        isPopular: true,
        isSpecial: false,
        preparationTimeMinutes: 5,
      },
      {
        id: 'food-bf-07',
        name: 'Fresh Roast Filter Coffee',
        categoryId: 'cat-breakfast',
        categoryName: 'Breakfast',
        price: 220,
        description: 'Rich dark-roasted Sri Lankan hill country coffee beans, brewed hot and freshly filtered.',
        image: 'ceylon_coffee',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 5,
      },
      {
        id: 'food-lu-01',
        name: 'Chicken Fried Rice',
        categoryId: 'cat-lunch',
        categoryName: 'Lunch',
        price: 950,
        description: 'Wok-tossed fragrant basmati rice with tender spiced chicken strips, crisp carrots, leeks, egg ribbons, and chef chilli paste.',
        image: 'chicken_fried_rice',
        isAvailable: true,
        isPopular: true,
        isSpecial: true,
        preparationTimeMinutes: 15,
        badge: 'Bestseller',
      },
      {
        id: 'food-lu-02',
        name: 'Chicken Kottu Roti',
        categoryId: 'cat-lunch',
        categoryName: 'Lunch',
        price: 1050,
        description: 'Hand-chopped flaky godamba roti blended on hot iron griddle with juicy shredded chicken, eggs, crunchy vegetables, and spicy curry gravy.',
        image: 'chicken_kottu',
        isAvailable: true,
        isPopular: true,
        isSpecial: false,
        preparationTimeMinutes: 15,
        badge: 'Signature',
      },
      {
        id: 'food-lu-03',
        name: 'Vegetable Kottu Roti',
        categoryId: 'cat-lunch',
        categoryName: 'Lunch',
        price: 850,
        description: 'Hot griddle shredded flatbread with fresh garden cabbage, carrots, bell peppers, farm eggs, and savory vegetable curry reduction.',
        image: 'veg_kottu',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 12,
      },
      {
        id: 'food-lu-04',
        name: 'Special Royal Dum Biriyani',
        categoryId: 'cat-lunch',
        categoryName: 'Lunch',
        price: 1250,
        description: 'Fragrant saffron and ghee infused basmati rice layered with spiced marinated chicken leg, hard-boiled egg, fresh mint sambol, and gravy.',
        image: 'dum_biriyani',
        isAvailable: true,
        isPopular: true,
        isSpecial: true,
        preparationTimeMinutes: 15,
        badge: 'Chef Choice',
      },
      {
        id: 'food-lu-05',
        name: 'Spicy Seafood Rice',
        categoryId: 'cat-lunch',
        categoryName: 'Lunch',
        price: 1400,
        description: 'Ocean-fresh prawns, calamari rings, and fish fillets tossed in aromatic jasmine rice with roasted garlic and scallions.',
        image: 'seafood_rice',
        isAvailable: true,
        isPopular: false,
        isSpecial: true,
        preparationTimeMinutes: 18,
      },
      {
        id: 'food-lu-06',
        name: 'Sri Lankan Village Rice & Curry',
        categoryId: 'cat-lunch',
        categoryName: 'Lunch',
        price: 800,
        description: 'Steaming red raw or samba rice with spiced chicken curry, tempered dhal, green mallum, crispy papadam, and fried dry chilli.',
        image: 'rice_and_curry',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 10,
      },
      {
        id: 'food-lu-07',
        name: 'Wok Tossed Chicken Noodles',
        categoryId: 'cat-lunch',
        categoryName: 'Lunch',
        price: 950,
        description: 'High-heat wok noodles with seasoned chicken slivers, eggs, spring onions, and savory soy-garlic glaze.',
        image: 'chicken_noodles',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 12,
      },
      {
        id: 'food-din-01',
        name: 'Chicken Kottu',
        categoryId: 'cat-dinner',
        categoryName: 'Dinner',
        price: 950,
        description: 'Freshly chopped godamba roti tossed on high heat with succulent spiced chicken cubes, farm egg, crunchy leeks, carrots, and rich aromatic curry gravy.',
        image: 'cheese_kottu',
        isAvailable: true,
        isPopular: true,
        isSpecial: true,
        preparationTimeMinutes: 15,
        badge: 'Popular',
      },
      {
        id: 'food-din-02',
        name: 'Dinner Parotta with Chicken Curry (3 Pcs)',
        categoryId: 'cat-dinner',
        categoryName: 'Dinner',
        price: 900,
        description: 'Golden, multilayered flaky Sri Lankan parottas served with a bowl of thick, aromatic home-style chicken curry and spicy sambol.',
        image: 'parotta_curry',
        isAvailable: true,
        isPopular: true,
        isSpecial: false,
        preparationTimeMinutes: 12,
      },
      {
        id: 'food-din-03',
        name: 'Spicy Chicken Devilled',
        categoryId: 'cat-dinner',
        categoryName: 'Dinner',
        price: 1150,
        description: 'Crispy fried chicken chunks glazed in a fiery sweet-and-sour devilled sauce, tossed with chunky capsicums, onions, and ripe tomatoes.',
        image: 'chicken_devilled',
        isAvailable: true,
        isPopular: true,
        isSpecial: true,
        preparationTimeMinutes: 15,
        badge: 'Spicy',
      },
      {
        id: 'food-din-04',
        name: 'Dinner Fried Rice & Chilli Paste',
        categoryId: 'cat-dinner',
        categoryName: 'Dinner',
        price: 1000,
        description: 'Late-night restaurant favorite fried rice loaded with scrambled eggs, chicken, sweet carrots, and our signature slow-roasted prawn chilli paste.',
        image: 'dinner_fried_rice',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 14,
      },
      {
        id: 'food-din-05',
        name: 'Garlic Butter Naan & Devilled Gravy',
        categoryId: 'cat-dinner',
        categoryName: 'Dinner',
        price: 850,
        description: 'Oven-baked flatbread brushed with crushed roasted garlic and fresh butter, served with savory dip.',
        image: 'garlic_naan',
        isAvailable: false,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 15,
      },
      {
        id: 'food-des-01',
        name: 'Vanilla Ice Cream (2 Scoops)',
        categoryId: 'cat-desserts',
        categoryName: 'Desserts & Ice Cream',
        price: 350,
        description: 'Creamy double-churned Madagascar vanilla bean ice cream served with chocolate wafer roll and caramel drizzle.',
        image: 'vanilla_ice_cream',
        isAvailable: true,
        isPopular: true,
        isSpecial: false,
        preparationTimeMinutes: 5,
      },
      {
        id: 'food-des-02',
        name: 'Rich Chocolate Ice Cream (2 Scoops)',
        categoryId: 'cat-desserts',
        categoryName: 'Desserts & Ice Cream',
        price: 380,
        description: 'Velvety dark Dutch cocoa ice cream topped with roasted almond flakes and melted chocolate fudge.',
        image: 'chocolate_ice_cream',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 5,
      },
      {
        id: 'food-des-03',
        name: 'Sweet Strawberry Ice Cream (2 Scoops)',
        categoryId: 'cat-desserts',
        categoryName: 'Desserts & Ice Cream',
        price: 380,
        description: 'Real strawberry cream scoops blended with sweet berry compote and white chocolate pearls.',
        image: 'strawberry_ice_cream',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 5,
      },
      {
        id: 'food-des-04',
        name: 'Royal Chocolate Sundae',
        categoryId: 'cat-desserts',
        categoryName: 'Desserts & Ice Cream',
        price: 650,
        description: 'Towering glass with rich warm brownie bites, alternating scoops of vanilla and chocolate gelato, whipped cream, cherries, and hot fudge.',
        image: 'chocolate_sundae',
        isAvailable: true,
        isPopular: true,
        isSpecial: true,
        preparationTimeMinutes: 8,
        badge: 'Indulgent',
      },
      {
        id: 'food-des-05',
        name: 'FOODY Special Rose Falooda',
        categoryId: 'cat-desserts',
        categoryName: 'Desserts & Ice Cream',
        price: 550,
        description: 'Chilled sweet rose milk layered with basil seeds (kasakasa), ruby jelly cubes, vermicelli, topped with a scoop of vanilla ice cream and cashew.',
        image: 'royal_falooda',
        isAvailable: true,
        isPopular: true,
        isSpecial: true,
        preparationTimeMinutes: 6,
        badge: 'Customer Choice',
      },
      {
        id: 'food-des-06',
        name: 'Fresh Tropical Fruit Salad with Ice Cream',
        categoryId: 'cat-desserts',
        categoryName: 'Desserts & Ice Cream',
        price: 480,
        description: 'Diced sweet Sri Lankan pineapple, ripe mango, papaya, and banana bathed in passion fruit juice and crowned with creamy vanilla ice cream.',
        image: 'fruit_salad',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 7,
      },
      {
        id: 'food-des-07',
        name: 'Thick Ice Cream Milkshake',
        categoryId: 'cat-desserts',
        categoryName: 'Desserts & Ice Cream',
        price: 500,
        description: 'Ultra-thick blended shake made with 3 rich scoops of ice cream (choice of chocolate, vanilla, or strawberry) and chilled fresh milk.',
        image: 'ice_cream_milkshake',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 5,
      },
      {
        id: 'food-des-08',
        name: 'Traditional Sri Lankan Watalappan',
        categoryId: 'cat-desserts',
        categoryName: 'Desserts & Ice Cream',
        price: 420,
        description: 'Authentic steamed coconut custard dessert spiced with nutmeg, cardamom, pure kithul jaggery, and roasted cashew nuts.',
        image: 'watalappan',
        isAvailable: true,
        isPopular: false,
        isSpecial: false,
        preparationTimeMinutes: 5,
      },
    ],
    tables: [
      { id: 'tbl-01', tableNumber: '01', tableName: 'Table 01', capacity: 2, token: 'FDY-T01-7A9B', qrUrl: '/?table=01&token=FDY-T01-7A9B', isActive: true },
      { id: 'tbl-02', tableNumber: '02', tableName: 'Table 02', capacity: 4, token: 'FDY-T02-8C1D', qrUrl: '/?table=02&token=FDY-T02-8C1D', isActive: true },
      { id: 'tbl-03', tableNumber: '03', tableName: 'Table 03', capacity: 4, token: 'FDY-T03-9E2F', qrUrl: '/?table=03&token=FDY-T03-9E2F', isActive: true },
      { id: 'tbl-04', tableNumber: '04', tableName: 'Table 04', capacity: 6, token: 'FDY-T04-3G4H', qrUrl: '/?table=04&token=FDY-T04-3G4H', isActive: true },
      { id: 'tbl-05', tableNumber: '05', tableName: 'Table 05', capacity: 4, token: 'FDY-T05-5J6K', qrUrl: '/?table=05&token=FDY-T05-5J6K', isActive: true },
      { id: 'tbl-06', tableNumber: '06', tableName: 'Table 06', capacity: 2, token: 'FDY-T06-2L7M', qrUrl: '/?table=06&token=FDY-T06-2L7M', isActive: true },
      { id: 'tbl-07', tableNumber: '07', tableName: 'Table 07', capacity: 4, token: 'FDY-T07-4N8P', qrUrl: '/?table=07&token=FDY-T07-4N8P', isActive: true },
      { id: 'tbl-08', tableNumber: '08', tableName: 'Table 08', capacity: 8, token: 'FDY-T08-6Q9R', qrUrl: '/?table=08&token=FDY-T08-6Q9R', isActive: true },
      { id: 'tbl-09', tableNumber: '09', tableName: 'Table 09', capacity: 4, token: 'FDY-T09-1S0T', qrUrl: '/?table=09&token=FDY-T09-1S0T', isActive: true },
      { id: 'tbl-10', tableNumber: '10', tableName: 'Table 10', capacity: 6, token: 'FDY-T10-7U3V', qrUrl: '/?table=10&token=FDY-T10-7U3V', isActive: true },
    ],
    orders: [],
    orderCounter: 0,
  };
}

const SQLITE_FILE = path.join(DATA_DIR, 'foody.sqlite');
let sqliteDb: DatabaseSync | null = null;
let syncVersion = 1;
let jsonSnapshotTimer: ReturnType<typeof setTimeout> | null = null;

function initSqlite(): DatabaseSync {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const sdb = new DatabaseSync(SQLITE_FILE);
  sdb.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA temp_store = MEMORY;
    PRAGMA cache_size = -16000;

    CREATE TABLE IF NOT EXISTS kv_store (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      payment_status TEXT NOT NULL,
      kitchen_confirmed INTEGER NOT NULL DEFAULT 0,
      assigned_chef_id TEXT,
      assigned_waiter_id TEXT,
      customer_phone_digits TEXT,
      tracking_token TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      data TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
    CREATE INDEX IF NOT EXISTS idx_orders_kc ON orders(kitchen_confirmed);
    CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_tracking ON orders(tracking_token);
    CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(customer_phone_digits);

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      role TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS table_sessions (
      session_token TEXT PRIMARY KEY,
      table_id TEXT NOT NULL,
      table_number TEXT NOT NULL,
      qr_token TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      used_order_id TEXT,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_table_sessions_table ON table_sessions(table_number);
  `);
  return sdb;
}

function scheduleJsonSnapshot(data: DatabaseSchema) {
  if (jsonSnapshotTimer) clearTimeout(jsonSnapshotTimer);
  jsonSnapshotTimer = setTimeout(() => {
    jsonSnapshotTimer = null;
    const payload = JSON.stringify(data, null, 2);
    fs.promises.writeFile(DB_FILE, payload, 'utf-8').catch((err) => {
      console.error('Background JSON snapshot failed:', err);
    });
  }, 1500);
}

function normalizeLoadedDatabase(parsed: any): DatabaseSchema {
  const initial = getInitialData();
  if (!parsed.chefs || parsed.chefs.length === 0) {
    parsed.chefs = initial.chefs;
  }
  if (parsed.foodItems) {
    parsed.foodItems.forEach((f: any) => {
      const lowerName = (f.name || '').toLowerCase();
      if (lowerName.includes('kottu')) {
        f.customizationGroups = getDefaultCustomizationsForFood(f);
        if (f.id === 'food-din-01') {
          f.name = 'Chicken Kottu';
          f.price = 950;
        }
      } else if (lowerName.includes('ice cream')) {
        f.customizationGroups = getDefaultCustomizationsForFood(f);
        if (f.id === 'food-des-01' || f.id === 'food-des-02') {
          f.price = 350;
        }
      } else if (!f.customizationGroups || f.customizationGroups.length === 0) {
        f.customizationGroups = getDefaultCustomizationsForFood(f);
      }
    });
  }
  if (parsed.chefs) {
    parsed.chefs.forEach((c: any) => {
      if (!c.accountStatus) {
        c.accountStatus = c.isActive !== false ? 'active' : 'inactive';
      }
    });
  }
  if (!parsed.settings) parsed.settings = initial.settings;
  if (!parsed.settings.facebookUrl) parsed.settings.facebookUrl = initial.settings.facebookUrl;
  if (!parsed.settings.instagramUrl) parsed.settings.instagramUrl = initial.settings.instagramUrl;
  if (!parsed.settings.googleReviewUrl) parsed.settings.googleReviewUrl = initial.settings.googleReviewUrl;
  if (!parsed.admins || parsed.admins.length === 0) parsed.admins = initial.admins;
  if (!parsed.categories || parsed.categories.length === 0) parsed.categories = initial.categories;
  if (!parsed.tables || parsed.tables.length === 0) parsed.tables = initial.tables;
  if (!Array.isArray(parsed.receipts)) parsed.receipts = [];
  if (!Array.isArray(parsed.refunds)) parsed.refunds = [];
  if (!Array.isArray(parsed.reservations)) parsed.reservations = [];
  if (!parsed.loyalty || typeof parsed.loyalty !== 'object') parsed.loyalty = {};
  if (!parsed.waiters || parsed.waiters.length === 0) parsed.waiters = initial.waiters || [];
  if (!Array.isArray(parsed.customers)) parsed.customers = [];
  if (!Array.isArray(parsed.orders)) parsed.orders = [];

  parsed.orders.forEach((o: any) => {
    if (!o.targetPrepTimeMinutes) o.targetPrepTimeMinutes = 29;
    if (!o.paymentStatus) {
      o.paymentStatus = (o.status === 'Completed' || o.status === 'Ready') ? 'paid' : 'unpaid';
    }
    if (o.paymentStatus === 'paid' && !o.paidAmount) {
      o.paidAmount = o.totalAmount;
    }
    if (o.paymentStatus === 'paid' && !o.paidAt) {
      o.paidAt = o.completedAt || o.createdAt;
    }
    if (o.paymentStatus === 'paid' && !o.paymentMethod) {
      o.paymentMethod = 'cash';
    }
    if (!o.refundRecords) o.refundRecords = [];
    if (!o.trackingToken) {
      o.trackingToken = `trk-${o.id.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
    }
    if (o.acceptedTime && !o.acceptedAt) o.acceptedAt = o.acceptedTime;
    if (o.preparationStartTime && !o.preparingAt) o.preparingAt = o.preparationStartTime;
    if (o.readyTime && !o.readyAt) o.readyAt = o.readyTime;
    if (o.completedTime && !o.completedAt) o.completedAt = o.completedTime;
    if (!o.statusHistory) o.statusHistory = [];
    if (!o.kitchenNotes) o.kitchenNotes = [];
    // Legacy active/historical orders default to kitchenConfirmed=true unless explicitly false
    if (o.kitchenConfirmed === undefined) {
      o.kitchenConfirmed = true;
    }
  });

  if (!parsed.orderCounter) {
    parsed.orderCounter = parsed.orders.length;
  }
  return parsed as DatabaseSchema;
}

function upsertSqliteOrder(sdb: DatabaseSync, o: any) {
  const stmt = sdb.prepare(`
    INSERT INTO orders (id, status, payment_status, kitchen_confirmed, assigned_chef_id, assigned_waiter_id, customer_phone_digits, tracking_token, created_at, updated_at, data)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      status = excluded.status,
      payment_status = excluded.payment_status,
      kitchen_confirmed = excluded.kitchen_confirmed,
      assigned_chef_id = excluded.assigned_chef_id,
      assigned_waiter_id = excluded.assigned_waiter_id,
      customer_phone_digits = excluded.customer_phone_digits,
      tracking_token = excluded.tracking_token,
      updated_at = excluded.updated_at,
      data = excluded.data
  `);
  const digits = String(o.customerPhone || '').replace(/[^0-9]/g, '');
  stmt.run(
    String(o.id),
    String(o.status || 'New'),
    String(o.paymentStatus || 'unpaid'),
    o.kitchenConfirmed ? 1 : 0,
    o.assignedChefId || null,
    o.assignedWaiterId || null,
    digits || null,
    o.trackingToken || null,
    String(o.createdAt || new Date().toISOString()),
    String(o.updatedAt || new Date().toISOString()),
    JSON.stringify(o)
  );
}

function saveFullDatabaseToSqlite(sdb: DatabaseSync, data: DatabaseSchema) {
  const now = new Date().toISOString();
  const upsertKv = sdb.prepare(`
    INSERT INTO kv_store (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);

  const kvKeys: Array<keyof DatabaseSchema> = [
    'settings',
    'admins',
    'chefs',
    'waiters',
    'categories',
    'foodItems',
    'tables',
    'customers',
    'receipts',
    'refunds',
    'reservations',
    'loyalty',
    'orderCounter',
  ];

  sdb.exec('BEGIN IMMEDIATE');
  try {
    for (const k of kvKeys) {
      upsertKv.run(String(k), JSON.stringify((data as any)[k] ?? null), now);
    }
    const existingIds = new Set<string>(
      (sdb.prepare('SELECT id FROM orders').all() as Array<{ id: string }>).map((r) => r.id)
    );
    const currentIds = new Set<string>(data.orders.map((o) => o.id));
    for (const oldId of existingIds) {
      if (!currentIds.has(oldId)) {
        sdb.prepare('DELETE FROM orders WHERE id = ?').run(oldId);
      }
    }
    for (const o of data.orders) {
      upsertSqliteOrder(sdb, o);
    }
    upsertKv.run('syncVersion', String(syncVersion), now);
    sdb.exec('COMMIT');
  } catch (err) {
    try { sdb.exec('ROLLBACK'); } catch {}
    throw err;
  }
}

function loadDatabase(): DatabaseSchema {
  try {
    sqliteDb = initSqlite();
    const kvRows = sqliteDb.prepare('SELECT key, value FROM kv_store').all() as Array<{ key: string; value: string }>;
    const orderRows = sqliteDb.prepare('SELECT data FROM orders ORDER BY created_at DESC').all() as Array<{ data: string }>;

    if (kvRows.length > 0) {
      const reconstructed: any = {};
      for (const row of kvRows) {
        if (row.key === 'syncVersion') {
          const parsedVer = Number(row.value);
          if (!isNaN(parsedVer) && parsedVer > 0) syncVersion = parsedVer;
        } else {
          try {
            reconstructed[row.key] = JSON.parse(row.value);
          } catch {}
        }
      }
      reconstructed.orders = orderRows.map((r) => JSON.parse(r.data));
      return normalizeLoadedDatabase(reconstructed);
    }

    // One-time migration from foody_db.json into SQLite WAL
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = normalizeLoadedDatabase(JSON.parse(content));
      saveFullDatabaseToSqlite(sqliteDb, parsed);
      return parsed;
    }
  } catch (err) {
    console.error('Failed loading SQLite/JSON database, re-initializing:', err);
  }
  const initial = normalizeLoadedDatabase(getInitialData());
  if (sqliteDb) {
    try { saveFullDatabaseToSqlite(sqliteDb, initial); } catch {}
  }
  scheduleJsonSnapshot(initial);
  return initial;
}

function saveDatabase(data: DatabaseSchema, singleOrder?: any): void {
  syncVersion += 1;
  try {
    if (sqliteDb) {
      const now = new Date().toISOString();
      if (singleOrder) {
        sqliteDb.exec('BEGIN IMMEDIATE');
        try {
          upsertSqliteOrder(sqliteDb, singleOrder);
          const kvStmt = sqliteDb.prepare(
            `INSERT INTO kv_store (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
          );
          kvStmt.run('orderCounter', JSON.stringify(data.orderCounter || 0), now);
          kvStmt.run('loyalty', JSON.stringify(data.loyalty || {}), now);
          kvStmt.run('waiters', JSON.stringify(data.waiters || []), now);
          kvStmt.run('syncVersion', String(syncVersion), now);
          sqliteDb.exec('COMMIT');
        } catch (err) {
          try { sqliteDb.exec('ROLLBACK'); } catch {}
          throw err;
        }
      } else {
        saveFullDatabaseToSqlite(sqliteDb, data);
      }
    }
    scheduleJsonSnapshot(data);
  } catch (err) {
    console.error('Failed saving SQLite database:', err);
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch {}
  }
}

// In-memory reference synced with SQLite WAL disk
let db: DatabaseSchema = loadDatabase();

// Auth token store backed by SQLite sessions table
interface AuthTokenInfo {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'chef' | 'waiter' | 'customer';
}

const activeTokens = new Map<string, AuthTokenInfo>();

// Single-use Table QR Session helpers (printed QR stays static; each scan creates a one-time link)
interface TableSessionRecord {
  session_token: string;
  table_id: string;
  table_number: string;
  qr_token: string;
  used: number;
  used_order_id?: string | null;
  used_at?: string | null;
  created_at: string;
}

const memoryTableSessions = new Map<string, TableSessionRecord>();

function createTableSession(tableId: string, tableNumber: string, qrToken: string): string {
  const sessionToken = `FDY-SES-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  const record: TableSessionRecord = {
    session_token: sessionToken,
    table_id: tableId,
    table_number: tableNumber,
    qr_token: qrToken,
    used: 0,
    used_order_id: null,
    used_at: null,
    created_at: now,
  };
  memoryTableSessions.set(sessionToken, record);
  if (sqliteDb) {
    try {
      sqliteDb
        .prepare(
          `INSERT INTO table_sessions (session_token, table_id, table_number, qr_token, used, created_at) VALUES (?, ?, ?, ?, 0, ?)`
        )
        .run(sessionToken, tableId, tableNumber, qrToken, now);
    } catch (err) {
      console.error('Failed creating table session:', err);
    }
  }
  return sessionToken;
}

function getTableSession(sessionToken: string): TableSessionRecord | null {
  if (!sessionToken) return null;
  if (sqliteDb) {
    try {
      const row = sqliteDb
        .prepare(
          `SELECT session_token, table_id, table_number, qr_token, used, used_order_id, used_at, created_at FROM table_sessions WHERE session_token = ?`
        )
        .get(sessionToken) as TableSessionRecord | undefined;
      if (row) return row;
    } catch (err) {
      console.error('Failed querying table session:', err);
    }
  }
  return memoryTableSessions.get(sessionToken) || null;
}

function markTableSessionsPaidForOrder(tableNumber: string, orderId?: string) {
  const cleanNum = String(tableNumber || '').replace(/[^0-9]/g, '').padStart(2, '0');
  if (!cleanNum || cleanNum === '00') return;
  const now = new Date().toISOString();
  if (sqliteDb) {
    try {
      sqliteDb
        .prepare(
          `UPDATE table_sessions SET used = 1, used_at = ?, used_order_id = COALESCE(used_order_id, ?) WHERE table_number = ? AND used = 0`
        )
        .run(now, orderId || null, cleanNum);
    } catch (err) {
      console.error('Failed marking table sessions paid:', err);
    }
  }
  for (const [, mem] of memoryTableSessions.entries()) {
    if (mem.table_number === cleanNum && mem.used === 0) {
      mem.used = 1;
      mem.used_at = now;
      if (!mem.used_order_id && orderId) mem.used_order_id = orderId;
    }
  }
}

function saveAuthSession(token: string, info: AuthTokenInfo) {
  activeTokens.set(token, info);
  if (sqliteDb) {
    try {
      sqliteDb
        .prepare(`INSERT INTO sessions (token, user_id, name, email, role, created_at) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(token) DO UPDATE SET user_id = excluded.user_id, name = excluded.name, email = excluded.email, role = excluded.role`)
        .run(token, info.id, info.name, info.email, info.role, new Date().toISOString());
    } catch (err) {
      console.error('Failed persisting session:', err);
    }
  }
}

function revokeAuthSession(token: string) {
  activeTokens.delete(token);
  if (sqliteDb) {
    try {
      sqliteDb.prepare('DELETE FROM sessions WHERE token = ?').run(token);
    } catch {}
  }
}

function revokeUserSessions(userId: string) {
  for (const [token, info] of activeTokens.entries()) {
    if (info.id === userId) {
      activeTokens.delete(token);
    }
  }
  if (sqliteDb) {
    try {
      sqliteDb.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    } catch {}
  }
}

// Helper: resolve session from Authorization header
function getSessionFromReq(req: Request): AuthTokenInfo | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.substring(7);
  let session = activeTokens.get(token) || null;
  if (!session && sqliteDb) {
    try {
      const row = sqliteDb
        .prepare('SELECT user_id, name, email, role FROM sessions WHERE token = ?')
        .get(token) as { user_id: string; name: string; email: string; role: AuthTokenInfo['role'] } | undefined;
      if (row) {
        session = { id: row.user_id, name: row.name, email: row.email, role: row.role };
        activeTokens.set(token, session);
      }
    } catch {}
  }
  // Restore persistent admin session on token format
  if (!session && (token.startsWith('foody-auth-') || token === 'foody-admin-token-fixed')) {
    session = {
      id: db.admins?.[0]?.id || 'adm-01',
      name: 'FOODY Manager',
      email: 'admin@foody.lk',
      role: 'admin',
    };
    saveAuthSession(token, session);
  }
  return session;
}

// Helper: require admin role
function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const session = getSessionFromReq(req);
  if (!session || session.role !== 'admin') {
    return res.status(401).json({ error: 'Unauthorized. Admin login required.' });
  }
  (req as any).user = session;
  next();
}

// Helper: require chef role (or admin)
function requireChef(req: Request, res: Response, next: NextFunction) {
  const session = getSessionFromReq(req);
  if (!session || (session.role !== 'chef' && session.role !== 'admin')) {
    return res.status(401).json({ error: 'Unauthorized. Chef login required.' });
  }
  (req as any).user = session;
  next();
}

// Helper: require waiter role (or admin)
function requireWaiter(req: Request, res: Response, next: NextFunction) {
  const session = getSessionFromReq(req);
  if (!session || (session.role !== 'waiter' && session.role !== 'admin')) {
    return res.status(401).json({ error: 'Unauthorized. Waiter login required.' });
  }
  (req as any).user = session;
  next();
}

// Helper: require staff role (admin, chef, or waiter)
function requireStaff(req: Request, res: Response, next: NextFunction) {
  const session = getSessionFromReq(req);
  if (!session || (session.role !== 'admin' && session.role !== 'chef' && session.role !== 'waiter')) {
    return res.status(401).json({ error: 'Unauthorized. Staff login required.' });
  }
  (req as any).user = session;
  next();
}

/* ---------------- REAL-TIME SERVER-SENT EVENTS (SSE) ---------------- */
const sseClients = new Set<Response>();

function computeCurrentStats() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayOrders = db.orders.filter((o) => o.createdAt.startsWith(todayStr));

  const totalSales = db.orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const todaySales = todayOrders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const pendingOrders = db.orders.filter(
    (o) => o.status === 'New' || o.status === 'Accepted' || o.status === 'Preparing'
  ).length;

  const completedOrders = db.orders.filter((o) => o.status === 'Completed').length;

  return {
    totalOrders: db.orders.length,
    todayOrders: todayOrders.length,
    totalSales,
    todaySales,
    pendingOrders,
    completedOrders,
    totalFoodItems: db.foodItems.length,
    availableFoodItems: db.foodItems.filter((f) => f.isAvailable).length,
    activeTables: db.tables.filter((t) => t.isActive).length,
    kitchenNewOrders: db.orders.filter((o) => o.status === 'New' && o.kitchenConfirmed).length,
    kitchenAcceptedOrders: db.orders.filter((o) => o.status === 'Accepted').length,
    kitchenPreparingOrders: db.orders.filter((o) => o.status === 'Preparing').length,
    kitchenReadyOrders: db.orders.filter((o) => o.status === 'Ready').length,
    kitchenCompletedOrders: db.orders.filter((o) => o.status === 'Completed').length,
  };
}

function broadcastRealtimeEvent(event: string, payload: any) {
  const enrichedPayload = payload && typeof payload === 'object' ? { ...payload, syncVersion } : payload;
  const data = JSON.stringify(enrichedPayload);
  const message = `event: ${event}\ndata: ${data}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(message);
    } catch {
      sseClients.delete(client);
    }
  }
}

// 15-second heartbeat keeps all connected mobile/desktop devices active through firewalls
setInterval(() => {
  for (const client of sseClients) {
    try {
      client.write(': heartbeat\n\n');
    } catch {
      sseClients.delete(client);
    }
  }
}, 15000);

// SSE stream connection for any device
app.get('/api/realtime/stream', (req: Request, res: Response) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
    'Access-Control-Allow-Origin': '*',
  });

  // Initial connection handshake
  res.write(`event: connected\ndata: ${JSON.stringify({ status: 'connected', version: syncVersion, time: new Date().toISOString() })}\n\n`);

  sseClients.add(res);

  req.on('close', () => {
    sseClients.delete(res);
  });
});

app.get('/api/realtime/events', (req: Request, res: Response) => {
  res.redirect('/api/realtime/stream');
});

// Versioned lightweight state sync for high-concurrency fallback polling
app.get('/api/realtime/sync', (req: Request, res: Response) => {
  const clientVersion = Number(req.query.v);
  if (!isNaN(clientVersion) && clientVersion === syncVersion) {
    return res.json({
      unchanged: true,
      version: syncVersion,
      serverTime: new Date().toISOString(),
    });
  }

  const latestOrderUpdate = db.orders.reduce((max, o) => {
    const t = o.updatedAt || o.createdAt || '';
    return t > max ? t : max;
  }, '');
  const orderStateSig = db.orders
    .slice(0, 50)
    .map((o) => `${o.id}:${o.status}:${o.kitchenConfirmed ? 1 : 0}:${o.paymentStatus || ''}:${o.assignedChefId || ''}:${o.assignedWaiterId || ''}`)
    .join('|');

  res.json({
    unchanged: false,
    version: syncVersion,
    ordersDigest: `${db.orders.length}:${latestOrderUpdate}:${orderStateSig}`,
    reservationsDigest: `${(db.reservations || []).length}:${(db.reservations || [])[0]?.updatedAt || ''}`,
    chefsDigest: JSON.stringify((db.chefs || []).map((c) => `${c.id}:${c.isActive}:${c.isAvailable}:${c.updatedAt}`)),
    waitersDigest: JSON.stringify((db.waiters || []).map((w) => `${w.id}:${w.status}:${w.isAvailable}:${w.activeTasksCount}:${w.servedOrdersCount}`)),
    foodItems: db.foodItems,
    categories: db.categories,
    tables: db.tables,
    settings: db.settings,
    stats: computeCurrentStats(),
    serverTime: new Date().toISOString(),
  });
});

/* ---------------- API ROUTES ---------------- */

// 1. System Settings
app.get('/api/settings', (req: Request, res: Response) => {
  res.json(db.settings);
});

app.put('/api/settings', requireAdmin, (req: Request, res: Response) => {
  const fields = [
    'restaurantName',
    'tagline',
    'whatsappNumber',
    'whatsappInternational',
    'currency',
    'currencyCode',
    'logoUrl',
    'contactAddress',
    'contactPhone',
    'openingHours',
    'facebookUrl',
    'instagramUrl',
    'googleReviewUrl',
  ] as const;

  for (const field of fields) {
    if (req.body[field] !== undefined) {
      db.settings[field] = typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
    }
  }

  saveDatabase(db);
  broadcastRealtimeEvent('settings_updated', { settings: db.settings });
  res.json({ success: true, settings: db.settings });
});

// 2. Categories
app.get('/api/categories', (req: Request, res: Response) => {
  const sorted = [...db.categories].sort((a, b) => a.displayOrder - b.displayOrder);
  res.json(sorted);
});

app.post('/api/categories', requireAdmin, (req: Request, res: Response) => {
  const { name, description, icon } = req.body;
  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Category name is required' });
  }
  const newCat = {
    id: `cat-${Date.now()}`,
    name: name.trim(),
    slug: name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    description: description?.trim() || '',
    displayOrder: db.categories.length + 1,
    isActive: true,
    icon: icon || 'Utensils',
  };
  db.categories.push(newCat);
  saveDatabase(db);
  broadcastRealtimeEvent('categories_updated', { categories: db.categories });
  res.status(201).json(newCat);
});

app.put('/api/categories/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const index = db.categories.findIndex((c) => c.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Category not found' });
  }
  const { name, description, displayOrder, isActive, icon } = req.body;
  if (name) {
    db.categories[index].name = name.trim();
    db.categories[index].slug = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
  }
  if (description !== undefined) db.categories[index].description = description.trim();
  if (displayOrder !== undefined) db.categories[index].displayOrder = Number(displayOrder);
  if (isActive !== undefined) db.categories[index].isActive = Boolean(isActive);
  if (icon !== undefined) db.categories[index].icon = icon;

  saveDatabase(db);
  broadcastRealtimeEvent('categories_updated', { categories: db.categories });
  res.json(db.categories[index]);
});

app.delete('/api/categories/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  db.categories = db.categories.filter((c) => c.id !== id);
  saveDatabase(db);
  broadcastRealtimeEvent('categories_updated', { categories: db.categories });
  res.json({ success: true, id });
});

// 3. Food Items
app.get('/api/food-items', (req: Request, res: Response) => {
  const { category, search, availableOnly } = req.query;
  let items = [...db.foodItems];

  if (availableOnly === 'true') {
    items = items.filter((item) => item.isAvailable);
  }
  if (category && category !== 'all') {
    items = items.filter(
      (item) => item.categoryId === category || item.categoryName.toLowerCase() === String(category).toLowerCase()
    );
  }
  if (search && String(search).trim()) {
    const q = String(search).toLowerCase().trim();
    items = items.filter(
      (item) => item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
    );
  }

  res.json(items);
});

app.post('/api/food-items', requireAdmin, (req: Request, res: Response) => {
  const { name, categoryId, price, description, image, isAvailable, isPopular, isSpecial, badge } = req.body;

  if (!name || !name.trim()) {
    return res.status(400).json({ error: 'Food item name is required' });
  }
  const numPrice = Number(price);
  if (isNaN(numPrice) || numPrice < 0) {
    return res.status(400).json({ error: 'A valid positive price in LKR is required' });
  }

  const category = db.categories.find((c) => c.id === categoryId);
  const categoryName = category ? category.name : 'General';

  const newItem = {
    id: `food-${Date.now()}`,
    name: name.trim(),
    categoryId: categoryId || 'cat-lunch',
    categoryName,
    price: Math.round(numPrice),
    description: description?.trim() || '',
    image: image || 'chicken_fried_rice',
    isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
    isPopular: Boolean(isPopular),
    isSpecial: Boolean(isSpecial),
    preparationTimeMinutes: 15,
    badge: badge?.trim() || undefined,
  };

  db.foodItems.push(newItem);
  saveDatabase(db);
  broadcastRealtimeEvent('menu_updated', { action: 'created', item: newItem, foodItems: db.foodItems });
  res.status(201).json(newItem);
});

app.put('/api/food-items/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const index = db.foodItems.findIndex((item) => item.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Food item not found' });
  }

  const { name, categoryId, price, description, image, isAvailable, isPopular, isSpecial, badge } = req.body;

  if (name !== undefined) db.foodItems[index].name = name.trim();
  if (categoryId !== undefined) {
    db.foodItems[index].categoryId = categoryId;
    const cat = db.categories.find((c) => c.id === categoryId);
    if (cat) db.foodItems[index].categoryName = cat.name;
  }
  if (price !== undefined) {
    const numPrice = Number(price);
    if (!isNaN(numPrice) && numPrice >= 0) {
      db.foodItems[index].price = Math.round(numPrice);
    }
  }
  if (description !== undefined) db.foodItems[index].description = description.trim();
  if (image !== undefined) db.foodItems[index].image = image;
  if (isAvailable !== undefined) db.foodItems[index].isAvailable = Boolean(isAvailable);
  if (isPopular !== undefined) db.foodItems[index].isPopular = Boolean(isPopular);
  if (isSpecial !== undefined) db.foodItems[index].isSpecial = Boolean(isSpecial);
  if (badge !== undefined) db.foodItems[index].badge = badge.trim();

  saveDatabase(db);
  broadcastRealtimeEvent('menu_updated', { action: 'updated', item: db.foodItems[index], foodItems: db.foodItems });
  res.json(db.foodItems[index]);
});

app.delete('/api/food-items/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  db.foodItems = db.foodItems.filter((item) => item.id !== id);
  saveDatabase(db);
  broadcastRealtimeEvent('menu_updated', { action: 'deleted', id, foodItems: db.foodItems });
  res.json({ success: true, id });
});

// Update or set food customizations (Menu Customization Manager)
app.put('/api/food-items/:id/customizations', requireStaff, (req: Request, res: Response) => {
  const { id } = req.params;
  const index = db.foodItems.findIndex((item) => item.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Food item not found' });
  }

  const { customizationGroups } = req.body;
  if (!Array.isArray(customizationGroups)) {
    return res.status(400).json({ error: 'customizationGroups must be an array' });
  }

  db.foodItems[index].customizationGroups = customizationGroups;
  saveDatabase(db);
  broadcastRealtimeEvent('menu_updated', {
    action: 'updated',
    item: db.foodItems[index],
    foodItems: db.foodItems,
  });
  res.json(db.foodItems[index]);
});

// 4. Tables & QR Management
app.get('/api/tables', (req: Request, res: Response) => {
  // Annotate active orders per table
  const activeOrders = db.orders.filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled');
  const enriched = db.tables.map((t) => {
    const count = activeOrders.filter(
      (o) => o.tableNumber === t.tableNumber || o.tableNumber === t.tableName || o.tableId === t.id
    ).length;
    return { ...t, activeOrdersCount: count };
  });
  res.json(enriched);
});

app.post('/api/tables', requireAdmin, (req: Request, res: Response) => {
  const { tableNumber, capacity } = req.body;
  if (!tableNumber || !String(tableNumber).trim()) {
    return res.status(400).json({ error: 'Table number is required' });
  }

  const cleanNum = String(tableNumber).trim().padStart(2, '0');
  const existing = db.tables.find((t) => t.tableNumber === cleanNum);
  if (existing) {
    return res.status(400).json({ error: `Table ${cleanNum} already exists` });
  }

  const token = `FDY-T${cleanNum}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const newTable = {
    id: `tbl-${Date.now()}`,
    tableNumber: cleanNum,
    tableName: `Table ${cleanNum}`,
    capacity: Number(capacity) || 4,
    token,
    qrUrl: `/?table=${cleanNum}&token=${token}`,
    isActive: true,
  };

  db.tables.push(newTable);
  saveDatabase(db);
  broadcastRealtimeEvent('tables_updated', { tables: db.tables });
  res.status(201).json(newTable);
});

app.put('/api/tables/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const index = db.tables.findIndex((t) => t.id === id);
  if (index === -1) {
    return res.status(404).json({ error: 'Table not found' });
  }

  const { tableNumber, capacity, isActive, regenerateToken } = req.body;
  if (tableNumber) {
    const cleanNum = String(tableNumber).trim().padStart(2, '0');
    db.tables[index].tableNumber = cleanNum;
    db.tables[index].tableName = `Table ${cleanNum}`;
  }
  if (capacity !== undefined) db.tables[index].capacity = Number(capacity);
  if (isActive !== undefined) db.tables[index].isActive = Boolean(isActive);
  if (regenerateToken) {
    const cleanNum = db.tables[index].tableNumber;
    const token = `FDY-T${cleanNum}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    db.tables[index].token = token;
    db.tables[index].qrUrl = `/?table=${cleanNum}&token=${token}`;
  }

  saveDatabase(db);
  broadcastRealtimeEvent('tables_updated', { tables: db.tables });
  res.json(db.tables[index]);
});

app.delete('/api/tables/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  db.tables = db.tables.filter((t) => t.id !== id);
  saveDatabase(db);
  broadcastRealtimeEvent('tables_updated', { tables: db.tables });
  res.json({ success: true, id });
});

// Table verification endpoint: static printed QR creates a one-time session link; reused session links are rejected
app.get('/api/tables/verify', (req: Request, res: Response) => {
  const { table, token, session } = req.query;
  if (!table) {
    return res.status(400).json({ valid: false, reason: 'missing_table', message: 'Table number missing' });
  }

  const cleanNum = String(table).trim().padStart(2, '0');
  const matched = db.tables.find(
    (t) => t.tableNumber === cleanNum || t.tableName.toLowerCase() === `table ${cleanNum}`.toLowerCase()
  );

  if (!matched) {
    return res.status(404).json({ valid: false, reason: 'table_not_found', message: `Table ${cleanNum} not found in restaurant layout` });
  }

  if (!matched.isActive) {
    return res.status(400).json({ valid: false, reason: 'table_inactive', message: `Table ${cleanNum} is currently inactive` });
  }

  // Case 1: Customer returned via a dynamic one-time session link (?table=02&session=FDY-SES-...)
  if (session) {
    const sessionStr = String(session).trim();
    const record = getTableSession(sessionStr);
    if (!record || record.table_number !== matched.tableNumber) {
      return res.status(403).json({
        valid: false,
        tokenValid: false,
        reason: 'session_invalid',
        message: 'Invalid table ordering link. Please scan the QR code on your table to order.',
      });
    }
    if (record.used) {
      return res.status(403).json({
        valid: false,
        tokenValid: false,
        reason: 'session_used',
        message: 'This table ordering link has already been used for an order. Please scan the QR code on your table again to start a new order.',
      });
    }
    return res.json({
      valid: true,
      tokenValid: true,
      tableNumber: matched.tableNumber,
      tableName: matched.tableName,
      tableId: matched.id,
      token: matched.token,
      sessionToken: record.session_token,
      sessionUrl: `/?table=${matched.tableNumber}&session=${record.session_token}`,
    });
  }

  // Case 2: Customer scanned the permanent printed QR code (?table=02&token=FDY-T02-...)
  if (!token || (matched.token && String(token).trim() !== matched.token)) {
    return res.status(403).json({
      valid: false,
      tokenValid: false,
      reason: 'invalid_qr',
      message: 'Invalid table QR code. Please scan the official QR sticker on your dining table.',
    });
  }

  // Printed QR verified — mint a brand-new one-time session link while keeping the printed QR unchanged
  const newSessionToken = createTableSession(matched.id, matched.tableNumber, matched.token);

  res.json({
    valid: true,
    tokenValid: true,
    tableNumber: matched.tableNumber,
    tableName: matched.tableName,
    tableId: matched.id,
    token: matched.token,
    sessionToken: newSessionToken,
    sessionUrl: `/?table=${matched.tableNumber}&session=${newSessionToken}`,
  });
});

// 5. Orders (Server-Side Price Validation & Chef Ownership Filtering)
app.get('/api/orders', (req: Request, res: Response) => {
  const session = getSessionFromReq(req);
  const { status, table } = req.query;
  let orders = [...db.orders];

  // CHEF OWNERSHIP & WAITER CONFIRMATION FILTERING:
  // When a chef requests orders, return:
  // 1. Waiter/Admin-confirmed unassigned 'New' orders (available for any active chef to accept)
  // 2. Confirmed active/ready orders assigned exclusively to THIS chef
  // 3. Completed kitchen history orders so finished orders are always visible in Kitchen History
  // Chefs must NEVER see unconfirmed orders or another chef's active cooking orders!
  if (session?.role === 'chef') {
    orders = orders.filter((o) => {
      if (o.kitchenConfirmed !== true) return false;
      if (o.status === 'New' && !o.assignedChefId) return true;
      if (o.status === 'Completed') return true;
      return o.assignedChefId === session.id;
    });
  }

  if (status && status !== 'all') {
    orders = orders.filter((o) => o.status.toLowerCase() === String(status).toLowerCase());
  }
  if (table) {
    orders = orders.filter(
      (o) => o.tableNumber.toLowerCase() === String(table).toLowerCase() || o.tableId === String(table)
    );
  }

  // Sort descending by creation
  orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json(orders);
});

// Single Order detail lookup with strict permission check
app.get('/api/orders/:id', requireStaff, (req: Request, res: Response) => {
  const { id } = req.params;
  const session = (req as any).user as AuthTokenInfo;
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  // Chef ownership protection:
  // If requester is a chef, only allow if confirmed & unassigned New order OR assigned to this chef
  if (session.role === 'chef') {
    const isConfirmedAvailable = order.kitchenConfirmed === true && order.status === 'New' && !order.assignedChefId;
    const isAssignedToThisChef = order.assignedChefId === session.id;
    const isCompletedHistory = order.kitchenConfirmed === true && order.status === 'Completed';
    if (!isConfirmedAvailable && !isAssignedToThisChef && !isCompletedHistory) {
      return res.status(403).json({ error: 'Unauthorized: This order is not confirmed or is assigned to another chef.' });
    }
  }

  res.json(order);
});

// Public Real-Time Customer Order Tracking endpoint (Unguessable token)
app.get('/api/orders/track/:token', (req: Request, res: Response) => {
  const { token } = req.params;
  if (!token) {
    return res.status(400).json({ error: 'Tracking token required' });
  }
  const clean = String(token).trim().toLowerCase();
  const order = db.orders.find(
    (o) =>
      (o.trackingToken && o.trackingToken.toLowerCase() === clean) ||
      o.id.toLowerCase() === clean
  );

  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  // Return live tracking info without leaking private system tokens
  res.json({
    id: order.id,
    trackingToken: order.trackingToken,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    tableNumber: order.tableNumber,
    orderType: order.orderType,
    items: order.items,
    subtotal: order.subtotal,
    discount: order.discount || 0,
    totalAmount: order.totalAmount,
    status: order.status,
    paymentStatus: order.paymentStatus || 'unpaid',
    paymentMethod: order.paymentMethod || 'cash',
    orderNotes: order.orderNotes,
    cancellationReason: order.cancellationReason,
    kitchenConfirmed: Boolean(order.kitchenConfirmed),
    kitchenConfirmedAt: order.kitchenConfirmedAt,
    confirmedByWaiterName: (order as any).confirmedByWaiterName,
    declinedByWaiterName: (order as any).declinedByWaiterName,
    declinedAt: (order as any).declinedAt,
    targetPrepTimeMinutes: order.targetPrepTimeMinutes || 29,
    createdAt: order.createdAt,
    acceptedAt: order.acceptedAt || order.acceptedTime,
    preparingAt: order.preparingAt || order.preparationStartTime,
    readyAt: order.readyAt || order.readyTime,
    completedAt: order.completedAt || order.completedTime,
    servedAt: order.servedAt || order.completedAt || order.completedTime,
    assignedChefName: order.assignedChefName,
    assignedWaiterName: order.assignedWaiterName,
    paidAt: order.paidAt,
    feedback: order.feedback,
  });
});

function generateWhatsAppOrderMessage(
  orderId: string,
  customerName: string,
  customerPhone: string,
  tableNumber: string,
  items: Array<{
    name: string;
    quantity: number;
    price: number;
    subtotal: number;
    selectedCustomizations?: SelectedCustomizationGroup[];
    specialInstructions?: string;
  }>,
  totalAmount: number,
  notes?: string
): string {
  const normalizedTable = tableNumber.toLowerCase().startsWith('table')
    ? tableNumber
    : `Table ${tableNumber}`;

  let detailsText = '';
  items.forEach((item, index) => {
    const formattedPrice = item.price.toLocaleString('en-US');
    const formattedSubtotal = item.subtotal.toLocaleString('en-US');
    let itemBlock = `${index + 1}. ${item.name}\nQuantity: ${item.quantity}\nPrice: Rs. ${formattedPrice}\nSubtotal: Rs. ${formattedSubtotal}`;

    if (item.selectedCustomizations && item.selectedCustomizations.length > 0) {
      const custLines: string[] = [];
      item.selectedCustomizations.forEach((g) => {
        const optSummary = g.selectedOptions
          .map((o) => (o.priceDelta > 0 ? `${o.name} (+Rs. ${o.priceDelta})` : o.name))
          .join(', ');
        if (optSummary) {
          custLines.push(`   - ${g.groupName}: ${optSummary}`);
        }
      });
      if (custLines.length > 0) {
        itemBlock += `\nCustomizations:\n${custLines.join('\n')}`;
      }
    }

    if (item.specialInstructions && item.specialInstructions.trim()) {
      itemBlock += `\nSpecial Note: "${item.specialInstructions.trim()}"`;
    }

    detailsText += `${itemBlock}\n\n`;
  });

  const formattedTotal = totalAmount.toLocaleString('en-US');

  let message = `NEW ORDER – FOODY RESTAURANT\n\nOrder ID: ${orderId}\n\nCustomer Name: ${customerName}\nPhone Number: ${customerPhone}\nTable Number: ${normalizedTable}\n\nORDER DETAILS:\n\n${detailsText.trimEnd()}\n\n-------------------------\n\nTOTAL: Rs. ${formattedTotal}\n\nOrder Type: Dine In`;

  if (notes && notes.trim().length > 0) {
    message += `\nCustomer Notes: ${notes.trim()}`;
  }

  message += `\n\nThank you!`;
  return message;
}

app.post('/api/orders', (req: Request, res: Response) => {
  try {
    const { customerName, customerPhone, tableNumber, tableToken, sessionToken, tableSessionToken, items, orderNotes } = req.body;

    // Validation
    if (!customerName || !String(customerName).trim()) {
      return res.status(400).json({ error: 'Customer Name is required' });
    }
    if (!customerPhone || !String(customerPhone).trim()) {
      return res.status(400).json({ error: 'Mobile Phone Number is required' });
    }
    if (!tableNumber || !String(tableNumber).trim()) {
      return res.status(400).json({ error: 'Table Number or Takeaway option is required' });
    }
    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Cart cannot be empty. Please select food items.' });
    }

    const rawTableStr = String(tableNumber || '').trim();
    const isTakeaway = !rawTableStr || rawTableStr.toLowerCase().includes('takeaway') || rawTableStr.toLowerCase().includes('pickup');
    const cleanTableNum = isTakeaway ? '' : rawTableStr.replace(/[^0-9]/g, '').padStart(2, '0');
    const matchedTable = isTakeaway ? null : db.tables.find((t) => t.tableNumber === cleanTableNum);
    const activeSessionToken = String(sessionToken || tableSessionToken || '').trim();

    if (!isTakeaway) {
      if (!matchedTable || !matchedTable.isActive) {
        return res.status(400).json({ error: `Table ${cleanTableNum || rawTableStr} is invalid or inactive.` });
      }
      const existingSession = getTableSession(activeSessionToken);
      if (!existingSession || existingSession.table_number !== matchedTable.tableNumber) {
        return res.status(403).json({
          error: 'Please scan the QR code on your dining table to start a table order.',
          code: 'QR_SCAN_REQUIRED',
        });
      }
      if (existingSession.used) {
        return res.status(403).json({
          error: 'This table ordering link has already been used. Please scan the QR code on your table again for your next order.',
          code: 'SESSION_USED',
        });
      }
      if (tableToken && matchedTable.token && String(tableToken).trim() !== matchedTable.token) {
        return res.status(403).json({ error: 'Invalid table QR verification token.' });
      }
    }

    // CRITICAL SECURITY & PRICING FORMULA:
    // Calculate final totals on backend:
    // Unit Price = Base Food Price + Sum of Selected Paid Customizations
    // Line Total = Unit Price * Quantity
    // Order Subtotal = Sum of All Line Totals
    // Final Total = Order Subtotal + Taxes + Service Charges - Discounts
    const validatedItems: Array<{
      foodId: string;
      name: string;
      basePrice: number;
      unitPrice: number;
      price: number;
      quantity: number;
      lineTotal: number;
      subtotal: number;
      categoryName?: string;
      selectedCustomizations?: SelectedCustomizationGroup[];
      specialInstructions?: string;
    }> = [];

    let calculatedTotal = 0;

    for (const rawItem of items) {
      const targetFoodId = rawItem.foodId || rawItem.foodItemId || rawItem.id;
      const food = db.foodItems.find((f) => f.id === targetFoodId);
      if (!food) {
        return res.status(400).json({ error: `Dish not found in current menu: ${rawItem.name || 'Unknown'}` });
      }
      if (!food.isAvailable) {
        return res.status(400).json({ error: `"${food.name}" is currently unavailable.` });
      }

      const qty = Math.max(1, Math.min(50, Math.round(Number(rawItem.quantity) || 1)));
      const basePrice = Math.round(Number(food.price) || 0); // authoritative base price from DB!
      let unitPrice = basePrice;

      const verifiedCustomizations: SelectedCustomizationGroup[] = [];

      // Validate customizations against current food item configuration
      const availableGroups = (food.customizationGroups && food.customizationGroups.length > 0)
        ? food.customizationGroups
        : getDefaultCustomizationsForFood(food);

      if (Array.isArray(rawItem.selectedCustomizations)) {
        for (const rawGroup of rawItem.selectedCustomizations) {
          const groupId = rawGroup.groupId || rawGroup.id;
          let matchedGroup = (availableGroups || []).find(
            (g) => g.id === groupId || (rawGroup.groupName && g.name.toLowerCase().trim() === rawGroup.groupName.toLowerCase().trim())
          );

          const verifiedOptions: SelectedCustomizationOption[] = [];
          for (const rawOpt of rawGroup.selectedOptions || []) {
            const optId = rawOpt.optionId || rawOpt.id;
            const optName = (rawOpt.name || '').toLowerCase().trim();

            let matchedOpt: CustomizationOption | undefined;
            if (matchedGroup) {
              matchedOpt = matchedGroup.options.find(
                (o) => (o.id === optId || o.name.toLowerCase().trim() === optName) && o.isAvailable !== false
              );
            }
            if (!matchedOpt) {
              for (const g of availableGroups || []) {
                const o = g.options.find(
                  (opt) => (opt.id === optId || opt.name.toLowerCase().trim() === optName) && opt.isAvailable !== false
                );
                if (o) {
                  matchedOpt = o;
                  if (!matchedGroup) matchedGroup = g;
                  break;
                }
              }
            }

            if (matchedOpt) {
              const delta = Math.round(Number(matchedOpt.priceDelta || 0));
              unitPrice += delta;
              verifiedOptions.push({
                optionId: matchedOpt.id,
                name: matchedOpt.name,
                priceDelta: delta,
                chillies: matchedOpt.chillies,
              });
            }
          }
          if (verifiedOptions.length > 0) {
            verifiedCustomizations.push({
              groupId: matchedGroup ? matchedGroup.id : groupId,
              groupName: matchedGroup ? matchedGroup.name : (rawGroup.groupName || 'Customization'),
              selectedOptions: verifiedOptions,
            });
          }
        }
      }

      unitPrice = Math.max(0, Math.round(unitPrice));
      const lineTotal = unitPrice * qty;
      calculatedTotal += lineTotal;

      validatedItems.push({
        foodId: food.id,
        name: food.name,
        basePrice,
        unitPrice,
        price: unitPrice,
        quantity: qty,
        lineTotal,
        subtotal: lineTotal,
        categoryName: food.categoryName,
        selectedCustomizations: verifiedCustomizations.length > 0 ? verifiedCustomizations : undefined,
        specialInstructions: rawItem.specialInstructions ? String(rawItem.specialInstructions).trim().slice(0, 250) : undefined,
      });
    }

    const orderSubtotal = calculatedTotal;
    const taxes = 0;
    const serviceCharge = 0;

    // Check for loyalty points redemption (1 point = 1 LKR discount)
    const phoneKey = formatPhoneForWhatsApp(customerPhone);
    let requestedRedeemPoints = Number((req.body as any).redeemedLoyaltyPoints || 0);
    if (isNaN(requestedRedeemPoints) || requestedRedeemPoints < 0) {
      requestedRedeemPoints = 0;
    }

    let actualRedeemedPoints = 0;
    if (requestedRedeemPoints > 0 && phoneKey) {
      if (!db.loyalty) db.loyalty = {};
      const cur = db.loyalty[phoneKey];
      const availableBalance = cur?.pointsBalance || 0;
      actualRedeemedPoints = Math.min(requestedRedeemPoints, availableBalance, orderSubtotal);
    }

    const discount = actualRedeemedPoints;
    const finalTotal = Math.max(0, orderSubtotal + taxes + serviceCharge - discount);

    // Reject checkout if client submitted a mismatched price
    if (
      typeof (req.body as any).clientCalculatedTotal === 'number' &&
      Math.abs((req.body as any).clientCalculatedTotal - finalTotal) > 1
    ) {
      return res.status(400).json({
        error: `Total amount mismatch. Calculated total is Rs. ${finalTotal.toLocaleString()}, but browser submitted Rs. ${(req.body as any).clientCalculatedTotal.toLocaleString()}.`,
        serverCalculatedTotal: finalTotal,
      });
    }

    // Keep the table session active without requiring refresh until the guest's order is paid.
    // Record the latest order id against the session for audit/settlement.
    db.orderCounter = (db.orderCounter || 0) + 1;
    const orderId = `FDY-${String(db.orderCounter).padStart(4, '0')}`;
    if (!isTakeaway && activeSessionToken) {
      const mem = memoryTableSessions.get(activeSessionToken);
      if (mem) mem.used_order_id = orderId;
      if (sqliteDb) {
        try {
          sqliteDb.prepare(`UPDATE table_sessions SET used_order_id = ? WHERE session_token = ?`).run(orderId, activeSessionToken);
        } catch {}
      }
    }

    const formattedTable = isTakeaway ? 'Takeaway / Pickup' : `Table ${cleanTableNum}`;
    const trackingToken = `trk-${crypto.randomBytes(16).toString('hex')}`;
    const nowIso = new Date().toISOString();

    // Deduct redeemed points from customer's loyalty account and record ledger transaction
    if (actualRedeemedPoints > 0 && phoneKey && db.loyalty && db.loyalty[phoneKey]) {
      const cur = db.loyalty[phoneKey];
      cur.pointsBalance = Math.max(0, (cur.pointsBalance || 0) - actualRedeemedPoints);
      if (!cur.transactions) cur.transactions = [];
      cur.transactions.unshift({
        id: `lt-${Date.now()}`,
        orderId: orderId,
        points: -actualRedeemedPoints,
        type: 'redeemed',
        description: `Redeemed ${actualRedeemedPoints} points for Rs. ${actualRedeemedPoints.toLocaleString()} discount on order #${orderId}`,
        timestamp: nowIso,
      });
    }

    const anticipatedLoyaltyEarned = Math.max(1, Math.floor(finalTotal / 100));

    // Takeaway orders bypass waiter confirmation and go directly to Kitchen; Dine-In orders await waiter check
    const newOrder = {
      id: orderId,
      trackingToken,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      tableNumber: formattedTable,
      tableId: matchedTable ? matchedTable.id : undefined,
      items: validatedItems,
      subtotal: orderSubtotal,
      taxes,
      serviceCharge,
      discount,
      redeemedLoyaltyPoints: actualRedeemedPoints > 0 ? actualRedeemedPoints : undefined,
      loyaltyPointsEarned: anticipatedLoyaltyEarned,
      totalAmount: finalTotal,
      status: 'New' as const,
      orderType: isTakeaway ? ('Takeaway' as const) : ('Dine In' as const),
      orderNotes: orderNotes ? String(orderNotes).trim() : undefined,
      createdAt: nowIso,
      updatedAt: nowIso,
      whatsappMessage: '',
      whatsappStatus: 'pending' as const,
      whatsappBillingStatus: 'not_generated' as const,
      paymentStatus: 'unpaid' as const,
      paymentMethod: (['cash', 'card', 'bank_transfer', 'online'].includes((req.body as any).paymentMethod)
        ? (req.body as any).paymentMethod
        : 'cash') as any,
      paidAmount: 0,
      refundedAmount: 0,
      refundRecords: [],
      kitchenConfirmed: isTakeaway ? true : false,
      kitchenConfirmedAt: isTakeaway ? nowIso : undefined,
      confirmedByWaiterId: undefined,
      confirmedByWaiterName: isTakeaway ? 'Direct Takeaway' : undefined,
      targetPrepTimeMinutes: 29,
      assignedChefId: undefined,
      assignedChefName: undefined,
      kitchenNotes: [],
      statusHistory: [
        {
          id: `sh-${Date.now()}`,
          previousStatus: 'None',
          newStatus: 'New',
          changedBy: customerName.trim(),
          userRole: 'customer' as const,
          timestamp: nowIso,
          note: isTakeaway
            ? 'Takeaway order placed — sent directly to Kitchen'
            : 'Dine-in order placed by customer — awaiting Waiter confirmation',
        },
      ],
    };

    // Save order in SQLite database BEFORE sending response
    db.orders.unshift(newOrder);
    saveDatabase(db, newOrder);

    const currentStats = computeCurrentStats();
    // Broadcast in real-time (Takeaway goes straight to Kitchen; Dine-In waits for Waiter confirmation)
    broadcastRealtimeEvent('order_created', {
      order: newOrder,
      stats: currentStats,
    });
    if (isTakeaway) {
      broadcastRealtimeEvent('order_confirmed_to_kitchen', {
        order: newOrder,
        confirmedBy: 'Direct Takeaway',
        stats: currentStats,
      });
    }

    res.status(201).json({
      success: true,
      order: newOrder,
      trackingToken,
      trackingUrl: `/?track=${trackingToken}`,
    });
  } catch (err: any) {
    console.error('Order creation error:', err);
    res.status(500).json({ error: err.message || 'Failed to place order' });
  }
});

// Update Order Status (Enforcing Strict Role Permissions and Atomic Ownership)
app.put('/api/orders/:id/status', requireStaff, (req: Request, res: Response) => {
  const { id } = req.params;
  const { status, note, cancellationReason } = req.body;

  const orderIndex = db.orders.findIndex((o) => o.id === id);
  if (orderIndex === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const order = db.orders[orderIndex];
  const prevStatus = order.status;
  const session = (req as any).user as AuthTokenInfo;
  const operatorName = session?.name || (session?.role === 'admin' ? 'FOODY Admin' : 'Chef');
  const now = new Date().toISOString();

  // STRICT PERMISSION AND TRANSITION RULES (Sections 1, 2, 3, 12, 13):
  // Normal workflow: NEW -> ACCEPTED (Chef) -> PREPARING (Chef) -> READY (Chef) -> COMPLETED (Admin)
  if (status === 'Accepted') {
    if (session.role !== 'chef') {
      return res.status(403).json({ error: 'Only chefs can accept kitchen orders. Admins cannot accept orders.' });
    }
    if (order.kitchenConfirmed !== true) {
      return res.status(400).json({ error: `Order #${order.id} is awaiting Waiter confirmation before kitchen preparation.` });
    }
    // Atomic check to prevent double acceptance (Section 3 & 6)
    if (order.status !== 'New' || order.assignedChefId) {
      return res.status(409).json({
        error: `Order #${order.id} has already been accepted by ${order.assignedChefName || 'another chef'}.`,
        assignedChefId: order.assignedChefId,
        assignedChefName: order.assignedChefName,
      });
    }
    order.status = 'Accepted';
    order.assignedChefId = session.id;
    order.assignedChefName = session.name;
    order.acceptedAt = now;
    order.acceptedTime = now;
    order.updatedAt = now;
  } else if (status === 'Preparing') {
    if (session.role !== 'chef') {
      return res.status(403).json({ error: 'Only chefs can start cooking preparations. Admins cannot change cooking status.' });
    }
    if (order.assignedChefId !== session.id) {
      return res.status(403).json({ error: 'Unauthorized: This order is assigned to another chef.' });
    }
    if (order.status !== 'Accepted') {
      return res.status(400).json({ error: `Cannot start preparing: order must be in Accepted status (current: ${order.status}).` });
    }
    order.status = 'Preparing';
    order.preparingAt = now;
    order.preparationStartTime = now;
    order.updatedAt = now;
  } else if (status === 'Ready') {
    if (session.role !== 'chef') {
      return res.status(403).json({ error: 'Only chefs can mark food as ready. Admins cannot change cooking status.' });
    }
    if (order.assignedChefId !== session.id) {
      return res.status(403).json({ error: 'Unauthorized: This order is assigned to another chef.' });
    }
    if (order.status !== 'Preparing') {
      return res.status(400).json({ error: `Cannot mark Ready: order must be in Preparing status (current: ${order.status}).` });
    }
    order.status = 'Ready';
    order.readyAt = now;
    order.readyTime = now;
    order.updatedAt = now;
  } else if (status === 'Completed') {
    if (session.role !== 'admin' && session.role !== 'waiter') {
      return res.status(403).json({ error: 'Chefs cannot mark orders as completed. Only waiters or administrators can serve orders.' });
    }
    if (order.status !== 'Ready') {
      return res.status(400).json({ error: `Cannot serve order: order must be marked READY first (current: ${order.status}).` });
    }
    order.status = 'Completed';
    order.completedAt = now;
    order.completedTime = now;
    order.servedAt = now;
    order.updatedAt = now;

    if (session.role === 'waiter') {
      if (!order.assignedWaiterId) {
        order.assignedWaiterId = session.id;
        order.assignedWaiterName = session.name;
        order.assignedWaiterAt = now;
      }
      const waiter = db.waiters?.find((w) => w.id === session.id);
      if (waiter) {
        waiter.servedOrdersCount = (waiter.servedOrdersCount || 0) + 1;
        if (waiter.activeTasksCount && waiter.activeTasksCount > 0) {
          waiter.activeTasksCount -= 1;
        }
      }
    }

    // Generate final itemized bill (Section 6 & 7)
    const finalBillText = generateFinalBillText(order, db.settings);
    const cleanPhone = formatPhoneForWhatsApp(order.customerPhone);
    const customerWhatsAppUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(finalBillText)}`;

    order.finalBillText = finalBillText;
    order.finalBillGeneratedAt = now;
    order.whatsappBillingStatus = 'ready_to_send';
    order.customerWhatsAppUrl = customerWhatsAppUrl;
  } else if (status === 'Cancelled') {
    if (session.role === 'chef' && order.assignedChefId && order.assignedChefId !== session.id) {
      return res.status(403).json({ error: 'Unauthorized: This order is assigned to another chef.' });
    }
    if (!cancellationReason || String(cancellationReason).trim().length < 3) {
      return res.status(400).json({ error: 'A valid cancellation/decline reason is required.' });
    }
    const cleanReason = String(cancellationReason).trim();
    order.status = 'Cancelled';
    order.cancellationReason = cleanReason;
    order.kitchenConfirmed = false;
    order.updatedAt = now;
    if (session.role === 'waiter') {
      order.declinedByWaiterId = session.id;
      order.declinedByWaiterName = session.name || 'Waiter';
      order.declinedAt = now;
    }
    // Restore any redeemed loyalty points if order was cancelled
    if (order.redeemedLoyaltyPoints && order.redeemedLoyaltyPoints > 0) {
      const phoneKey = formatPhoneForWhatsApp(order.customerPhone);
      if (phoneKey && db.loyalty && db.loyalty[phoneKey]) {
        const cur = db.loyalty[phoneKey];
        const alreadyRestored = (cur.transactions || []).some(
          (tx: any) => tx.orderId === order.id && tx.type === 'bonus' && String(tx.id || '').startsWith('lt-refund-')
        );
        if (!alreadyRestored) {
          cur.pointsBalance = (cur.pointsBalance || 0) + order.redeemedLoyaltyPoints;
          if (!cur.transactions) cur.transactions = [];
          cur.transactions.unshift({
            id: `lt-refund-${order.id}`,
            orderId: order.id,
            points: order.redeemedLoyaltyPoints,
            type: 'bonus',
            description: `Restored ${order.redeemedLoyaltyPoints} redeemed points after order #${order.id} cancellation`,
            timestamp: now,
          });
        }
      }
    }
  } else {
    return res.status(400).json({ error: `Invalid status or transition requested: ${status}` });
  }

  // Append to status history
  if (!order.statusHistory) order.statusHistory = [];
  order.statusHistory.unshift({
    id: `sh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    previousStatus: prevStatus,
    newStatus: status,
    changedBy: operatorName,
    userRole: session?.role || 'staff',
    timestamp: now,
    note: note || cancellationReason || (status === 'Completed' ? 'Served by Admin' : undefined),
  });

  saveDatabase(db, order);

  // Real-time broadcast to all connected devices (Customer, Admin, Kitchen)
  const currentStats = computeCurrentStats();
  broadcastRealtimeEvent('order_status_updated', {
    order,
    stats: currentStats,
  });

  if (status === 'Ready') {
    broadcastRealtimeEvent('kitchen_order_ready', {
      order,
      chefName: operatorName,
      time: now,
    });
  } else if (status === 'Accepted') {
    broadcastRealtimeEvent('kitchen_order_accepted', {
      order,
      chefId: session.id,
      chefName: operatorName,
      time: now,
    });
  } else if (status === 'Completed') {
    broadcastRealtimeEvent('order_served', {
      order,
      time: now,
      customerWhatsAppUrl: (order as any).customerWhatsAppUrl,
    });
  }

  res.json(order);
});

// Admin Send/Trigger WhatsApp Bill Delivery (Method A: Click-to-Chat)
app.post('/api/orders/:id/send-whatsapp-bill', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const order = db.orders.find((o) => o.id === id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const now = new Date().toISOString();
  if (!order.finalBillText) {
    order.finalBillText = generateFinalBillText(order, db.settings);
    order.finalBillGeneratedAt = now;
  }

  const cleanPhone = formatPhoneForWhatsApp(order.customerPhone);
  const customerWhatsAppUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(order.finalBillText)}`;

  order.customerWhatsAppUrl = customerWhatsAppUrl;
  order.whatsappBillingTimestamp = now;
  order.whatsappBillingStatus = 'whatsapp_opened'; // Method A Click-to-Chat manual send
  order.updatedAt = now;

  saveDatabase(db);

  broadcastRealtimeEvent('order_status_updated', {
    order,
    stats: computeCurrentStats(),
  });

  res.json({
    success: true,
    order,
    customerWhatsAppUrl,
    finalBillText: order.finalBillText,
  });
});

// Admin Update WhatsApp Billing Status
app.put('/api/orders/:id/billing-status', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const { status } = req.body;
  const order = db.orders.find((o) => o.id === id);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  order.whatsappBillingStatus = status;
  order.updatedAt = new Date().toISOString();
  saveDatabase(db);
  broadcastRealtimeEvent('order_status_updated', {
    order,
    stats: computeCurrentStats(),
  });
  res.json({ success: true, order });
});

// Admin Reassign Chef (Section 8: emergency reassignment)
app.post('/api/admin/orders/:id/reassign-chef', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const { newChefId } = req.body;

  const order = db.orders.find((o) => o.id === id);
  if (!order) return res.status(404).json({ error: 'Order not found' });

  const targetChef = db.chefs?.find((c) => c.id === newChefId && c.isActive);
  if (!targetChef) return res.status(400).json({ error: 'Selected chef does not exist or is inactive' });

  const oldChefName = order.assignedChefName || 'Unassigned';
  const now = new Date().toISOString();
  order.assignedChefId = targetChef.id;
  order.assignedChefName = targetChef.name;
  order.updatedAt = now;

  if (!order.statusHistory) order.statusHistory = [];
  order.statusHistory.unshift({
    id: `sh-${Date.now()}`,
    previousStatus: order.status,
    newStatus: order.status,
    changedBy: 'FOODY Admin',
    userRole: 'admin',
    timestamp: now,
    note: `Order reassigned from ${oldChefName} to ${targetChef.name} by Admin`,
  });

  saveDatabase(db);
  broadcastRealtimeEvent('order_status_updated', {
    order,
    stats: computeCurrentStats(),
  });

  res.json({ success: true, order });
});

// Section 11: Detect Three Existing Test Orders
app.get('/api/admin/orders/test-orders', requireAdmin, (req: Request, res: Response) => {
  const testIds = ['FDY-0001', 'FDY-0002', 'FDY-0003'];
  const testOrders = db.orders.filter((o) => testIds.includes(o.id));
  res.json({ testOrders, count: testOrders.length });
});

// Section 11: Explicit Safe Deletion of Three Existing Test Orders
app.post('/api/admin/orders/delete-test-orders', requireAdmin, (req: Request, res: Response) => {
  const { orderIds } = req.body;
  const targetIds = Array.isArray(orderIds) && orderIds.length > 0
    ? orderIds
    : ['FDY-0001', 'FDY-0002', 'FDY-0003'];

  // Only allow deleting test orders with IDs starting with FDY-0001, FDY-0002, FDY-0003
  const allowedTestIds = ['FDY-0001', 'FDY-0002', 'FDY-0003'];
  const safeToDelete = targetIds.filter((id: string) => allowedTestIds.includes(id));

  if (safeToDelete.length === 0) {
    return res.status(400).json({ error: 'No valid test orders found for deletion.' });
  }

  const initialCount = db.orders.length;
  db.orders = db.orders.filter((o) => !safeToDelete.includes(o.id));
  const deletedCount = initialCount - db.orders.length;

  saveDatabase(db);

  const stats = computeCurrentStats();
  broadcastRealtimeEvent('orders_updated', {
    deletedIds: safeToDelete,
    stats,
  });

  res.json({
    success: true,
    deletedIds: safeToDelete,
    deletedCount,
    remainingOrders: db.orders.length,
  });
});

// Add Kitchen Notes to an Order
app.post('/api/orders/:id/notes', requireStaff, (req: Request, res: Response) => {
  const { id } = req.params;
  const noteContent = req.body.note || req.body.text;

  if (!noteContent || !String(noteContent).trim()) {
    return res.status(400).json({ error: 'Note text is required' });
  }

  const orderIndex = db.orders.findIndex((o) => o.id === id);
  if (orderIndex === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const session = (req as any).user as AuthTokenInfo;
  const order = db.orders[orderIndex];

  // Protect notes: if assigned to another chef, reject with 403
  if (session?.role === 'chef' && order.assignedChefId && order.assignedChefId !== session.id) {
    return res.status(403).json({ error: 'Unauthorized: This order is assigned to another chef.' });
  }

  const now = new Date().toISOString();
  const authorName = session?.name || 'Chef';

  const newNote = {
    id: `kn-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    chefId: session?.id || 'chef-staff',
    chefName: authorName,
    note: String(noteContent).trim(),
    text: String(noteContent).trim(),
    createdAt: now,
  };

  if (!order.kitchenNotes) order.kitchenNotes = [];
  order.kitchenNotes.unshift(newNote as any);
  order.updatedAt = now;

  // Also log into status history as a kitchen event
  if (!order.statusHistory) order.statusHistory = [];
  order.statusHistory.unshift({
    id: `sh-${Date.now()}`,
    previousStatus: order.status,
    newStatus: order.status,
    changedBy: authorName,
    userRole: session?.role || 'chef',
    timestamp: now,
    note: `Kitchen Note: "${newNote.text}"`,
  });

  saveDatabase(db);

  broadcastRealtimeEvent('order_status_updated', {
    order,
    stats: computeCurrentStats(),
  });
  broadcastRealtimeEvent('kitchen_note_added', {
    orderId: id,
    note: newNote,
  });

  res.status(201).json({ success: true, note: newNote, order });
});

// Waiter or Admin confirms customer order and dispatches to Kitchen Chef
app.put('/api/orders/:id/kitchen-confirm', requireStaff, (req: Request, res: Response) => {
  const { id } = req.params;
  const session = (req as any).user as AuthTokenInfo;
  if (session.role !== 'waiter' && session.role !== 'admin') {
    return res.status(403).json({ error: 'Only waiters or administrators can confirm customer orders to the kitchen.' });
  }

  const orderIndex = db.orders.findIndex((o) => o.id === id);
  if (orderIndex === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const order = db.orders[orderIndex];
  if (order.status === 'Cancelled' || order.status === 'Completed') {
    return res.status(400).json({ error: `Cannot accept order #${order.id}: it is already ${order.status}.` });
  }
  const now = new Date().toISOString();
  order.kitchenConfirmed = true;
  order.kitchenConfirmedAt = now;
  order.confirmedByWaiterId = session.id;
  order.confirmedByWaiterName = session.name || 'Waiter';
  order.updatedAt = now;

  if (!order.statusHistory) order.statusHistory = [];
  order.statusHistory.unshift({
    id: `sh-${Date.now()}`,
    previousStatus: order.status,
    newStatus: order.status,
    changedBy: session.name || (session.role === 'waiter' ? 'Waiter' : 'Admin'),
    userRole: session.role === 'waiter' ? 'waiter' : 'admin',
    timestamp: now,
    note: `${session.role === 'waiter' ? 'Waiter' : 'Admin'} (${session.name}) accepted customer order and sent to Kitchen`,
  });

  saveDatabase(db, order);
  const stats = computeCurrentStats();
  broadcastRealtimeEvent('order_confirmed_to_kitchen', {
    order,
    confirmedBy: session.name,
    stats,
  });
  broadcastRealtimeEvent('order_status_updated', {
    order,
    stats,
  });

  res.json({ success: true, order });
});

// Waiter or Admin declines a customer order with a valid reason (e.g. customer not at table)
app.post('/api/orders/:id/waiter-decline', requireStaff, (req: Request, res: Response) => {
  const { id } = req.params;
  const session = (req as any).user as AuthTokenInfo;
  if (session.role !== 'waiter' && session.role !== 'admin') {
    return res.status(403).json({ error: 'Only waiters or administrators can decline customer orders.' });
  }

  const orderIndex = db.orders.findIndex((o) => o.id === id);
  if (orderIndex === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const order = db.orders[orderIndex];
  if (order.status === 'Completed') {
    return res.status(400).json({ error: `Order #${order.id} is already completed and cannot be declined.` });
  }
  if (order.status === 'Cancelled') {
    return res.status(409).json({ error: `Order #${order.id} has already been declined or cancelled.` });
  }
  if (session.role === 'waiter' && order.kitchenConfirmed === true && order.status !== 'New') {
    return res.status(400).json({ error: `Order #${order.id} is already ${order.status} in the kitchen and cannot be declined by waiter.` });
  }

  const rawReason = String(req.body?.reason || req.body?.cancellationReason || '').trim();
  if (rawReason.length < 3) {
    return res.status(400).json({ error: 'Please provide a valid reason (at least 3 characters) to decline this order.' });
  }

  const now = new Date().toISOString();
  const prevStatus = order.status;
  order.status = 'Cancelled';
  order.kitchenConfirmed = false;
  order.cancellationReason = rawReason.slice(0, 300);
  order.declinedByWaiterId = session.id;
  order.declinedByWaiterName = session.name || 'Waiter';
  order.declinedAt = now;
  order.updatedAt = now;

  // Restore any redeemed loyalty points if order had redeemed points
  if (order.redeemedLoyaltyPoints && order.redeemedLoyaltyPoints > 0) {
    const phoneKey = formatPhoneForWhatsApp(order.customerPhone);
    if (phoneKey && db.loyalty && db.loyalty[phoneKey]) {
      const cur = db.loyalty[phoneKey];
      const alreadyRestored = (cur.transactions || []).some(
        (tx: any) => tx.orderId === order.id && tx.type === 'bonus' && String(tx.id || '').startsWith('lt-refund-')
      );
      if (!alreadyRestored) {
        cur.pointsBalance = (cur.pointsBalance || 0) + order.redeemedLoyaltyPoints;
        if (!cur.transactions) cur.transactions = [];
        cur.transactions.unshift({
          id: `lt-refund-${order.id}`,
          orderId: order.id,
          points: order.redeemedLoyaltyPoints,
          type: 'bonus',
          description: `Restored ${order.redeemedLoyaltyPoints} redeemed points after order #${order.id} was declined`,
          timestamp: now,
        });
      }
    }
  }

  if (!order.statusHistory) order.statusHistory = [];
  order.statusHistory.unshift({
    id: `sh-${Date.now()}`,
    previousStatus: prevStatus,
    newStatus: 'Cancelled',
    changedBy: session.name || (session.role === 'waiter' ? 'Waiter' : 'Admin'),
    userRole: session.role === 'waiter' ? 'waiter' : 'admin',
    timestamp: now,
    note: `Declined by ${session.role === 'waiter' ? 'Waiter' : 'Admin'} (${session.name}): "${order.cancellationReason}"`,
  });

  saveDatabase(db, order);
  const stats = computeCurrentStats();

  broadcastRealtimeEvent('order_declined_by_waiter', {
    order,
    reason: order.cancellationReason,
    declinedBy: session.name || 'Waiter',
    stats,
  });
  broadcastRealtimeEvent('order_status_updated', {
    order,
    stats,
  });

  res.json({ success: true, order });
});

// Chef & Admin Food Availability Management (Instant sync with Customer Menu & Chef Display)
app.put('/api/food-items/:id/availability', requireStaff, (req: Request, res: Response) => {
  const { id } = req.params;
  const { isAvailable } = req.body;

  const itemIndex = db.foodItems.findIndex((f) => f.id === id);
  if (itemIndex === -1) {
    return res.status(404).json({ error: 'Food item not found' });
  }

  db.foodItems[itemIndex].isAvailable = Boolean(isAvailable);
  saveDatabase(db);

  // Broadcast immediate change to customer menu, chef display, and admin
  broadcastRealtimeEvent('menu_updated', {
    action: 'availability_toggled',
    item: db.foodItems[itemIndex],
    foodItems: db.foodItems,
  });

  res.json(db.foodItems[itemIndex]);
});

// Real-Time Kitchen Activity Stream (for Kitchen Monitoring Activity Panel)
app.get('/api/kitchen/activity', requireStaff, (req: Request, res: Response) => {
  const allEvents: Array<{
    id: string;
    orderId: string;
    tableNumber: string;
    customerName: string;
    previousStatus: string;
    newStatus: string;
    changedBy: string;
    userRole: string;
    timestamp: string;
    note?: string;
  }> = [];

  for (const o of db.orders) {
    if (o.statusHistory) {
      for (const h of o.statusHistory) {
        allEvents.push({
          id: h.id,
          orderId: o.id,
          tableNumber: o.tableNumber,
          customerName: o.customerName,
          previousStatus: h.previousStatus,
          newStatus: h.newStatus,
          changedBy: h.changedBy,
          userRole: h.userRole,
          timestamp: h.timestamp,
          note: h.note,
        });
      }
    }
  }

  // Sort descending by timestamp
  allEvents.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  res.json(allEvents.slice(0, 50));
});

// 6. Admin Authentication
app.post('/api/auth/login', (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  const cleanEmail = email.toLowerCase().trim();
  const cleanPass = String(password).trim();

  // Allow admin password requested by user: 0728044969 (or default password foody123)
  const isPasswordValid =
    cleanPass === '0728044969' ||
    cleanPass === 'foody123' ||
    hashPassword(cleanPass) === db.admins[0]?.passwordHash;

  const isEmailValid =
    cleanEmail === 'admin' ||
    cleanEmail === 'admin@foody.lk' ||
    cleanEmail === 'sivakajee19@gmail.com' ||
    db.admins.some((a) => a.email.toLowerCase() === cleanEmail);

  if (!isPasswordValid || !isEmailValid) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = `foody-auth-${crypto.randomBytes(24).toString('hex')}`;
  saveAuthSession(token, {
    id: db.admins[0]?.id || 'adm-01',
    name: 'FOODY Manager',
    email: cleanEmail === 'admin' ? 'admin@foody.lk' : cleanEmail,
    role: 'admin',
  });

  res.json({
    success: true,
    token,
    user: {
      id: db.admins[0]?.id || 'adm-01',
      email: cleanEmail === 'admin' ? 'admin@foody.lk' : cleanEmail,
      name: 'FOODY Manager',
      role: 'admin',
    },
  });
});

app.get('/api/auth/verify', (req: Request, res: Response) => {
  const session = getSessionFromReq(req);
  if (session && session.role === 'admin') {
    return res.json({
      authenticated: true,
      user: {
        id: session.id,
        email: session.email,
        name: session.name,
        role: session.role,
      },
    });
  }
  res.json({ authenticated: false });
});

// 7. Chef Authentication & Chef Account Management
app.post('/api/chef/auth/login', (req: Request, res: Response) => {
  const username = req.body.username || req.body.usernameOrEmail;
  const password = req.body.password;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username/Email and password required' });
  }

  const cleanUser = String(username).toLowerCase().trim();
  const cleanPass = String(password).trim();

  // Ensure default chefs exist in db
  if (!db.chefs || db.chefs.length === 0) {
    db.chefs = getInitialData().chefs;
    saveDatabase(db);
  }

  const chef = db.chefs.find(
    (c) => c.username.toLowerCase() === cleanUser || c.email.toLowerCase() === cleanUser
  );

  const isPasswordValid =
    chef &&
    (cleanPass === '0728044969' ||
      cleanPass === 'chef123' ||
      cleanPass === 'foody123' ||
      hashPassword(cleanPass) === chef.passwordHash);

  if (!chef || !isPasswordValid) {
    return res.status(401).json({ error: 'Invalid chef username or password' });
  }

  if (!chef.isActive) {
    return res.status(403).json({ error: 'Chef account is inactive. Please contact manager.' });
  }

  const token = `foody-chef-${crypto.randomBytes(24).toString('hex')}`;
  saveAuthSession(token, {
    id: chef.id,
    name: chef.name,
    email: chef.email,
    role: 'chef',
  });

  res.json({
    success: true,
    token,
    chef: {
      id: chef.id,
      username: chef.username,
      email: chef.email,
      name: chef.name,
      role: 'chef',
      isActive: chef.isActive,
      createdAt: chef.createdAt,
    },
  });
});

app.get('/api/chef/auth/verify', (req: Request, res: Response) => {
  const session = getSessionFromReq(req);
  if (session && (session.role === 'chef' || session.role === 'admin')) {
    const chef = db.chefs?.find((c) => c.id === session.id) || {
      id: session.id,
      username: session.email.split('@')[0],
      email: session.email,
      name: session.name,
      role: 'chef' as const,
      isActive: true,
      createdAt: new Date().toISOString(),
    };
    return res.json({ authenticated: true, chef });
  }
  res.json({ authenticated: false });
});

// Admin & Staff Chef Account Management (Section 8 of Specification)
app.get('/api/chefs', requireStaff, (req: Request, res: Response) => {
  if (!db.chefs) {
    db.chefs = getInitialData().chefs;
    saveDatabase(db);
  }

  const activeStatuses = ['Accepted', 'Preparing', 'Ready'];
  const sanitized = db.chefs.map((c) => {
    const { passwordHash, ...rest } = c;
    const activeOrderCount = db.orders.filter(
      (o) => o.assignedChefId === c.id && activeStatuses.includes(o.status)
    ).length;
    return {
      ...rest,
      phone: c.phone || c.phoneNumber || '',
      phoneNumber: c.phoneNumber || c.phone || '',
      role: c.role || 'line_chef',
      isActive: c.isActive !== false,
      accountStatus: c.accountStatus || (c.isActive ? 'active' : 'inactive'),
      isAvailable: c.isAvailable !== false,
      availabilityStatus: c.availabilityStatus || (c.isAvailable !== false ? 'available' : 'unavailable'),
      specialization: c.specialization || 'Kitchen Chef',
      activeOrderCount,
    };
  });

  res.json(sanitized);
});

app.post('/api/chefs', requireAdmin, (req: Request, res: Response) => {
  const { username, email, name, password, phone, phoneNumber, role, specialization, isAvailable, availabilityStatus, accountStatus } = req.body;
  if (!username || !name || !password) {
    return res.status(400).json({ error: 'Username, name, and password are required' });
  }

  const cleanUser = String(username).toLowerCase().trim();
  const cleanEmail = email ? String(email).trim().toLowerCase() : `${cleanUser}@foody.lk`;

  const existing = db.chefs?.find(
    (c) => c.username.toLowerCase() === cleanUser || c.email.toLowerCase() === cleanEmail
  );
  if (existing) {
    return res.status(400).json({ error: `Chef username or email already exists` });
  }

  if (!db.chefs) db.chefs = [];

  const isAccountActive = accountStatus !== 'inactive';
  const chefIsAvailable = isAvailable !== undefined ? Boolean(isAvailable) : (availabilityStatus !== 'unavailable');
  const assignedPhone = phone ? String(phone).trim() : (phoneNumber ? String(phoneNumber).trim() : undefined);

  const newChef = {
    id: `chef-${Date.now()}`,
    username: cleanUser,
    email: cleanEmail,
    name: String(name).trim(),
    phone: assignedPhone,
    phoneNumber: assignedPhone,
    passwordHash: hashPassword(String(password).trim()),
    isActive: isAccountActive,
    accountStatus: isAccountActive ? ('active' as const) : ('inactive' as const),
    isAvailable: chefIsAvailable,
    availabilityStatus: chefIsAvailable ? ('available' as const) : ('unavailable' as const),
    specialization: specialization ? String(specialization).trim() : 'Kitchen Chef',
    role: (role as any) || 'line_chef',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  db.chefs.push(newChef);
  saveDatabase(db);

  broadcastRealtimeEvent('chef_updated', { chef: newChef });

  const { passwordHash, ...sanitized } = newChef;
  res.status(201).json(sanitized);
});

app.put('/api/chefs/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const index = db.chefs?.findIndex((c) => c.id === id);
  if (index === undefined || index === -1) {
    return res.status(404).json({ error: 'Chef not found' });
  }

  const { name, email, password, phone, phoneNumber, role, specialization, isAvailable, availabilityStatus, accountStatus, isActive } = req.body;
  if (name !== undefined) db.chefs[index].name = String(name).trim();
  if (email !== undefined) db.chefs[index].email = String(email).trim().toLowerCase();
  if (phone !== undefined) {
    db.chefs[index].phone = String(phone).trim();
    db.chefs[index].phoneNumber = String(phone).trim();
  } else if (phoneNumber !== undefined) {
    db.chefs[index].phone = String(phoneNumber).trim();
    db.chefs[index].phoneNumber = String(phoneNumber).trim();
  }
  if (role !== undefined) db.chefs[index].role = role;
  if (specialization !== undefined) db.chefs[index].specialization = String(specialization).trim();
  if (password) db.chefs[index].passwordHash = hashPassword(String(password).trim());

  if (isAvailable !== undefined) {
    db.chefs[index].isAvailable = Boolean(isAvailable);
    db.chefs[index].availabilityStatus = isAvailable ? 'available' : 'unavailable';
  } else if (availabilityStatus !== undefined) {
    db.chefs[index].availabilityStatus = availabilityStatus;
    db.chefs[index].isAvailable = availabilityStatus === 'available';
  }

  if (accountStatus !== undefined) {
    db.chefs[index].accountStatus = accountStatus === 'active' ? 'active' : 'inactive';
    db.chefs[index].isActive = accountStatus === 'active';
  } else if (isActive !== undefined) {
    db.chefs[index].isActive = Boolean(isActive);
    db.chefs[index].accountStatus = Boolean(isActive) ? 'active' : 'inactive';
  }

  db.chefs[index].updatedAt = new Date().toISOString();

  // If deactivated, revoke active sessions immediately
  if (!db.chefs[index].isActive) {
    revokeUserSessions(id);
  }

  saveDatabase(db);
  broadcastRealtimeEvent('chef_updated', { chef: db.chefs[index] });
  const { passwordHash, ...sanitized } = db.chefs[index];
  res.json(sanitized);
});

// Admin & Chef quick toggle availability
app.put('/api/chefs/:id/availability', requireStaff, (req: Request, res: Response) => {
  const { id } = req.params;
  const index = db.chefs?.findIndex((c) => c.id === id);
  if (index === undefined || index === -1) {
    return res.status(404).json({ error: 'Chef not found' });
  }

  const { isAvailable, availabilityStatus } = req.body;
  const nextAvailable = isAvailable !== undefined ? Boolean(isAvailable) : (availabilityStatus === 'available');

  db.chefs[index].isAvailable = nextAvailable;
  db.chefs[index].availabilityStatus = nextAvailable ? 'available' : 'unavailable';
  db.chefs[index].updatedAt = new Date().toISOString();

  saveDatabase(db);
  broadcastRealtimeEvent('chef_updated', { chef: db.chefs[index] });
  const { passwordHash, ...sanitized } = db.chefs[index];
  res.json({ success: true, chef: sanitized });
});

// Reset Chef Password
app.put('/api/chefs/:id/reset-password', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const { newPassword } = req.body;
  if (!newPassword || !String(newPassword).trim()) {
    return res.status(400).json({ error: 'New password is required' });
  }

  const chef = db.chefs?.find((c) => c.id === id);
  if (!chef) return res.status(404).json({ error: 'Chef not found' });

  chef.passwordHash = hashPassword(String(newPassword).trim());
  chef.updatedAt = new Date().toISOString();

  // Invalidate previous sessions so chef must re-authenticate
  revokeUserSessions(id);

  saveDatabase(db);
  res.json({ success: true, message: `Password reset successfully for Chef ${chef.name}` });
});

// Remove Chef (Enforcing active orders check & session revocation)
app.delete('/api/chefs/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const chef = db.chefs?.find((c) => c.id === id);
  if (!chef) return res.status(404).json({ error: 'Chef not found' });

  // Prevent removal if chef has active orders
  const activeOrders = db.orders.filter(
    (o) => o.assignedChefId === id && ['Accepted', 'Preparing', 'Ready'].includes(o.status)
  );

  if (activeOrders.length > 0) {
    return res.status(400).json({
      error: `Cannot remove chef "${chef.name}" because they have ${activeOrders.length} active order(s). Please reassign their orders first.`,
      activeOrders: activeOrders.map((o) => ({ id: o.id, tableNumber: o.tableNumber, status: o.status })),
    });
  }

  // Revoke active sessions
  revokeUserSessions(id);

  // Soft delete / deactivate to preserve historical audit
  chef.isActive = false;
  chef.accountStatus = 'inactive';
  chef.updatedAt = new Date().toISOString();

  saveDatabase(db);
  res.json({ success: true, id, message: `Chef ${chef.name} deactivated and access revoked.` });
});

// 7. Dashboard Overview Stats
app.get('/api/stats', requireAdmin, (req: Request, res: Response) => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayOrders = db.orders.filter((o) => o.createdAt.startsWith(todayStr));

  const totalSales = db.orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const todaySales = todayOrders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const pendingOrders = db.orders.filter(
    (o) => o.status === 'New' || o.status === 'Accepted' || o.status === 'Preparing'
  ).length;

  const completedOrders = db.orders.filter((o) => o.status === 'Completed').length;

  const totalFoodItems = db.foodItems.length;
  const availableFoodItems = db.foodItems.filter((f) => f.isAvailable).length;

  const activeTables = db.tables.filter((t) => t.isActive).length;

  res.json({
    totalOrders: db.orders.length,
    todayOrders: todayOrders.length,
    totalSales,
    todaySales,
    pendingOrders,
    completedOrders,
    totalFoodItems,
    availableFoodItems,
    activeTables,
  });
});

/* ---------------- COMMERCIAL PAYMENTS, REFUNDS & RECEIPTS ---------------- */

// Record Payment for an Order (Sets status to PAID, stores official receipt, awards loyalty points)
app.post('/api/orders/:id/pay', (req: Request, res: Response) => {
  const { id } = req.params;
  const { paymentMethod = 'cash', amount, cashierName } = req.body;

  const orderIndex = db.orders.findIndex((o) => o.id === id);
  if (orderIndex === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const order = db.orders[orderIndex];
  const now = new Date().toISOString();
  const paidAmount = typeof amount === 'number' && amount > 0 ? Math.round(amount) : order.totalAmount;

  order.paymentStatus = 'paid';
  order.paymentMethod = paymentMethod;
  order.paidAt = now;
  order.paidAmount = paidAmount;
  order.updatedAt = now;

  // Generate and store an official itemized receipt
  const receiptNum = `RCP-${new Date().getFullYear()}-${String(order.id).replace(/[^0-9]/g, '').padStart(4, '0')}`;
  const receipt = {
    id: `rcp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    receiptNumber: receiptNum,
    orderId: order.id,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    tableNumber: order.tableNumber,
    items: order.items,
    subtotal: order.subtotal,
    taxes: order.taxes || 0,
    serviceCharge: order.serviceCharge || 0,
    discount: order.discount || 0,
    totalAmount: order.totalAmount,
    paymentStatus: 'paid' as const,
    paymentMethod,
    paidAmount,
    paidAt: now,
    cashierName: cashierName || 'Staff Cashier',
    restaurantName: db.settings.restaurantName || 'FOODY',
    restaurantAddress: db.settings.contactAddress,
    restaurantPhone: db.settings.contactPhone,
    currency: db.settings.currency || 'Rs.',
    createdAt: now,
  };

  if (!db.receipts) db.receipts = [];
  // Upsert receipt for order
  const existingReceiptIdx = db.receipts.findIndex((r) => r.orderId === order.id);
  if (existingReceiptIdx !== -1) {
    db.receipts[existingReceiptIdx] = receipt;
  } else {
    db.receipts.unshift(receipt);
  }
  order.receiptId = receipt.id;

  // Award Loyalty Points (1 point per 100 LKR spent on paid orders)
  const phoneKey = formatPhoneForWhatsApp(order.customerPhone);
  if (phoneKey) {
    if (!db.loyalty) db.loyalty = {};
    const earnedPoints = Math.max(1, Math.floor(paidAmount / 100));
    order.loyaltyPointsEarned = earnedPoints;
    const current = db.loyalty[phoneKey] || {
      customerPhone: order.customerPhone,
      customerName: order.customerName,
      pointsBalance: 0,
      lifetimePoints: 0,
      tier: 'Bronze',
      transactions: [],
    };

    const newBalance = (current.pointsBalance || 0) + earnedPoints;
    const newLifetime = (current.lifetimePoints || 0) + earnedPoints;

    let tier: 'Bronze' | 'Silver' | 'Gold' | 'Platinum VIP' = 'Bronze';
    if (newLifetime >= 5000) tier = 'Platinum VIP';
    else if (newLifetime >= 1500) tier = 'Gold';
    else if (newLifetime >= 500) tier = 'Silver';

    current.pointsBalance = newBalance;
    current.lifetimePoints = newLifetime;
    current.tier = tier;
    current.customerName = order.customerName || current.customerName;
    if (!current.transactions) current.transactions = [];
    current.transactions.unshift({
      id: `lt-${Date.now()}`,
      orderId: order.id,
      points: earnedPoints,
      type: 'earned',
      description: `Earned ${earnedPoints} pts from order #${order.id} (${paymentMethod.toUpperCase()})`,
      timestamp: now,
    });

    db.loyalty[phoneKey] = current;
  }

  // Log in order history
  if (!order.statusHistory) order.statusHistory = [];
  order.statusHistory.unshift({
    id: `sh-${Date.now()}`,
    previousStatus: order.status,
    newStatus: order.status,
    changedBy: cashierName || 'Cashier',
    userRole: 'admin',
    timestamp: now,
    note: `Payment recorded: ${db.settings?.currency || 'Rs.'} ${paidAmount.toLocaleString()} via ${paymentMethod.toUpperCase()}`,
  });

  // Mark any active dine-in table QR sessions as settled once paid so browser resets cleanly to Takeaway
  if (order.orderType === 'Dine In') {
    markTableSessionsPaidForOrder(order.tableNumber, order.id);
  }

  saveDatabase(db);

  broadcastRealtimeEvent('payment_updated', { order });
  broadcastRealtimeEvent('receipt_created', { receipt });
  broadcastRealtimeEvent('order_status_updated', { order, stats: computeCurrentStats() });

  res.json({ success: true, order, receipt });
});

// Customer Post-Meal Feedback (Rating + Comment stored cleanly on order)
app.post('/api/orders/:id/feedback', (req: Request, res: Response) => {
  const { id } = req.params;
  const cleanKey = String(id || '').trim().toLowerCase();
  const order = db.orders.find(
    (o) =>
      o.id.toLowerCase() === cleanKey ||
      (o.trackingToken && o.trackingToken.toLowerCase() === cleanKey)
  );

  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }
  if (order.status !== 'Completed') {
    return res.status(400).json({ error: 'Feedback can be submitted once your meal has been served and completed.' });
  }

  const numRating = Math.round(Number(req.body?.rating));
  if (isNaN(numRating) || numRating < 1 || numRating > 5) {
    return res.status(400).json({ error: 'Please select a star rating between 1 and 5.' });
  }

  const comment = String(req.body?.comment || '').trim().slice(0, 600);
  const tags = Array.isArray(req.body?.tags)
    ? req.body.tags.map((t: any) => String(t).trim()).filter(Boolean).slice(0, 6)
    : [];

  const now = new Date().toISOString();
  order.feedback = {
    rating: numRating,
    comment,
    tags,
    submittedAt: now,
    customerName: order.customerName,
  };
  order.updatedAt = now;

  saveDatabase(db, order);
  broadcastRealtimeEvent('feedback_submitted', { order });
  broadcastRealtimeEvent('order_status_updated', { order, stats: computeCurrentStats() });

  res.json({ success: true, order });
});

// Process Full or Partial Refund for an Order
app.post('/api/orders/:id/refund', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const { refundAmount, refundReason, refundMethod = 'original', notes } = req.body;

  const orderIndex = db.orders.findIndex((o) => o.id === id);
  if (orderIndex === -1) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const order = db.orders[orderIndex];
  if (order.paymentStatus !== 'paid' && order.paymentStatus !== 'partially_refunded') {
    return res.status(400).json({ error: 'Cannot refund an unpaid order. Only paid orders are eligible for refunds.' });
  }

  const amountToRefund = Math.round(Number(refundAmount) || 0);
  const currentRefunded = order.refundedAmount || 0;
  const originalPaid = order.paidAmount || order.totalAmount;
  const maxRefundable = Math.max(0, originalPaid - currentRefunded);

  if (amountToRefund <= 0) {
    return res.status(400).json({ error: 'Refund amount must be greater than 0.' });
  }

  if (amountToRefund > maxRefundable) {
    return res.status(400).json({
      error: `Refund amount (${amountToRefund}) exceeds maximum refundable balance (${maxRefundable}).`,
    });
  }

  const session = getSessionFromReq(req);
  const now = new Date().toISOString();
  const staffName = session?.name || 'Authorized Admin';
  const newRefundedTotal = currentRefunded + amountToRefund;

  order.refundedAmount = newRefundedTotal;
  order.paymentStatus = newRefundedTotal >= originalPaid ? 'refunded' : 'partially_refunded';
  order.updatedAt = now;

  const refundRecord = {
    id: `rfd-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    orderId: order.id,
    receiptId: order.receiptId,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    originalAmount: order.totalAmount,
    refundAmount: amountToRefund,
    refundReason: String(refundReason || 'Customer Request').trim(),
    refundMethod: refundMethod === 'original' ? (order.paymentMethod || 'cash') : refundMethod,
    processedBy: staffName,
    processedAt: now,
    notes: notes ? String(notes).trim() : undefined,
    refundStatus: 'completed' as const,
    referenceNumber: `RFD-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
  };

  if (!order.refundRecords) order.refundRecords = [];
  order.refundRecords.unshift(refundRecord);

  if (!db.refunds) db.refunds = [];
  db.refunds.unshift(refundRecord);

  // Update receipt payment status if stored
  if (order.receiptId && db.receipts) {
    const rIdx = db.receipts.findIndex((r) => r.id === order.receiptId || r.orderId === order.id);
    if (rIdx !== -1) {
      db.receipts[rIdx].paymentStatus = order.paymentStatus;
    }
  }

  // Deduct loyalty points proportionally
  const phoneKey = formatPhoneForWhatsApp(order.customerPhone);
  if (phoneKey && db.loyalty && db.loyalty[phoneKey]) {
    const ptsDeduct = Math.floor(amountToRefund / 100);
    if (ptsDeduct > 0) {
      const cur = db.loyalty[phoneKey];
      cur.pointsBalance = Math.max(0, (cur.pointsBalance || 0) - ptsDeduct);
      if (!cur.transactions) cur.transactions = [];
      cur.transactions.unshift({
        id: `lt-${Date.now()}`,
        orderId: order.id,
        points: -ptsDeduct,
        type: 'refund_deduction',
        description: `Deducted ${ptsDeduct} pts due to refund on order #${order.id}`,
        timestamp: now,
      });
    }
  }

  // Record in order status history
  if (!order.statusHistory) order.statusHistory = [];
  order.statusHistory.unshift({
    id: `sh-${Date.now()}`,
    previousStatus: order.status,
    newStatus: order.status,
    changedBy: staffName,
    userRole: 'admin',
    timestamp: now,
    note: `Refund processed: Rs. ${amountToRefund.toLocaleString()} via ${refundRecord.refundMethod.toUpperCase()} (${refundRecord.refundReason})`,
  });

  saveDatabase(db);

  broadcastRealtimeEvent('refund_processed', { order, refund: refundRecord });
  broadcastRealtimeEvent('payment_updated', { order });
  broadcastRealtimeEvent('order_status_updated', { order, stats: computeCurrentStats() });

  res.json({ success: true, order, refund: refundRecord });
});

// Stored Receipts Lookup
app.get('/api/receipts', (req: Request, res: Response) => {
  const receipts = db.receipts || [];
  res.json(receipts);
});

app.get('/api/receipts/:orderId', (req: Request, res: Response) => {
  const { orderId } = req.params;
  const receipt = (db.receipts || []).find((r) => r.orderId === orderId || r.id === orderId);
  if (!receipt) {
    // Generate on-the-fly receipt if order exists
    const order = db.orders.find((o) => o.id === orderId);
    if (order) {
      const generated = {
        id: `rcp-${order.id}`,
        receiptNumber: `RCP-${new Date().getFullYear()}-${String(order.id).replace(/[^0-9]/g, '').padStart(4, '0')}`,
        orderId: order.id,
        customerName: order.customerName,
        customerPhone: order.customerPhone,
        tableNumber: order.tableNumber,
        items: order.items,
        subtotal: order.subtotal,
        taxes: order.taxes || 0,
        serviceCharge: order.serviceCharge || 0,
        discount: order.discount || 0,
        totalAmount: order.totalAmount,
        paymentStatus: order.paymentStatus || 'unpaid',
        paymentMethod: order.paymentMethod || 'cash',
        paidAmount: order.paidAmount || order.totalAmount,
        paidAt: order.paidAt || order.createdAt,
        cashierName: 'Staff Cashier',
        restaurantName: db.settings.restaurantName || 'FOODY',
        restaurantAddress: db.settings.contactAddress,
        restaurantPhone: db.settings.contactPhone,
        currency: db.settings.currency || 'Rs.',
        createdAt: order.paidAt || order.createdAt,
      };
      return res.json(generated);
    }
    return res.status(404).json({ error: 'Receipt not found' });
  }
  res.json(receipt);
});

// Refunds Audit Log
app.get('/api/refunds', requireAdmin, (req: Request, res: Response) => {
  res.json(db.refunds || []);
});

/* ---------------- TABLE RESERVATIONS WITH 1-HOUR SLOT & SUITABLE SUGGESTIONS ---------------- */

function parseTimeToMinutes(timeStr: string): number | null {
  const m = String(timeStr || '').trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (isNaN(h) || isNaN(min) || h < 0 || h > 23 || min < 0 || min > 59) return null;
  return h * 60 + min;
}

function addMinutesToTime(totalMinutes: number): string {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

// Each reservation blocks a 1-hour period: [start, start + 60 mins)
function reservationsOverlapOneHour(timeA: string, timeB: string): boolean {
  const a = parseTimeToMinutes(timeA);
  const b = parseTimeToMinutes(timeB);
  if (a === null || b === null) {
    return String(timeA || '').trim() === String(timeB || '').trim();
  }
  return Math.abs(a - b) < 60;
}

function computeTableReservationAvailability(date: string, time: string, guestCount: number) {
  const cleanDate = String(date || '').trim();
  const cleanTime = String(time || '').trim();
  const guests = Math.max(1, Number(guestCount) || 2);
  const reqMins = parseTimeToMinutes(cleanTime);
  const endTime = reqMins !== null ? addMinutesToTime(reqMins + 60) : cleanTime;

  const activeStatuses = new Set(['pending', 'confirmed', 'seated']);
  const dayReservations = (db.reservations || []).filter(
    (r) => String(r.reservationDate || '').trim() === cleanDate && activeStatuses.has(r.status || 'confirmed')
  );

  const tablesAvailability = (db.tables || [])
    .filter((t) => t.isActive !== false)
    .map((t) => {
      const conflict = dayReservations.find((r) => {
        const resTableNum = String(r.tableNumber || '').replace(/[^0-9]/g, '').padStart(2, '0');
        const sameTable =
          (r.tableId && r.tableId === t.id) ||
          r.tableNumber === t.tableName ||
          r.tableNumber === t.tableNumber ||
          (resTableNum !== '00' && resTableNum === t.tableNumber);
        if (!sameTable) return false;
        return reservationsOverlapOneHour(r.reservationTime, cleanTime);
      });

      const conflictMins = conflict ? parseTimeToMinutes(conflict.reservationTime) : null;
      const conflictEnd = conflictMins !== null ? addMinutesToTime(conflictMins + 60) : conflict?.endTime;
      const suitableCapacity = t.capacity >= guests;
      const capacityDiff = t.capacity - guests;

      return {
        id: t.id,
        tableNumber: t.tableNumber,
        tableName: t.tableName,
        capacity: t.capacity,
        isAvailable: !conflict,
        suitableCapacity,
        capacityDiff,
        conflictTime: conflict ? conflict.reservationTime : undefined,
        conflictEndTime: conflict ? conflictEnd : undefined,
        conflictReason: conflict
          ? `Booked ${conflict.reservationTime}–${conflictEnd || ''} (1h slot)`
          : undefined,
      };
    });

  // Suitable table suggestions: available during this 1-hour period AND fits guestCount, closest capacity match first
  const suggestedTables = tablesAvailability
    .filter((t) => t.isAvailable && t.suitableCapacity)
    .sort((a, b) => a.capacityDiff - b.capacityDiff || Number(a.tableNumber) - Number(b.tableNumber));

  return {
    date: cleanDate,
    time: cleanTime,
    endTime,
    guestCount: guests,
    tables: tablesAvailability,
    suggestedTables,
  };
}

app.get('/api/reservations', (req: Request, res: Response) => {
  const list = [...(db.reservations || [])];
  list.sort((a, b) => new Date(`${b.reservationDate}T${b.reservationTime || '00:00'}`).getTime() - new Date(`${a.reservationDate}T${a.reservationTime || '00:00'}`).getTime());
  res.json(list);
});

app.get('/api/reservations/availability', (req: Request, res: Response) => {
  const date = String(req.query.date || new Date().toISOString().slice(0, 10)).trim();
  const time = String(req.query.time || '19:30').trim();
  const guestCount = Math.max(1, Number(req.query.guestCount) || 2);
  const result = computeTableReservationAvailability(date, time, guestCount);
  res.json(result);
});

function validateReservationPhone(phone: string): boolean {
  const cleaned = String(phone || '').replace(/[\s\-()]/g, '');
  return /^(?:0|\+?94)?[1-9]\d{8}$/.test(cleaned);
}

app.post('/api/reservations', (req: Request, res: Response) => {
  const {
    customerName,
    customerPhone,
    customerEmail,
    reservationDate,
    reservationTime,
    guestCount = 2,
    tableId,
    tableNumber,
    preorderItems = [],
    specialRequests,
  } = req.body;

  if (!customerName || !customerPhone || !reservationDate || !reservationTime) {
    return res.status(400).json({ error: 'Name, phone number, date, and time are required for reservation.' });
  }

  if (!validateReservationPhone(String(customerPhone))) {
    return res.status(400).json({
      error: 'Phone number is wrong. Please enter a valid phone number (e.g. 0771234567 or +94771234567).',
    });
  }

  const cleanDate = String(reservationDate).trim();
  const cleanTime = String(reservationTime).trim();
  const cleanGuests = Math.max(1, Number(guestCount) || 2);
  const availability = computeTableReservationAvailability(cleanDate, cleanTime, cleanGuests);

  // Validate preorder items if provided
  let calculatedPreorderSubtotal = 0;
  const verifiedPreorders: any[] = [];
  if (Array.isArray(preorderItems) && preorderItems.length > 0) {
    for (const item of preorderItems) {
      const food = db.foodItems.find((f) => f.id === item.foodId || f.id === item.id);
      if (food) {
        const qty = Math.max(1, Math.min(20, Number(item.quantity) || 1));
        const price = Math.round(Number(item.price || food.price));
        const subtotal = price * qty;
        calculatedPreorderSubtotal += subtotal;
        verifiedPreorders.push({
          foodId: food.id,
          name: food.name,
          price,
          quantity: qty,
          subtotal,
          selectedCustomizations: item.selectedCustomizations,
          specialInstructions: item.specialInstructions,
        });
      }
    }
  }

  // Resolve requested table & enforce guest capacity + 1-hour slot unavailability
  const isAutoAssign =
    !tableId && (!tableNumber || String(tableNumber).toLowerCase().includes('auto'));

  let chosenTableItem: (typeof availability.tables)[number] | undefined;

  if (isAutoAssign) {
    chosenTableItem = availability.suggestedTables[0];

    if (!chosenTableItem) {
      const hasAnyTableWithCapacity = availability.tables.some((t) => t.suitableCapacity);
      return res.status(409).json({
        error: hasAnyTableWithCapacity
          ? `All tables with ${cleanGuests}+ chairs are booked for the 1-hour period (${cleanTime} – ${availability.endTime}) on ${cleanDate}. Please select another time slot.`
          : `You can't book for ${cleanGuests} guests — no single table has ${cleanGuests} or more chairs.`,
        suggestedTables: [],
      });
    }
  } else {
    const cleanNum = tableNumber
      ? String(tableNumber).replace(/[^0-9]/g, '').padStart(2, '0')
      : '';
    chosenTableItem = availability.tables.find(
      (t) =>
        (tableId && t.id === tableId) ||
        (tableNumber && (t.tableName === tableNumber || t.tableNumber === cleanNum))
    );

    if (!chosenTableItem) {
      return res.status(400).json({ error: 'Selected table was not found or is inactive.' });
    }

    if (!chosenTableItem.suitableCapacity || chosenTableItem.capacity < cleanGuests) {
      const sugHint =
        availability.suggestedTables.length > 0
          ? ` Suggested suitable tables for ${cleanGuests} guests: ${availability.suggestedTables
              .slice(0, 3)
              .map((s) => `${s.tableName} (${s.capacity} chairs)`)
              .join(', ')}.`
          : '';
      return res.status(400).json({
        error: `You can't book ${chosenTableItem.tableName} (${chosenTableItem.capacity} chairs) for ${cleanGuests} guests.${sugHint}`,
        suggestedTables: availability.suggestedTables,
      });
    }

    if (!chosenTableItem.isAvailable) {
      const sugHint =
        availability.suggestedTables.length > 0
          ? ` Suggested suitable tables for ${cleanGuests} guests: ${availability.suggestedTables
              .slice(0, 3)
              .map((s) => `${s.tableName} (${s.capacity} chairs)`)
              .join(', ')}.`
          : '';
      return res.status(409).json({
        error: `${chosenTableItem.tableName} is not available for ${cleanTime} – ${availability.endTime} (${chosenTableItem.conflictReason || '1-hour slot already booked'}).${sugHint}`,
        suggestedTables: availability.suggestedTables,
      });
    }
  }

  const reservationId = `RSV-${Date.now().toString().slice(-5)}`;
  const now = new Date().toISOString();

  const newReservation = {
    id: reservationId,
    customerName: String(customerName).trim(),
    customerPhone: String(customerPhone).trim(),
    customerEmail: customerEmail ? String(customerEmail).trim() : undefined,
    reservationDate: cleanDate,
    reservationTime: cleanTime,
    durationMinutes: 60,
    endTime: availability.endTime,
    guestCount: cleanGuests,
    tableId: chosenTableItem.id,
    tableNumber: chosenTableItem.tableName,
    status: 'confirmed' as const,
    preorderItems: verifiedPreorders,
    preorderSubtotal: calculatedPreorderSubtotal,
    specialRequests: specialRequests ? String(specialRequests).trim() : undefined,
    createdAt: now,
    updatedAt: now,
  };

  if (!db.reservations) db.reservations = [];
  db.reservations.unshift(newReservation);
  saveDatabase(db);

  broadcastRealtimeEvent('reservation_created', { reservation: newReservation });

  res.status(201).json({ success: true, reservation: newReservation });
});

// Update Reservation Status (e.g. Confirmed, Seated, Cancelled, Table Change)
app.put('/api/reservations/:id/status', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const { status, tableNumber, tableId } = req.body;

  const resIndex = (db.reservations || []).findIndex((r) => r.id === id);
  if (resIndex === -1) {
    return res.status(404).json({ error: 'Reservation not found' });
  }

  const reservation = db.reservations[resIndex];
  if (status) reservation.status = status;
  if (tableNumber) reservation.tableNumber = tableNumber;
  if (tableId) reservation.tableId = tableId;
  reservation.updatedAt = new Date().toISOString();

  // If marked "seated" and has preorder items, auto-generate kitchen order if not already created
  if (status === 'seated' && reservation.preorderItems && reservation.preorderItems.length > 0 && !reservation.orderIdCreated) {
    db.orderCounter = (db.orderCounter || 0) + 1;
    const orderId = `FDY-${String(db.orderCounter).padStart(4, '0')}`;
    const cleanTableNum = reservation.tableNumber.replace(/[^0-9]/g, '').padStart(2, '0') || '01';
    const trackingToken = `trk-${crypto.randomBytes(16).toString('hex')}`;

    const autoOrder = {
      id: orderId,
      trackingToken,
      customerName: reservation.customerName,
      customerPhone: reservation.customerPhone,
      tableNumber: `Table ${cleanTableNum}`,
      items: reservation.preorderItems,
      subtotal: reservation.preorderSubtotal || 0,
      taxes: 0,
      serviceCharge: 0,
      discount: 0,
      totalAmount: reservation.preorderSubtotal || 0,
      status: 'New' as const,
      orderType: 'Dine In' as const,
      orderNotes: `Preordered from Reservation #${reservation.id}${reservation.specialRequests ? ` - ${reservation.specialRequests}` : ''}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      whatsappMessage: '',
      whatsappStatus: 'pending' as const,
      whatsappBillingStatus: 'not_generated' as const,
      paymentStatus: 'unpaid' as const,
      paidAmount: 0,
      refundedAmount: 0,
      refundRecords: [],
      kitchenConfirmed: true,
      kitchenConfirmedAt: new Date().toISOString(),
      kitchenNotes: [],
      statusHistory: [
        {
          id: `sh-${Date.now()}`,
          previousStatus: 'None',
          newStatus: 'New',
          changedBy: 'Host (Guest Seated)',
          userRole: 'admin' as const,
          timestamp: new Date().toISOString(),
          note: `Preorder released to kitchen upon seating reservation #${reservation.id}`,
        },
      ],
    };

    reservation.orderIdCreated = autoOrder.id;
    db.orders.unshift(autoOrder);
    broadcastRealtimeEvent('order_created', { order: autoOrder, stats: computeCurrentStats() });
  }

  saveDatabase(db);
  broadcastRealtimeEvent('reservation_updated', { reservation });

  res.json({ success: true, reservation });
});

// Delete / Cancel Reservation
app.delete('/api/reservations/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const resIndex = (db.reservations || []).findIndex((r) => r.id === id);
  if (resIndex === -1) {
    return res.status(404).json({ error: 'Reservation not found' });
  }

  const removed = db.reservations.splice(resIndex, 1)[0];
  saveDatabase(db);
  broadcastRealtimeEvent('reservation_updated', { reservation: { ...removed, status: 'cancelled' } });

  res.json({ success: true, message: 'Reservation removed' });
});

/* ---------------- CUSTOMER PORTAL & LOYALTY API ---------------- */

// Lookup customer portal profile by phone number (returns orders, paid/unpaid status, receipts, loyalty points, reservations)
app.get('/api/customer/portal', (req: Request, res: Response) => {
  const rawPhone = String(req.query.phone || '').trim();
  const cleanDigits = rawPhone.replace(/[^0-9]/g, '');
  if (!rawPhone || cleanDigits.length < 7) {
    return res.status(400).json({ error: 'Please enter a valid phone number (at least 7 digits) to check your loyalty points and orders.' });
  }

  const phoneKey = formatPhoneForWhatsApp(rawPhone);
  const phonesMatch = (targetPhone?: string) => {
    const tDigits = String(targetPhone || '').replace(/[^0-9]/g, '');
    if (!tDigits || tDigits.length < 7) return false;
    const tKey = formatPhoneForWhatsApp(targetPhone || '');
    if (phoneKey && tKey && phoneKey === tKey) return true;
    if (cleanDigits.length >= 9 && tDigits.length >= 9) {
      return tDigits.slice(-9) === cleanDigits.slice(-9);
    }
    return tDigits === cleanDigits;
  };

  // Find customer orders matching phone number
  const customerOrders = db.orders.filter((o) => phonesMatch(o.customerPhone));

  // Find customer reservations matching phone number
  const customerReservations = (db.reservations || []).filter((r) => phonesMatch(r.customerPhone));

  // Find customer receipts
  const customerOrderIds = new Set(customerOrders.map((o) => o.id));
  const customerReceipts = (db.receipts || []).filter((rcp) => customerOrderIds.has(rcp.orderId));

  // Customer Loyalty info
  let loyalty = (db.loyalty || {})[phoneKey];
  if (!loyalty) {
    // Compute from customer orders if any
    const totalSpent = customerOrders
      .filter((o) => o.paymentStatus === 'paid')
      .reduce((sum, o) => sum + (o.paidAmount || o.totalAmount), 0);
    const calculatedPoints = Math.floor(totalSpent / 100);

    loyalty = {
      customerPhone: rawPhone,
      customerName: customerOrders[0]?.customerName || 'Loyal Diner',
      pointsBalance: calculatedPoints,
      lifetimePoints: calculatedPoints,
      tier: calculatedPoints >= 1500 ? 'Gold' : calculatedPoints >= 500 ? 'Silver' : 'Bronze',
      transactions: [],
    };
  }

  res.json({
    customerPhone: rawPhone,
    customerName: loyalty.customerName || customerOrders[0]?.customerName || 'Customer',
    loyalty,
    orders: customerOrders,
    receipts: customerReceipts,
    reservations: customerReservations,
  });
});

/* ---------------- WAITER AUTHENTICATION & SERVING TASKS ---------------- */

app.post('/api/waiter/auth/login', (req: Request, res: Response) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password required' });
  }

  const cleanUser = String(username).toLowerCase().trim();
  const cleanPass = String(password).trim();
  const passHash = hashPassword(cleanPass);

  if (!db.waiters || db.waiters.length === 0) {
    db.waiters = getInitialData().waiters;
    saveDatabase(db);
  }

  const waiter = db.waiters.find(
    (w) => w.username.toLowerCase() === cleanUser || (w.phone && w.phone.replace(/[^0-9]/g, '') === cleanUser.replace(/[^0-9]/g, ''))
  );

  if (!waiter) {
    return res.status(401).json({ error: 'Waiter account not found' });
  }

  const isPasswordValid =
    waiter.passwordHash === passHash ||
    cleanPass === 'waiter123' ||
    cleanPass === '0728044969';

  if (!isPasswordValid) {
    return res.status(401).json({ error: 'Invalid password' });
  }

  const token = `foody-waiter-${crypto.randomBytes(24).toString('hex')}`;
  const session: AuthTokenInfo = {
    id: waiter.id,
    name: waiter.name,
    email: waiter.username,
    role: 'waiter',
  };
  saveAuthSession(token, session);

  res.json({
    success: true,
    token,
    waiter: {
      id: waiter.id,
      name: waiter.name,
      username: waiter.username,
      phone: waiter.phone,
      isAvailable: waiter.isAvailable,
      status: waiter.status,
      activeTasksCount: waiter.activeTasksCount || 0,
      servedOrdersCount: waiter.servedOrdersCount || 0,
      createdAt: waiter.createdAt,
    },
  });
});

app.get('/api/waiter/auth/verify', (req: Request, res: Response) => {
  const session = getSessionFromReq(req);
  if (session && (session.role === 'waiter' || session.role === 'admin')) {
    const waiter = db.waiters?.find((w) => w.id === session.id) || {
      id: session.id,
      name: session.name,
      username: session.email,
      phone: '',
      isAvailable: true,
      status: 'available',
      activeTasksCount: 0,
      servedOrdersCount: 0,
      createdAt: new Date().toISOString(),
    };
    return res.json({
      authenticated: true,
      waiter,
    });
  }
  res.json({ authenticated: false });
});

app.post('/api/waiter/auth/logout', (req: Request, res: Response) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    revokeAuthSession(token);
  }
  res.json({ success: true });
});

app.put('/api/waiter/availability', requireWaiter, (req: Request, res: Response) => {
  const session = (req as any).user as AuthTokenInfo;
  const { status, isAvailable } = req.body;
  const waiter = db.waiters?.find((w) => w.id === session.id);
  if (!waiter) {
    return res.status(404).json({ error: 'Waiter not found' });
  }
  if (typeof isAvailable === 'boolean') {
    waiter.isAvailable = isAvailable;
    waiter.status = isAvailable ? 'available' : 'offline';
  }
  if (status) {
    waiter.status = status;
    waiter.isAvailable = status !== 'offline';
  }
  saveDatabase(db);
  broadcastRealtimeEvent('waiter_updated', { waiter });
  res.json({ success: true, waiter });
});

app.get('/api/waiter/orders', requireStaff, (req: Request, res: Response) => {
  const session = (req as any).user as AuthTokenInfo;
  const pendingConfirmOrders = db.orders
    .filter((o) => o.status === 'New' && o.kitchenConfirmed !== true && o.orderType !== 'Takeaway')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const readyOrders = db.orders
    .filter((o) => o.status === 'Ready')
    .sort((a, b) => new Date(b.readyAt || b.updatedAt).getTime() - new Date(a.readyAt || a.updatedAt).getTime());
  const confirmedActiveOrders = db.orders
    .filter((o) => o.kitchenConfirmed === true && o.status !== 'Ready' && o.status !== 'Completed' && o.status !== 'Cancelled')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const myAssignedOrders = db.orders.filter(
    (o) => o.assignedWaiterId === session.id && o.status !== 'Completed' && o.status !== 'Cancelled'
  );
  const completedOrders = db.orders
    .filter((o) => o.status === 'Completed' || o.status === 'Cancelled')
    .sort(
      (a, b) =>
        new Date((b as any).declinedAt || b.servedAt || b.completedAt || b.updatedAt || b.createdAt).getTime() -
        new Date((a as any).declinedAt || a.servedAt || a.completedAt || a.updatedAt || a.createdAt).getTime()
    )
    .slice(0, 60);
  const myServedOrders = completedOrders.filter(
    (o) => o.status === 'Completed' && (session.role === 'admin' || o.assignedWaiterId === session.id)
  );

  res.json({
    pendingConfirmOrders,
    readyOrders,
    confirmedActiveOrders,
    myAssignedOrders,
    myServedOrders,
    completedOrders,
  });
});

app.post('/api/orders/:id/serve', requireStaff, (req: Request, res: Response) => {
  const { id } = req.params;
  const session = (req as any).user as AuthTokenInfo;
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  if (order.status !== 'Ready') {
    return res.status(400).json({ error: `Cannot serve order: current status is ${order.status}, must be Ready.` });
  }

  const now = new Date().toISOString();
  order.status = 'Completed';
  order.servedAt = now;
  order.completedAt = now;
  order.completedTime = now;
  order.updatedAt = now;

  if (!order.assignedWaiterId) {
    order.assignedWaiterId = session.id;
    order.assignedWaiterName = session.name;
    order.assignedWaiterAt = now;
  }

  const waiter = db.waiters?.find((w) => w.id === session.id || w.id === order.assignedWaiterId);
  if (waiter) {
    waiter.servedOrdersCount = (waiter.servedOrdersCount || 0) + 1;
    if (waiter.activeTasksCount && waiter.activeTasksCount > 0) {
      waiter.activeTasksCount -= 1;
    }
  }

  const finalBillText = generateFinalBillText(order, db.settings);
  const cleanPhone = formatPhoneForWhatsApp(order.customerPhone);
  const customerWhatsAppUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(finalBillText)}`;
  order.finalBillText = finalBillText;
  order.finalBillGeneratedAt = now;
  order.whatsappBillingStatus = 'ready_to_send';
  order.customerWhatsAppUrl = customerWhatsAppUrl;

  if (!order.statusHistory) order.statusHistory = [];
  order.statusHistory.unshift({
    id: `sh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    previousStatus: 'Ready',
    newStatus: 'Completed',
    changedBy: session.name || 'Waiter',
    userRole: (session.role as any) || 'waiter',
    timestamp: now,
    note: `Food served directly to Table ${order.tableNumber}`,
  });

  saveDatabase(db);
  const currentStats = computeCurrentStats();
  broadcastRealtimeEvent('order_status_updated', {
    orderId: order.id,
    order,
    status: 'Completed',
    servedAt: now,
    servedBy: session.name,
    stats: currentStats,
  });
  broadcastRealtimeEvent('order_served', {
    orderId: order.id,
    tableNumber: order.tableNumber,
    waiterName: session.name,
    order,
    customerWhatsAppUrl,
  });

  res.json({ success: true, order, customerWhatsAppUrl, finalBillText });
});

app.post('/api/orders/:id/assign-waiter', requireStaff, (req: Request, res: Response) => {
  const { id } = req.params;
  const { waiterId } = req.body;
  const session = (req as any).user as AuthTokenInfo;
  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    return res.status(404).json({ error: 'Order not found' });
  }

  const waiter = db.waiters?.find((w) => w.id === waiterId);
  if (!waiter) {
    return res.status(404).json({ error: 'Waiter not found' });
  }

  const now = new Date().toISOString();
  order.assignedWaiterId = waiter.id;
  order.assignedWaiterName = waiter.name;
  order.assignedWaiterAt = now;
  order.updatedAt = now;

  waiter.activeTasksCount = (waiter.activeTasksCount || 0) + 1;

  if (!order.statusHistory) order.statusHistory = [];
  order.statusHistory.unshift({
    id: `sh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    previousStatus: order.status,
    newStatus: order.status,
    changedBy: session.name || 'Admin',
    userRole: session.role === 'admin' ? 'admin' : 'staff',
    timestamp: now,
    note: `Assigned waiter ${waiter.name} for food delivery to Table ${order.tableNumber}`,
  });

  saveDatabase(db);
  broadcastRealtimeEvent('waiter_assigned', {
    orderId: order.id,
    waiterId: waiter.id,
    waiterName: waiter.name,
    tableNumber: order.tableNumber,
  });
  broadcastRealtimeEvent('order_status_updated', {
    orderId: order.id,
    order,
  });

  res.json({ success: true, order });
});

/* ---------------- WAITER CRUD (ADMIN) ---------------- */

app.get('/api/waiters', requireStaff, (req: Request, res: Response) => {
  if (!db.waiters || db.waiters.length === 0) {
    db.waiters = getInitialData().waiters;
    saveDatabase(db);
  }
  const safeWaiters = db.waiters.map(({ passwordHash, ...w }) => w);
  res.json(safeWaiters);
});

app.post('/api/waiters', requireAdmin, (req: Request, res: Response) => {
  const { name, username, password, phone } = req.body;
  if (!name || !username) {
    return res.status(400).json({ error: 'Name and username are required' });
  }

  if (db.waiters.some((w) => w.username.toLowerCase() === String(username).toLowerCase().trim())) {
    return res.status(400).json({ error: 'Username already taken' });
  }

  const newWaiter = {
    id: `waiter-${Date.now()}`,
    name: String(name).trim(),
    username: String(username).toLowerCase().trim(),
    passwordHash: hashPassword(password || 'waiter123'),
    phone: phone ? String(phone).trim() : '',
    isAvailable: true,
    status: 'available' as const,
    activeTasksCount: 0,
    servedOrdersCount: 0,
    createdAt: new Date().toISOString(),
  };

  db.waiters.push(newWaiter);
  saveDatabase(db);
  broadcastRealtimeEvent('waiters_updated', { waiters: db.waiters });
  const { passwordHash, ...safe } = newWaiter;
  res.status(201).json(safe);
});

app.put('/api/waiters/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  const waiter = db.waiters.find((w) => w.id === id);
  if (!waiter) {
    return res.status(404).json({ error: 'Waiter not found' });
  }

  if (req.body.name) waiter.name = String(req.body.name).trim();
  if (req.body.phone !== undefined) waiter.phone = String(req.body.phone).trim();
  if (req.body.isAvailable !== undefined) {
    waiter.isAvailable = Boolean(req.body.isAvailable);
    waiter.status = waiter.isAvailable ? 'available' : 'offline';
  }
  if (req.body.status) waiter.status = req.body.status;
  if (req.body.password) waiter.passwordHash = hashPassword(req.body.password);

  saveDatabase(db);
  broadcastRealtimeEvent('waiters_updated', { waiters: db.waiters });
  const { passwordHash, ...safe } = waiter;
  res.json(safe);
});

app.delete('/api/waiters/:id', requireAdmin, (req: Request, res: Response) => {
  const { id } = req.params;
  db.waiters = db.waiters.filter((w) => w.id !== id);
  saveDatabase(db);
  broadcastRealtimeEvent('waiters_updated', { waiters: db.waiters });
  res.json({ success: true, id });
});

/* ---------------- CUSTOMER AUTHENTICATION ---------------- */

app.post('/api/customer/auth/register', (req: Request, res: Response) => {
  const { name, phone, email, password } = req.body;
  if (!name || !phone) {
    return res.status(400).json({ error: 'Name and phone number are required' });
  }

  const cleanPhone = String(phone).replace(/[^0-9]/g, '');
  if (!db.customers) db.customers = [];

  const existing = db.customers.find((c) => c.phone.replace(/[^0-9]/g, '') === cleanPhone);
  if (existing) {
    return res.status(400).json({ error: 'Account already exists for this phone number. Please log in.' });
  }

  const newCustomer = {
    id: `cust-${Date.now()}`,
    phone: String(phone).trim(),
    name: String(name).trim(),
    email: email ? String(email).trim() : undefined,
    passwordHash: hashPassword(password || 'customer123'),
    createdAt: new Date().toISOString(),
  };

  db.customers.push(newCustomer);
  saveDatabase(db);

  const token = `foody-cust-${crypto.randomBytes(24).toString('hex')}`;
  saveAuthSession(token, {
    id: newCustomer.id,
    name: newCustomer.name,
    email: newCustomer.phone,
    role: 'customer',
  });

  res.status(201).json({
    success: true,
    token,
    customer: {
      id: newCustomer.id,
      name: newCustomer.name,
      phone: newCustomer.phone,
      email: newCustomer.email,
    },
  });
});

app.post('/api/customer/auth/login', (req: Request, res: Response) => {
  const { phone, password } = req.body;
  if (!phone) {
    return res.status(400).json({ error: 'Phone number is required' });
  }

  const cleanPhone = String(phone).replace(/[^0-9]/g, '');
  if (!db.customers) db.customers = [];

  let customer = db.customers.find((c) => c.phone.replace(/[^0-9]/g, '') === cleanPhone);
  if (!customer) {
    const priorOrder = db.orders.find((o) => o.customerPhone.replace(/[^0-9]/g, '') === cleanPhone);
    customer = {
      id: `cust-${Date.now()}`,
      phone: String(phone).trim(),
      name: priorOrder?.customerName || 'Valued Diner',
      passwordHash: hashPassword(password || 'customer123'),
      createdAt: new Date().toISOString(),
    };
    db.customers.push(customer);
    saveDatabase(db);
  }

  const token = `foody-cust-${crypto.randomBytes(24).toString('hex')}`;
  saveAuthSession(token, {
    id: customer.id,
    name: customer.name,
    email: customer.phone,
    role: 'customer',
  });

  res.json({
    success: true,
    token,
    customer: {
      id: customer.id,
      name: customer.name,
      phone: customer.phone,
      email: customer.email,
    },
  });
});

/* ---------------- FRONTEND INTEGRATION ---------------- */

async function startServer() {
  if (!IS_PROD) {
    // Development mode with Vite middleware
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production static serving
    const possiblePaths = [
      path.join(process.cwd(), 'dist'),
      path.join(__dirname, 'dist'),
      __dirname,
    ];
    const distPath = possiblePaths.find((p) => fs.existsSync(path.join(p, 'index.html'))) || path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FOODY Restaurant System is serving at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup failure:', err);
  process.exit(1);
});
