import {
  Category,
  FoodItem,
  RestaurantTable,
  RestaurantSettings,
  Order,
  DashboardStats,
  AdminUser,
  OrderStatus,
  SelectedCustomizationGroup,
  ChefUser,
  PaymentMethod,
} from '../types/foody';
import {
  INITIAL_CATEGORIES,
  INITIAL_FOOD_ITEMS,
  INITIAL_TABLES,
  INITIAL_SETTINGS,
} from '../data/initialData';

const STORAGE_KEYS = {
  SETTINGS: 'foody_store_settings',
  CATEGORIES: 'foody_store_categories',
  FOOD_ITEMS: 'foody_store_food_items',
  TABLES: 'foody_store_tables',
  ORDERS: 'foody_store_orders',
  ORDER_COUNTER: 'foody_store_order_counter',
  AUTH_TOKEN: 'foody_admin_token',
  CHEFS: 'foody_store_chefs',
};

export const INITIAL_CHEFS: ChefUser[] = [
  {
    id: 'chef-01',
    username: 'chef1',
    email: 'chef1@foody.lk',
    name: 'Chef Kumar (Grill & Kottu Master)',
    phone: '0771234567',
    role: 'head_chef',
    isActive: true,
    accountStatus: 'active',
    isAvailable: true,
    availabilityStatus: 'available',
    specialization: 'Grill & Kottu Master',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'chef-02',
    username: 'chef2',
    email: 'chef2@foody.lk',
    name: 'Chef Nimal (Wok & Curry Specialist)',
    phone: '0779876543',
    role: 'line_chef',
    isActive: true,
    accountStatus: 'active',
    isAvailable: true,
    availabilityStatus: 'available',
    specialization: 'Wok, Rice & Curry Specialist',
    createdAt: new Date().toISOString(),
  },
];

// Safe JSON parser
function getStored<T>(key: string, fallback: T): T {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : fallback;
  } catch {
    return fallback;
  }
}

function setStored<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error('Failed to save to localStorage:', e);
  }
}

// 1. Settings
export function getSettings(): RestaurantSettings {
  return getStored<RestaurantSettings>(STORAGE_KEYS.SETTINGS, INITIAL_SETTINGS);
}

export function saveSettings(settings: Partial<RestaurantSettings>): RestaurantSettings {
  const current = getSettings();
  const updated = { ...current, ...settings };
  setStored(STORAGE_KEYS.SETTINGS, updated);
  return updated;
}

// 2. Categories
export function getCategories(): Category[] {
  return getStored<Category[]>(STORAGE_KEYS.CATEGORIES, INITIAL_CATEGORIES);
}

export function saveCategory(cat: Partial<Category>): Category {
  const list = getCategories();
  if (cat.id) {
    const updatedList = list.map((c) => (c.id === cat.id ? { ...c, ...cat } : c));
    setStored(STORAGE_KEYS.CATEGORIES, updatedList);
    return updatedList.find((c) => c.id === cat.id)!;
  } else {
    const newCat: Category = {
      id: `cat-${Date.now()}`,
      name: cat.name || 'New Category',
      slug: (cat.name || 'new').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: cat.description || '',
      displayOrder: list.length + 1,
      isActive: true,
      icon: cat.icon || 'UtensilsCrossed',
    };
    list.push(newCat);
    setStored(STORAGE_KEYS.CATEGORIES, list);
    return newCat;
  }
}

export function removeCategory(id: string): void {
  const list = getCategories().filter((c) => c.id !== id);
  setStored(STORAGE_KEYS.CATEGORIES, list);
}

// 3. Food Items
export function getFoodItems(params?: {
  category?: string;
  search?: string;
  availableOnly?: boolean;
}): FoodItem[] {
  let list = getStored<FoodItem[]>(STORAGE_KEYS.FOOD_ITEMS, INITIAL_FOOD_ITEMS);

  if (params?.availableOnly) {
    list = list.filter((item) => item.isAvailable);
  }
  if (params?.category && params.category !== 'all') {
    list = list.filter(
      (item) =>
        item.categoryId === params.category ||
        item.categoryName.toLowerCase() === params.category!.toLowerCase()
    );
  }
  if (params?.search && params.search.trim()) {
    const q = params.search.toLowerCase().trim();
    list = list.filter(
      (item) =>
        item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q)
    );
  }

  return list;
}

export function saveFoodItem(item: Partial<FoodItem>): FoodItem {
  const list = getStored<FoodItem[]>(STORAGE_KEYS.FOOD_ITEMS, INITIAL_FOOD_ITEMS);
  const categories = getCategories();
  const matchedCat = categories.find((c) => c.id === item.categoryId);
  const categoryName = matchedCat ? matchedCat.name : item.categoryName || 'General';

  if (item.id) {
    const updatedList = list.map((f) =>
      f.id === item.id ? { ...f, ...item, categoryName } : f
    );
    setStored(STORAGE_KEYS.FOOD_ITEMS, updatedList);
    return updatedList.find((f) => f.id === item.id)!;
  } else {
    const newItem: FoodItem = {
      id: `food-${Date.now()}`,
      name: item.name || 'New Dish',
      categoryId: item.categoryId || categories[0]?.id || 'cat-lunch',
      categoryName,
      price: Math.round(Number(item.price) || 0),
      description: item.description || '',
      image: item.image || 'chicken_fried_rice',
      isAvailable: item.isAvailable !== false,
      isPopular: Boolean(item.isPopular),
      isSpecial: Boolean(item.isSpecial),
      preparationTimeMinutes: item.preparationTimeMinutes || 15,
      badge: item.badge,
    };
    list.unshift(newItem);
    setStored(STORAGE_KEYS.FOOD_ITEMS, list);
    return newItem;
  }
}

export function removeFoodItem(id: string): void {
  const list = getStored<FoodItem[]>(STORAGE_KEYS.FOOD_ITEMS, INITIAL_FOOD_ITEMS).filter(
    (f) => f.id !== id
  );
  setStored(STORAGE_KEYS.FOOD_ITEMS, list);
}

// 4. Tables
export function getTables(): RestaurantTable[] {
  const tables = getStored<RestaurantTable[]>(STORAGE_KEYS.TABLES, INITIAL_TABLES);
  const orders = getOrders();
  const activeOrders = orders.filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled');

  return tables.map((t) => {
    const count = activeOrders.filter(
      (o) =>
        o.tableNumber === t.tableNumber ||
        o.tableNumber === t.tableName ||
        o.tableId === t.id
    ).length;
    return { ...t, activeOrdersCount: count };
  });
}

export function saveTable(tableNumber: string, capacity: number): RestaurantTable {
  const tables = getStored<RestaurantTable[]>(STORAGE_KEYS.TABLES, INITIAL_TABLES);
  const cleanNum = String(tableNumber).trim().padStart(2, '0');
  const token = `FDY-T${cleanNum}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;

  const newTable: RestaurantTable = {
    id: `tbl-${Date.now()}`,
    tableNumber: cleanNum,
    tableName: `Table ${cleanNum}`,
    capacity: Number(capacity) || 4,
    token,
    qrUrl: `/?table=${cleanNum}&token=${token}`,
    isActive: true,
  };

  tables.push(newTable);
  setStored(STORAGE_KEYS.TABLES, tables);
  return newTable;
}

export function removeTable(id: string): void {
  const tables = getStored<RestaurantTable[]>(STORAGE_KEYS.TABLES, INITIAL_TABLES).filter(
    (t) => t.id !== id
  );
  setStored(STORAGE_KEYS.TABLES, tables);
}

export function verifyTableToken(tableNumber: string, token?: string): {
  valid: boolean;
  tableNumber: string;
  tableName: string;
  token?: string;
} {
  const cleanNum = String(tableNumber).trim().padStart(2, '0');
  const tables = getTables();
  const matched = tables.find((t) => t.tableNumber === cleanNum);

  if (!matched) {
    return { valid: false, tableNumber: cleanNum, tableName: `Table ${cleanNum}` };
  }
  return {
    valid: true,
    tableNumber: matched.tableNumber,
    tableName: matched.tableName,
    token: matched.token,
  };
}

// 5. Orders (Server-grade Total Calculation & WhatsApp Message Formatter)
function formatWhatsAppOrder(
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

export function getOrders(status?: string, table?: string): Order[] {
  let orders = getStored<Order[]>(STORAGE_KEYS.ORDERS, []);

  if (status && status !== 'all') {
    orders = orders.filter((o) => o.status.toLowerCase() === status.toLowerCase());
  }
  if (table) {
    orders = orders.filter(
      (o) =>
        o.tableNumber.toLowerCase() === table.toLowerCase() ||
        o.tableId === table
    );
  }

  orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return orders;
}

export function createNewOrder(payload: {
  customerName: string;
  customerPhone: string;
  tableNumber: string;
  tableToken?: string;
  items: Array<{
    foodId: string;
    quantity: number;
    selectedCustomizations?: SelectedCustomizationGroup[];
    specialInstructions?: string;
  }>;
  orderNotes?: string;
  clientCalculatedTotal?: number;
  redeemedLoyaltyPoints?: number;
  discount?: number;
  paymentMethod?: PaymentMethod;
}): { order: Order; whatsappUrl: string; whatsappMessage: string } {
  const allDishes = getStored<FoodItem[]>(STORAGE_KEYS.FOOD_ITEMS, INITIAL_FOOD_ITEMS);
  const settings = getSettings();
  const tables = getTables();

  const isTakeaway =
    payload.tableNumber.toLowerCase().includes('takeaway') ||
    payload.tableNumber.toLowerCase().includes('pickup');
  const cleanNum = isTakeaway ? '' : payload.tableNumber.replace(/[^0-9]/g, '').padStart(2, '0');
  const matchedTable = isTakeaway ? undefined : tables.find((t) => t.tableNumber === cleanNum);

  // Recalculate totals from database prices authoritatively
  let totalAmount = 0;
  const verifiedItems = payload.items.map((raw) => {
    const dish = allDishes.find((d) => d.id === raw.foodId);
    if (!dish) {
      throw new Error(`Dish not found: ${raw.foodId}`);
    }
    const qty = Math.max(1, raw.quantity);
    let unitPrice = dish.price;

    if (raw.selectedCustomizations) {
      raw.selectedCustomizations.forEach((g) => {
        g.selectedOptions.forEach((o) => {
          unitPrice += (o.priceDelta || 0);
        });
      });
    }

    const subtotal = unitPrice * qty;
    totalAmount += subtotal;

    return {
      foodId: dish.id,
      name: dish.name,
      basePrice: dish.price,
      price: unitPrice,
      quantity: qty,
      subtotal,
      categoryName: dish.categoryName,
      selectedCustomizations: raw.selectedCustomizations,
      specialInstructions: raw.specialInstructions,
    };
  });

  const subtotal = totalAmount;
  const discount = Math.min(subtotal, Math.max(0, payload.discount || payload.redeemedLoyaltyPoints || 0));
  const finalTotal = Math.max(0, subtotal - discount);

  // Next order sequential ID
  let counter = getStored<number>(STORAGE_KEYS.ORDER_COUNTER, 1);
  counter += 1;
  setStored(STORAGE_KEYS.ORDER_COUNTER, counter);

  const orderId = `FDY-${String(counter).padStart(4, '0')}`;
  const formattedTable = isTakeaway ? 'Takeaway / Pickup' : `Table ${cleanNum}`;

  const whatsappMessage = formatWhatsAppOrder(
    orderId,
    payload.customerName.trim(),
    payload.customerPhone.trim(),
    formattedTable,
    verifiedItems,
    finalTotal,
    payload.orderNotes
  );

  const targetNumber = settings.whatsappInternational.replace(/[^0-9]/g, '');
  const encodedText = encodeURIComponent(whatsappMessage);
  const whatsappUrl = `https://wa.me/${targetNumber}?text=${encodedText}`;

  const newOrder: Order = {
    id: orderId,
    customerName: payload.customerName.trim(),
    customerPhone: payload.customerPhone.trim(),
    tableNumber: formattedTable,
    tableId: matchedTable?.id,
    items: verifiedItems,
    subtotal,
    discount,
    redeemedLoyaltyPoints: discount,
    loyaltyPointsEarned: Math.max(1, Math.floor(finalTotal / 100)),
    totalAmount: finalTotal,
    paymentMethod: payload.paymentMethod || 'cash',
    status: 'New',
    orderType: isTakeaway ? 'Takeaway' : 'Dine In',
    kitchenConfirmed: isTakeaway,
    targetPrepTimeMinutes: 29,
    orderNotes: payload.orderNotes?.trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    whatsappMessage,
    whatsappStatus: 'pending',
  };

  const existingOrders = getOrders();
  existingOrders.unshift(newOrder);
  setStored(STORAGE_KEYS.ORDERS, existingOrders);

  return {
    order: newOrder,
    whatsappUrl,
    whatsappMessage,
  };
}

export function updateOrderState(
  orderId: string,
  status: OrderStatus,
  whatsappStatus?: 'pending' | 'sent' | 'acknowledged'
): Order {
  const orders = getOrders();
  const index = orders.findIndex((o) => o.id === orderId);
  if (index === -1) {
    throw new Error('Order not found');
  }

  orders[index].status = status;
  if (whatsappStatus) {
    orders[index].whatsappStatus = whatsappStatus;
  }
  orders[index].updatedAt = new Date().toISOString();

  setStored(STORAGE_KEYS.ORDERS, orders);
  return orders[index];
}

// 6. Admin Authentication & Stats
export function authenticateAdmin(email: string, pass: string): { success: boolean; token: string; user: AdminUser } {
  const cleanEmail = email.toLowerCase().trim();
  const validEmails = ['admin@foody.lk', 'sivakajee19@gmail.com', 'admin'];

  if (validEmails.includes(cleanEmail) && pass.trim() === '0728044969') {
    const token = `foody-client-token-${Date.now()}`;
    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token);
    return {
      success: true,
      token,
      user: {
        id: 'adm-01',
        email: cleanEmail === 'admin' ? 'admin@foody.lk' : cleanEmail,
        name: 'FOODY Manager',
        role: 'admin',
      },
    };
  }
  throw new Error('Invalid email or password.');
}

export function checkAdminAuth(): { authenticated: boolean; user?: AdminUser } {
  const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
  if (token) {
    return {
      authenticated: true,
      user: {
        id: 'adm-01',
        email: 'admin@foody.lk',
        name: 'FOODY Manager',
        role: 'admin',
      },
    };
  }
  return { authenticated: false };
}

export function getStats(): DashboardStats {
  const orders = getOrders();
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayOrders = orders.filter((o) => o.createdAt.startsWith(todayStr));

  const totalSales = orders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const todaySales = todayOrders
    .filter((o) => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  const pendingOrders = orders.filter(
    (o) => o.status === 'New' || o.status === 'Accepted' || o.status === 'Preparing'
  ).length;

  const completedOrders = orders.filter((o) => o.status === 'Completed').length;
  const foodItems = getFoodItems();
  const tables = getTables();

  return {
    totalOrders: orders.length,
    todayOrders: todayOrders.length,
    totalSales,
    todaySales,
    pendingOrders,
    completedOrders,
    totalFoodItems: foodItems.length,
    availableFoodItems: foodItems.filter((f) => f.isAvailable).length,
    activeTables: tables.filter((t) => t.isActive).length,
  };
}

// 8. Chef Accounts & Availability
export function getChefs(): ChefUser[] {
  return getStored<ChefUser[]>(STORAGE_KEYS.CHEFS, INITIAL_CHEFS);
}

export function saveAllChefs(chefs: ChefUser[]): void {
  setStored(STORAGE_KEYS.CHEFS, chefs);
}

export function saveChef(chef: Partial<ChefUser>): ChefUser {
  const list = getChefs();
  if (chef.id) {
    const existingIndex = list.findIndex((c) => c.id === chef.id);
    if (existingIndex !== -1) {
      const updated: ChefUser = {
        ...list[existingIndex],
        ...chef,
        updatedAt: new Date().toISOString(),
      };
      list[existingIndex] = updated;
      saveAllChefs(list);
      return updated;
    }
  }

  const newChef: ChefUser = {
    id: chef.id || `chef-${Date.now()}`,
    username: (chef.username || '').toLowerCase().trim(),
    name: chef.name || 'New Chef',
    email: (chef.email || `${chef.username || 'chef'}@foody.lk`).toLowerCase().trim(),
    phone: chef.phone || chef.phoneNumber || '',
    phoneNumber: chef.phone || chef.phoneNumber || '',
    role: chef.role || 'line_chef',
    isActive: chef.isActive !== false,
    accountStatus: chef.accountStatus || 'active',
    isAvailable: chef.isAvailable !== false,
    availabilityStatus: chef.availabilityStatus || 'available',
    specialization: chef.specialization || 'Kitchen Chef',
    activeOrderCount: 0,
    createdAt: chef.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  list.push(newChef);
  saveAllChefs(list);
  return newChef;
}

export function removeChef(id: string): void {
  const list = getChefs().filter((c) => c.id !== id);
  saveAllChefs(list);
}

