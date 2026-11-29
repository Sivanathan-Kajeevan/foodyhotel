import {
  Category,
  FoodItem,
  RestaurantTable,
  RestaurantSettings,
  Order,
  DashboardStats,
  AdminUser,
  ChefUser,
  OrderStatus,
  KitchenActivityLog,
  CustomizationGroup,
  SelectedCustomizationGroup,
  WhatsAppBillingStatus,
  Receipt,
  RefundRecord,
  TableReservation,
  ReservationAvailabilityResponse,
  LoyaltyAccount,
  PaymentMethod,
  WaiterUser,
} from '../types/foody';
import * as localDb from '../db/localStore';
import { realtimeManager } from '../services/realtime';

export function getAuthToken(): string | null {
  return localStorage.getItem('foody_admin_token');
}

export function setAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem('foody_admin_token', token);
  } else {
    localStorage.removeItem('foody_admin_token');
  }
}

export function getChefAuthToken(): string | null {
  return localStorage.getItem('foody_chef_token');
}

export function setChefAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem('foody_chef_token', token);
  } else {
    localStorage.removeItem('foody_chef_token');
  }
}

export function getChefUser(): ChefUser | null {
  const raw = localStorage.getItem('foody_chef_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setChefUser(user: ChefUser | null) {
  if (user) {
    localStorage.setItem('foody_chef_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('foody_chef_user');
  }
}

export function getWaiterAuthToken(): string | null {
  return localStorage.getItem('foody_waiter_token');
}

export function setWaiterAuthToken(token: string | null) {
  if (token) {
    localStorage.setItem('foody_waiter_token', token);
  } else {
    localStorage.removeItem('foody_waiter_token');
  }
}

export function getWaiterUser(): WaiterUser | null {
  const raw = localStorage.getItem('foody_waiter_user');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function setWaiterUser(user: WaiterUser | null) {
  if (user) {
    localStorage.setItem('foody_waiter_user', JSON.stringify(user));
  } else {
    localStorage.removeItem('foody_waiter_user');
  }
}

function getAuthHeaders(): HeadersInit {
  const token = getAuthToken();
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export function getStaffAuthHeaders(preferredRole?: 'admin' | 'chef' | 'waiter'): HeadersInit {
  const waiterToken = getWaiterAuthToken();
  const chefToken = getChefAuthToken();
  const adminToken = getAuthToken();

  let role = preferredRole;
  if (!role && typeof window !== 'undefined') {
    const loc = (window.location.pathname + window.location.hash + window.location.search).toLowerCase();
    if (loc.includes('chef')) role = 'chef';
    else if (loc.includes('waiter')) role = 'waiter';
    else role = 'admin';
  }

  let token: string | null = null;
  if (role === 'chef') {
    token = chefToken || adminToken || waiterToken;
  } else if (role === 'waiter') {
    token = waiterToken || adminToken || chefToken;
  } else {
    token = adminToken || waiterToken || chefToken;
  }

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// 1. Settings
export async function fetchSettings(): Promise<RestaurantSettings> {
  try {
    const res = await fetch('/api/settings');
    if (res.ok) {
      const data = await res.json();
      localDb.saveSettings(data);
      return data;
    }
  } catch {
    // Fallback
  }
  return localDb.getSettings();
}

export async function updateSettings(settings: Partial<RestaurantSettings>): Promise<RestaurantSettings> {
  try {
    const res = await fetch('/api/settings', {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      const data = await res.json();
      localDb.saveSettings(data.settings || settings);
      realtimeManager.broadcastLocal('settings_updated', { settings: data.settings });
      return data.settings;
    }
  } catch {
    // Fallback
  }
  const updated = localDb.saveSettings(settings);
  realtimeManager.broadcastLocal('settings_updated', { settings: updated });
  return updated;
}

// 2. Categories
export async function fetchCategories(): Promise<Category[]> {
  try {
    const res = await fetch('/api/categories');
    if (res.ok) {
      const data = await res.json();
      return data;
    }
  } catch {
    // Fallback
  }
  return localDb.getCategories();
}

export async function createCategory(cat: Partial<Category>): Promise<Category> {
  try {
    const res = await fetch('/api/categories', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(cat),
    });
    if (res.ok) {
      const data = await res.json();
      localDb.saveCategory(data);
      realtimeManager.broadcastLocal('categories_updated', { categories: await fetchCategories() });
      return data;
    }
  } catch {
    // Fallback
  }
  const local = localDb.saveCategory(cat);
  realtimeManager.broadcastLocal('categories_updated', { categories: localDb.getCategories() });
  return local;
}

export async function updateCategory(id: string, cat: Partial<Category>): Promise<Category> {
  try {
    const res = await fetch(`/api/categories/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(cat),
    });
    if (res.ok) {
      const data = await res.json();
      localDb.saveCategory({ ...cat, id });
      realtimeManager.broadcastLocal('categories_updated', { categories: await fetchCategories() });
      return data;
    }
  } catch {
    // Fallback
  }
  const local = localDb.saveCategory({ ...cat, id });
  realtimeManager.broadcastLocal('categories_updated', { categories: localDb.getCategories() });
  return local;
}

export async function deleteCategory(id: string): Promise<void> {
  try {
    await fetch(`/api/categories/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
  } catch {
    // Fallback
  }
  localDb.removeCategory(id);
  realtimeManager.broadcastLocal('categories_updated', { categories: localDb.getCategories() });
}

// 3. Food Items
export async function fetchFoodItems(params?: {
  category?: string;
  search?: string;
  availableOnly?: boolean;
}): Promise<FoodItem[]> {
  try {
    const query = new URLSearchParams();
    if (params?.category) query.append('category', params.category);
    if (params?.search) query.append('search', params.search);
    if (params?.availableOnly) query.append('availableOnly', 'true');

    const res = await fetch(`/api/food-items?${query.toString()}`);
    if (res.ok) {
      const items = await res.json();
      return items;
    }
  } catch {
    // Fallback
  }
  return localDb.getFoodItems(params);
}

export async function createFoodItem(item: Partial<FoodItem>): Promise<FoodItem> {
  try {
    const res = await fetch('/api/food-items', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(item),
    });
    if (res.ok) {
      const data = await res.json();
      localDb.saveFoodItem(data);
      const all = await fetchFoodItems();
      realtimeManager.broadcastLocal('menu_updated', { action: 'created', item: data, foodItems: all });
      return data;
    }
  } catch {
    // Fallback
  }
  const local = localDb.saveFoodItem(item);
  realtimeManager.broadcastLocal('menu_updated', { action: 'created', item: local, foodItems: localDb.getFoodItems() });
  return local;
}

export async function updateFoodItem(id: string, item: Partial<FoodItem>): Promise<FoodItem> {
  try {
    const res = await fetch(`/api/food-items/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(item),
    });
    if (res.ok) {
      const data = await res.json();
      localDb.saveFoodItem({ ...item, id });
      const all = await fetchFoodItems();
      realtimeManager.broadcastLocal('menu_updated', { action: 'updated', item: data, foodItems: all });
      return data;
    }
  } catch {
    // Fallback
  }
  const local = localDb.saveFoodItem({ ...item, id });
  realtimeManager.broadcastLocal('menu_updated', { action: 'updated', item: local, foodItems: localDb.getFoodItems() });
  return local;
}

export async function deleteFoodItem(id: string): Promise<void> {
  try {
    await fetch(`/api/food-items/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
  } catch {
    // Fallback
  }
  localDb.removeFoodItem(id);
  realtimeManager.broadcastLocal('menu_updated', { action: 'deleted', id, foodItems: localDb.getFoodItems() });
}

export async function updateFoodCustomizations(
  foodId: string,
  customizationGroups: CustomizationGroup[]
): Promise<FoodItem> {
  try {
    const res = await fetch(`/api/food-items/${foodId}/customizations`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ customizationGroups }),
    });
    if (res.ok) {
      const updated = await res.json();
      localDb.saveFoodItem(updated);
      realtimeManager.broadcastLocal('menu_updated', {
        action: 'updated',
        item: updated,
        foodItems: localDb.getFoodItems(),
      });
      return updated;
    }
  } catch {
    // Fallback
  }
  const current = localDb.getFoodItems().find((f) => f.id === foodId);
  if (!current) throw new Error('Food item not found');
  const updated = localDb.saveFoodItem({ ...current, customizationGroups });
  realtimeManager.broadcastLocal('menu_updated', {
    action: 'updated',
    item: updated,
    foodItems: localDb.getFoodItems(),
  });
  return updated;
}

// 4. Tables & QR
export async function fetchTables(): Promise<RestaurantTable[]> {
  try {
    const res = await fetch('/api/tables');
    if (res.ok) {
      const data = await res.json();
      return data;
    }
  } catch {
    // Fallback
  }
  return localDb.getTables();
}

export interface VerifyTableResponse {
  valid: boolean;
  tableNumber: string;
  tableName: string;
  tableId?: string;
  token?: string;
  sessionToken?: string;
  sessionUrl?: string;
  reason?: string;
  message?: string;
}

export async function verifyTable(
  tableNumber: string,
  token?: string,
  session?: string
): Promise<VerifyTableResponse> {
  try {
    const q = new URLSearchParams({ table: tableNumber });
    if (token) q.append('token', token);
    if (session) q.append('session', session);
    const res = await fetch(`/api/tables/verify?${q.toString()}`);
    if (res.status < 500) {
      return await res.json();
    }
  } catch {
    // Fallback when server unreachable
  }
  return localDb.verifyTableToken(tableNumber, token);
}

export async function createTable(tableNumber: string, capacity: number): Promise<RestaurantTable> {
  try {
    const res = await fetch('/api/tables', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify({ tableNumber, capacity }),
    });
    if (res.ok) {
      const data = await res.json();
      realtimeManager.broadcastLocal('tables_updated', { tables: await fetchTables() });
      return data;
    }
  } catch {
    // Fallback
  }
  const local = localDb.saveTable(tableNumber, capacity);
  realtimeManager.broadcastLocal('tables_updated', { tables: localDb.getTables() });
  return local;
}

export async function updateTable(
  id: string,
  data: Partial<RestaurantTable> & { regenerateToken?: boolean }
): Promise<RestaurantTable> {
  try {
    const res = await fetch(`/api/tables/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(data),
    });
    if (res.ok) {
      const updated = await res.json();
      realtimeManager.broadcastLocal('tables_updated', { tables: await fetchTables() });
      return updated;
    }
  } catch {
    // Fallback
  }
  const tables = localDb.getTables();
  const existing = tables.find((t) => t.id === id);
  if (!existing) throw new Error('Table not found');
  const updated = { ...existing, ...data };
  if (data.regenerateToken) {
    updated.token = `FDY-T${updated.tableNumber}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    updated.qrUrl = `/?table=${updated.tableNumber}&token=${updated.token}`;
  }
  realtimeManager.broadcastLocal('tables_updated', { tables: localDb.getTables() });
  return updated;
}

export async function deleteTable(id: string): Promise<void> {
  try {
    await fetch(`/api/tables/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
  } catch {
    // Fallback
  }
  localDb.removeTable(id);
  realtimeManager.broadcastLocal('tables_updated', { tables: localDb.getTables() });
}

// 5. Orders (Multi-device real-time sync)
export async function createOrder(payload: {
  customerName: string;
  customerPhone: string;
  tableNumber: string;
  tableToken?: string;
  sessionToken?: string;
  tableSessionToken?: string;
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
}): Promise<{ success: boolean; order: Order; whatsappUrl: string; whatsappMessage: string }> {
  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      // Mirror to local store
      const localOrders = localDb.getOrders();
      localOrders.unshift(data.order);
      localStorage.setItem('foody_store_orders', JSON.stringify(localOrders));

      // Broadcast immediately across same-device tabs as well
      realtimeManager.broadcastLocal('order_created', { order: data.order });
      return data;
    } else {
      const err = await res.json().catch(() => ({}));
      const serverErr: any = new Error(err.error || 'Failed to submit order');
      serverErr.isServerValidationError = true;
      throw serverErr;
    }
  } catch (err: any) {
    if (err?.isServerValidationError) {
      throw err;
    }
    console.warn('Backend order call failed, attempting local fallback:', err);
    // Local fallback only when genuinely offline/unreachable
    const result = localDb.createNewOrder(payload);
    realtimeManager.broadcastLocal('order_created', { order: result.order });
    return {
      success: true,
      ...result,
    };
  }
}

export async function fetchOrders(
  status?: string,
  table?: string,
  role?: 'admin' | 'chef' | 'waiter'
): Promise<Order[]> {
  try {
    const query = new URLSearchParams();
    if (status && status !== 'all') query.append('status', status);
    if (table) query.append('table', table);

    const res = await fetch(`/api/orders?${query.toString()}`, {
      headers: getStaffAuthHeaders(role),
    });
    if (res.ok) {
      const orders = await res.json();
      localStorage.setItem('foody_store_orders', JSON.stringify(orders));
      return orders;
    }
  } catch {
    // Fallback
  }
  return localDb.getOrders(status, table);
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  whatsappStatusOrReason?: 'pending' | 'sent' | 'acknowledged' | string,
  cancellationReason?: string,
  role?: 'admin' | 'chef' | 'waiter'
): Promise<Order> {
  const isWhatsappStatus =
    whatsappStatusOrReason === 'pending' ||
    whatsappStatusOrReason === 'sent' ||
    whatsappStatusOrReason === 'acknowledged';

  const finalWhatsappStatus = isWhatsappStatus
    ? (whatsappStatusOrReason as 'pending' | 'sent' | 'acknowledged')
    : undefined;

  const finalCancellationReason =
    cancellationReason || (!isWhatsappStatus && typeof whatsappStatusOrReason === 'string' ? whatsappStatusOrReason : undefined);

  try {
    const res = await fetch(`/api/orders/${orderId}/status`, {
      method: 'PUT',
      headers: getStaffAuthHeaders(role),
      body: JSON.stringify({
        status,
        whatsappStatus: finalWhatsappStatus,
        cancellationReason: finalCancellationReason,
      }),
    });
    if (res.ok) {
      const updatedOrder = await res.json();
      localDb.updateOrderState(orderId, status, finalWhatsappStatus);
      realtimeManager.broadcastLocal('order_status_updated', { order: updatedOrder });
      return updatedOrder;
    }
    const errBody = await res.json().catch(() => ({}));
    const serverErr: any = new Error(errBody.error || `Failed to update order status (${res.status})`);
    serverErr.isServerError = true;
    throw serverErr;
  } catch (err: any) {
    if (err?.isServerError) {
      throw err;
    }
    // Offline fallback only
  }
  const local = localDb.updateOrderState(orderId, status, finalWhatsappStatus);
  realtimeManager.broadcastLocal('order_status_updated', { order: local });
  return local;
}

export async function addKitchenNote(orderId: string, note: string): Promise<Order> {
  const res = await fetch(`/api/orders/${orderId}/notes`, {
    method: 'POST',
    headers: getStaffAuthHeaders(),
    body: JSON.stringify({ note }),
  });
  if (res.ok) {
    const data = await res.json();
    const updatedOrder = data.order || data;
    realtimeManager.broadcastLocal('kitchen_note_added', { order: updatedOrder, note });
    return updatedOrder;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to add kitchen note');
}

export async function confirmOrderToKitchen(
  orderId: string,
  confirmed: boolean = true,
  role?: 'admin' | 'chef' | 'waiter'
): Promise<Order> {
  const res = await fetch(`/api/orders/${orderId}/kitchen-confirm`, {
    method: 'PUT',
    headers: getStaffAuthHeaders(role),
    body: JSON.stringify({ confirmed }),
  });
  if (res.ok) {
    const data = await res.json();
    const updatedOrder = data.order || data;
    realtimeManager.broadcastLocal('order_confirmed_to_kitchen', { order: updatedOrder });
    realtimeManager.broadcastLocal('order_status_updated', { order: updatedOrder });
    return updatedOrder;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to confirm order to kitchen');
}

export async function declineOrderByWaiter(
  orderId: string,
  reason: string
): Promise<Order> {
  const res = await fetch(`/api/orders/${orderId}/waiter-decline`, {
    method: 'POST',
    headers: getStaffAuthHeaders('waiter'),
    body: JSON.stringify({ reason: reason.trim() }),
  });
  if (res.ok) {
    const data = await res.json();
    const updatedOrder = data.order || data;
    realtimeManager.broadcastLocal('order_declined_by_waiter', {
      order: updatedOrder,
      reason: reason.trim(),
    });
    realtimeManager.broadcastLocal('order_status_updated', { order: updatedOrder });
    return updatedOrder;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to decline order');
}

export async function toggleFoodAvailability(foodId: string, isAvailable: boolean): Promise<FoodItem> {
  const res = await fetch(`/api/food-items/${foodId}/availability`, {
    method: 'PUT',
    headers: getStaffAuthHeaders(),
    body: JSON.stringify({ isAvailable }),
  });
  if (res.ok) {
    const updatedItem = await res.json();
    realtimeManager.broadcastLocal('menu_updated', { item: updatedItem });
    return updatedItem;
  }
  throw new Error('Failed to toggle food availability');
}

// 6. Admin Authentication & Stats
export async function adminLogin(
  email: string,
  password: string
): Promise<{ success: boolean; token: string; user: AdminUser }> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (res.ok) {
      const data = await res.json();
      setAuthToken(data.token);
      return data;
    } else {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Invalid credentials');
    }
  } catch (e: any) {
    if (e.message?.includes('Invalid')) throw e;
  }
  // Local fallback
  return localDb.authenticateAdmin(email, password);
}

export function adminLogout() {
  setAuthToken(null);
}

export async function verifyAdminAuth(): Promise<{ authenticated: boolean; user?: AdminUser }> {
  try {
    const token = getAuthToken();
    if (!token) return { authenticated: false };

    const res = await fetch('/api/auth/verify', {
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Fallback
  }
  return localDb.checkAdminAuth();
}

export async function fetchStats(): Promise<DashboardStats> {
  try {
    const res = await fetch('/api/stats', {
      headers: getStaffAuthHeaders(),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // Fallback
  }
  return localDb.getStats();
}

// 7. Chef Authentication & Management
export async function chefLogin(
  usernameOrEmail: string,
  password: string
): Promise<{ success: boolean; token: string; chef: ChefUser }> {
  const res = await fetch('/api/chef/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ usernameOrEmail, password }),
  });
  if (res.ok) {
    const data = await res.json();
    setChefAuthToken(data.token);
    setChefUser(data.chef);
    return data;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Invalid chef credentials');
}

export async function verifyChefAuth(): Promise<{ authenticated: boolean; chef?: ChefUser }> {
  const token = getChefAuthToken();
  if (!token) return { authenticated: false };
  try {
    const res = await fetch('/api/chef/auth/verify', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const data = await res.json();
      if (data.chef) {
        setChefUser(data.chef);
      }
      return data;
    }
  } catch {
    // Fallback to local stored session if available
  }
  const chef = getChefUser();
  if (chef) return { authenticated: true, chef };
  return { authenticated: false };
}

export function chefLogout() {
  setChefAuthToken(null);
  setChefUser(null);
}

export async function fetchChefs(): Promise<ChefUser[]> {
  try {
    const res = await fetch('/api/chefs', {
      headers: getStaffAuthHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        localDb.saveAllChefs(data);
        return data;
      }
    }
  } catch (err) {
    console.warn('Network error fetching chefs, using local cached chefs:', err);
  }
  // Always return stored chefs so chef details NEVER disappear on refresh!
  return localDb.getChefs();
}

export async function createChef(chefData: {
  username: string;
  name: string;
  email: string;
  phone?: string;
  phoneNumber?: string;
  password?: string;
  role?: 'head_chef' | 'line_chef' | 'pastry_chef' | 'chef';
  isAvailable?: boolean;
  availabilityStatus?: 'available' | 'unavailable';
  specialization?: string;
  accountStatus?: 'active' | 'inactive';
}): Promise<ChefUser> {
  const payload = {
    ...chefData,
    phone: chefData.phone || chefData.phoneNumber,
    phoneNumber: chefData.phoneNumber || chefData.phone,
    isAvailable: chefData.isAvailable !== false,
    availabilityStatus: chefData.availabilityStatus || 'available',
  };

  try {
    const res = await fetch('/api/chefs', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const created = await res.json();
      localDb.saveChef(created);
      realtimeManager.broadcastLocal('chef_updated', { chef: created });
      return created;
    }
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to create chef account');
  } catch (err: any) {
    // If backend unreachable, save locally as fallback
    if (err.message && err.message.includes('Failed to fetch')) {
      const localChef = localDb.saveChef(payload);
      return localChef;
    }
    throw err;
  }
}

export async function updateChef(
  id: string,
  chefData: Partial<ChefUser> & { password?: string }
): Promise<ChefUser> {
  try {
    const res = await fetch(`/api/chefs/${id}`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify(chefData),
    });
    if (res.ok) {
      const updated = await res.json();
      localDb.saveChef(updated);
      realtimeManager.broadcastLocal('chef_updated', { chef: updated });
      return updated;
    }
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to update chef account');
  } catch (err: any) {
    if (err.message && err.message.includes('Failed to fetch')) {
      const localUpdated = localDb.saveChef({ id, ...chefData });
      return localUpdated;
    }
    throw err;
  }
}

export async function toggleChefAvailability(
  chefId: string,
  isAvailable: boolean
): Promise<ChefUser> {
  try {
    const res = await fetch(`/api/chefs/${chefId}/availability`, {
      method: 'PUT',
      headers: getStaffAuthHeaders(),
      body: JSON.stringify({
        isAvailable,
        availabilityStatus: isAvailable ? 'available' : 'unavailable',
      }),
    });
    if (res.ok) {
      const data = await res.json();
      const chef = data.chef || data;
      localDb.saveChef(chef);
      realtimeManager.broadcastLocal('chef_updated', { chef });
      return chef;
    }
  } catch {
    // Fallback to updateChef
  }
  return updateChef(chefId, {
    isAvailable,
    availabilityStatus: isAvailable ? 'available' : 'unavailable',
  });
}

export async function deleteChef(id: string): Promise<void> {
  try {
    const res = await fetch(`/api/chefs/${id}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to delete chef');
    }
  } finally {
    localDb.removeChef(id);
  }
}

export async function fetchKitchenActivity(): Promise<KitchenActivityLog[]> {
  try {
    const res = await fetch('/api/kitchen/activity', {
      headers: getStaffAuthHeaders(),
    });
    if (res.ok) {
      const data = await res.json();
      const rawList = Array.isArray(data) ? data : (data.activities || []);
      return rawList.map((e: any) => ({
        id: e.id,
        orderId: e.orderId,
        tableNumber: e.tableNumber,
        action: e.action || `${e.previousStatus || 'None'} → ${e.newStatus || ''}`,
        status: e.status || e.newStatus || '',
        performedByName: e.performedByName || e.changedBy || 'Staff',
        performedByRole: e.performedByRole || e.userRole || 'staff',
        timestamp: e.timestamp,
        details: e.details || e.note || '',
      }));
    }
  } catch {
    // Fallback
  }
  return [];
}

// 8. Admin Serve Order (READY -> COMPLETED)
export async function serveOrder(orderId: string): Promise<Order> {
  const res = await fetch(`/api/orders/${orderId}/serve`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (res.ok) {
    const data = await res.json();
    const updatedOrder = data.order;
    realtimeManager.broadcastLocal('order_served', { order: updatedOrder });
    realtimeManager.broadcastLocal('order_status_updated', { order: updatedOrder });
    return updatedOrder;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to serve order');
}

// 8b. WhatsApp Final Billing
export async function sendWhatsAppBill(orderId: string): Promise<{ success: boolean; customerWhatsAppUrl: string; finalBillText: string; order: Order }> {
  const res = await fetch(`/api/orders/${orderId}/send-whatsapp-bill`, {
    method: 'POST',
    headers: getAuthHeaders(),
  });
  if (res.ok) {
    const data = await res.json();
    realtimeManager.broadcastLocal('order_status_updated', { order: data.order });
    return data;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to send WhatsApp bill');
}

export async function updateOrderBillingStatus(orderId: string, status: WhatsAppBillingStatus): Promise<Order> {
  const res = await fetch(`/api/orders/${orderId}/billing-status`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify({ status }),
  });
  if (res.ok) {
    const data = await res.json();
    realtimeManager.broadcastLocal('order_status_updated', { order: data.order });
    return data.order;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to update billing status');
}

// 9. Real-Time Customer Live Tracking
export async function fetchOrderTrack(tokenOrId: string): Promise<Order> {
  const res = await fetch(`/api/orders/track/${encodeURIComponent(tokenOrId)}`);
  if (res.ok) {
    return await res.json();
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Order tracking not found');
}

export async function submitOrderFeedback(
  orderIdOrToken: string,
  payload: { rating: number; comment: string; tags?: string[] }
): Promise<Order> {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderIdOrToken)}/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    const data = await res.json();
    const updated = data.order || data;
    realtimeManager.broadcastLocal('feedback_submitted', { order: updated });
    realtimeManager.broadcastLocal('order_status_updated', { order: updated });
    return updated;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to submit feedback');
}

// 10. Admin Reassign Order to Chef
export async function reassignChef(orderId: string, newChefId: string): Promise<Order> {
  const res = await fetch(`/api/admin/orders/${orderId}/reassign-chef`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ newChefId }),
  });
  if (res.ok) {
    const data = await res.json();
    return data.order;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to reassign chef');
}

// 11. Reset Chef Password
export async function resetChefPassword(
  chefId: string,
  newPassword: string
): Promise<{ success: boolean; message: string }> {
  const res = await fetch(`/api/chefs/${chefId}/reset-password`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ newPassword }),
  });
  if (res.ok) {
    return await res.json();
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to reset chef password');
}

// 12. Test Orders Management (Section 11)
export async function fetchTestOrders(): Promise<{ testOrders: Order[]; count: number }> {
  const res = await fetch('/api/admin/orders/test-orders', {
    headers: getAuthHeaders(),
  });
  if (res.ok) {
    return await res.json();
  }
  return { testOrders: [], count: 0 };
}

export async function deleteTestOrders(
  orderIds?: string[]
): Promise<{ success: boolean; deletedCount: number; remainingOrders: number }> {
  const res = await fetch('/api/admin/orders/delete-test-orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ orderIds }),
  });
  if (res.ok) {
    return await res.json();
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to delete test orders');
}

// 13. Commercial Payments, Receipts & Refunds
export async function recordOrderPayment(
  orderId: string,
  paymentMethod: PaymentMethod = 'cash',
  amount?: number,
  cashierName?: string
): Promise<{ success: boolean; order: Order; receipt: Receipt }> {
  const res = await fetch(`/api/orders/${orderId}/pay`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getStaffAuthHeaders(),
    },
    body: JSON.stringify({ paymentMethod, amount, cashierName }),
  });
  if (res.ok) {
    const data = await res.json();
    return data;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to record payment');
}

export async function refundOrderPayment(
  orderId: string,
  refundAmount: number,
  refundReason: string,
  refundMethod: PaymentMethod | 'original' = 'original',
  notes?: string
): Promise<{ success: boolean; order: Order; refund: RefundRecord }> {
  const res = await fetch(`/api/orders/${orderId}/refund`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ refundAmount, refundReason, refundMethod, notes }),
  });
  if (res.ok) {
    const data = await res.json();
    return data;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to process refund');
}

export async function fetchReceipts(): Promise<Receipt[]> {
  try {
    const res = await fetch('/api/receipts');
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // ignore
  }
  return [];
}

export async function fetchReceipt(orderId: string): Promise<Receipt | null> {
  try {
    const res = await fetch(`/api/receipts/${orderId}`);
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // ignore
  }
  return null;
}

export async function fetchRefunds(): Promise<RefundRecord[]> {
  try {
    const res = await fetch('/api/refunds', {
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // ignore
  }
  return [];
}

// 14. Table Reservations with Food Preorders
export async function fetchReservations(): Promise<TableReservation[]> {
  try {
    const res = await fetch('/api/reservations');
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // ignore
  }
  return [];
}

export async function fetchReservationAvailability(
  date: string,
  time: string,
  guestCount: number
): Promise<ReservationAvailabilityResponse | null> {
  try {
    const q = new URLSearchParams({
      date,
      time,
      guestCount: String(guestCount || 2),
    });
    const res = await fetch(`/api/reservations/availability?${q.toString()}`);
    if (res.ok) {
      return await res.json();
    }
  } catch {
    // ignore
  }
  return null;
}

export async function createReservation(
  data: Partial<TableReservation>
): Promise<{ success: boolean; reservation: TableReservation }> {
  const res = await fetch('/api/reservations', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });
  if (res.ok) {
    return await res.json();
  }
  const err = await res.json().catch(() => ({}));
  const error: any = new Error(err.error || 'Failed to create reservation');
  if (err.suggestedTables) {
    error.suggestedTables = err.suggestedTables;
  }
  throw error;
}

export async function updateReservationStatus(
  id: string,
  status: string,
  tableNumber?: string,
  tableId?: string
): Promise<{ success: boolean; reservation: TableReservation }> {
  const res = await fetch(`/api/reservations/${id}/status`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeaders(),
    },
    body: JSON.stringify({ status, tableNumber, tableId }),
  });
  if (res.ok) {
    return await res.json();
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to update reservation');
}

export async function deleteReservation(id: string): Promise<void> {
  const res = await fetch(`/api/reservations/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to cancel reservation');
  }
}

// 15. Customer Portal & Loyalty
export async function fetchCustomerPortal(phone: string): Promise<{
  customerPhone: string;
  customerName: string;
  loyalty: LoyaltyAccount;
  orders: Order[];
  receipts: Receipt[];
  reservations: TableReservation[];
}> {
  const res = await fetch(`/api/customer/portal?phone=${encodeURIComponent(phone)}`);
  if (res.ok) {
    return await res.json();
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to load customer profile');
}

// 16. Waiter Authentication & Serving Task Management
export async function waiterLogin(username: string, password: string): Promise<{
  success: boolean;
  token: string;
  waiter: WaiterUser;
}> {
  const res = await fetch('/api/waiter/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  if (res.ok) {
    const data = await res.json();
    setWaiterAuthToken(data.token);
    setWaiterUser(data.waiter);
    return data;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to login as waiter');
}

export async function verifyWaiterAuth(): Promise<{
  authenticated: boolean;
  waiter?: WaiterUser;
}> {
  const token = getWaiterAuthToken();
  if (!token) return { authenticated: false };

  try {
    const res = await fetch('/api/waiter/auth/verify', {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (res.ok) {
      const data = await res.json();
      if (data.authenticated && data.waiter) {
        setWaiterUser(data.waiter);
        return data;
      }
    }
  } catch {
    // offline / error
  }
  return { authenticated: false };
}

export async function waiterLogout(): Promise<void> {
  const token = getWaiterAuthToken();
  if (token) {
    fetch('/api/waiter/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {});
  }
  setWaiterAuthToken(null);
  setWaiterUser(null);
}

export async function toggleWaiterAvailability(
  status?: 'available' | 'busy' | 'offline',
  isAvailable?: boolean
): Promise<WaiterUser> {
  const token = getWaiterAuthToken();
  const res = await fetch('/api/waiter/availability', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status, isAvailable }),
  });
  if (res.ok) {
    const data = await res.json();
    setWaiterUser(data.waiter);
    return data.waiter;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to update waiter availability');
}

export async function fetchWaiterOrders(): Promise<{
  pendingConfirmOrders?: Order[];
  readyOrders: Order[];
  confirmedActiveOrders?: Order[];
  myAssignedOrders: Order[];
  myServedOrders: Order[];
  completedOrders?: Order[];
}> {
  const res = await fetch('/api/waiter/orders', {
    headers: getStaffAuthHeaders('waiter'),
  });
  if (res.ok) {
    return await res.json();
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to fetch waiter tasks');
}

export async function markOrderServed(orderId: string): Promise<Order> {
  const res = await fetch(`/api/orders/${orderId}/serve`, {
    method: 'POST',
    headers: getStaffAuthHeaders('waiter'),
  });
  if (res.ok) {
    const data = await res.json();
    const updatedOrder = data.order;
    realtimeManager.broadcastLocal('order_served', { order: updatedOrder });
    realtimeManager.broadcastLocal('order_status_updated', { order: updatedOrder });
    return updatedOrder;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to mark order as served');
}

export async function assignWaiterToOrder(orderId: string, waiterId: string): Promise<Order> {
  const res = await fetch(`/api/orders/${orderId}/assign-waiter`, {
    method: 'POST',
    headers: getStaffAuthHeaders(),
    body: JSON.stringify({ waiterId }),
  });
  if (res.ok) {
    const data = await res.json();
    return data.order;
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to assign waiter');
}

export async function fetchWaiters(): Promise<WaiterUser[]> {
  const res = await fetch('/api/waiters', {
    headers: getStaffAuthHeaders(),
  });
  if (res.ok) {
    return await res.json();
  }
  return [];
}

export async function createWaiter(waiter: Partial<WaiterUser> & { password?: string }): Promise<WaiterUser> {
  const res = await fetch('/api/waiters', {
    method: 'POST',
    headers: getAuthHeaders(),
    body: JSON.stringify(waiter),
  });
  if (res.ok) {
    return await res.json();
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to create waiter account');
}

export async function updateWaiter(id: string, waiter: Partial<WaiterUser> & { password?: string }): Promise<WaiterUser> {
  const res = await fetch(`/api/waiters/${id}`, {
    method: 'PUT',
    headers: getAuthHeaders(),
    body: JSON.stringify(waiter),
  });
  if (res.ok) {
    return await res.json();
  }
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || 'Failed to update waiter');
}

export async function deleteWaiter(id: string): Promise<void> {
  const res = await fetch(`/api/waiters/${id}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to delete waiter');
  }
}

