import { Order, FoodItem, Category, RestaurantTable, RestaurantSettings, DashboardStats, ChefUser } from '../types/foody';

export type RealtimeEventType =
  | 'connected'
  | 'order_created'
  | 'order_confirmed_to_kitchen'
  | 'order_declined_by_waiter'
  | 'order_status_updated'
  | 'kitchen_order_ready'
  | 'kitchen_order_accepted'
  | 'order_served'
  | 'orders_updated'
  | 'kitchen_note_added'
  | 'menu_updated'
  | 'categories_updated'
  | 'tables_updated'
  | 'settings_updated'
  | 'chef_updated'
  | 'payment_updated'
  | 'receipt_created'
  | 'refund_processed'
  | 'reservation_created'
  | 'reservation_updated'
  | 'feedback_submitted'
  | 'waiter_assigned'
  | 'waiters_updated'
  | 'waiter_updated';

export interface RealtimePayloadMap {
  connected: { status: string; version?: number; time: string };
  order_created: { order: Order; stats?: DashboardStats };
  order_confirmed_to_kitchen: { order: Order; confirmedBy?: string; stats?: DashboardStats };
  order_declined_by_waiter: { order: Order; reason?: string; declinedBy?: string; stats?: DashboardStats };
  order_status_updated: { order: Order; stats?: DashboardStats };
  kitchen_order_ready: { order: Order; chefName?: string; time?: string };
  kitchen_order_accepted: { order: Order; chefId?: string; chefName?: string; time?: string };
  order_served: { order: Order; orderId?: string };
  orders_updated: { count?: number; digest?: string };
  kitchen_note_added: { order?: Order; orderId?: string; note?: any };
  menu_updated: { action?: string; item?: FoodItem; foodItems: FoodItem[] };
  categories_updated: { categories: Category[] };
  tables_updated: { tables: RestaurantTable[] };
  settings_updated: { settings: RestaurantSettings };
  chef_updated: { chef?: ChefUser; chefs?: ChefUser[] };
  payment_updated: { order: Order };
  receipt_created: { receipt: any };
  refund_processed: { order: Order; refund: any };
  reservation_created: { reservation: any };
  reservation_updated: { reservation: any };
  feedback_submitted: { order: Order };
}

type RealtimeListener = (event: { type: RealtimeEventType; data: any }) => void;

class RealtimeSyncManager {
  private eventSource: EventSource | null = null;
  private listeners: Set<RealtimeListener> = new Set();
  private broadcastChannel: BroadcastChannel | null = null;
  private isConnected = false;
  private reconnectTimer: any = null;
  private pollTimer: any = null;
  private isStarted = false;
  private lastSettingsJson = '';
  private lastMenuJson = '';
  private lastCategoriesJson = '';
  private lastTablesJson = '';
  private lastSyncVersion = 0;
  private lastOrdersDigest = '';
  private lastReservationsDigest = '';
  private lastChefsDigest = '';
  private lastWaitersDigest = '';

  constructor() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        this.broadcastChannel = new BroadcastChannel('foody_realtime_sync');
        this.broadcastChannel.onmessage = (event) => {
          if (event.data && event.data.type) {
            this.dispatchToListeners(event.data.type, event.data.data);
          }
        };
      } catch (e) {
        console.warn('BroadcastChannel not supported in this context', e);
      }
    }
  }

  public start() {
    if (this.isStarted || typeof window === 'undefined') return;
    this.isStarted = true;
    this.connectSSE();
    this.startPollingFallback();
  }

  private connectSSE() {
    if (typeof window === 'undefined') return;
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }

    try {
      this.eventSource = new EventSource('/api/realtime/stream');

      this.eventSource.onopen = () => {
        this.isConnected = true;
      };

      const registerSseEvent = (eventType: RealtimeEventType) => {
        if (!this.eventSource) return;
        this.eventSource.addEventListener(eventType, (e: MessageEvent) => {
          try {
            const data = JSON.parse(e.data);
            const ver = Number(data?.syncVersion ?? data?.version);
            if (!isNaN(ver) && ver > this.lastSyncVersion) {
              this.lastSyncVersion = ver;
            }
            this.dispatchToListeners(eventType, data);
          } catch {}
        });
      };

      const sseEvents: RealtimeEventType[] = [
        'connected',
        'order_created',
        'order_confirmed_to_kitchen',
        'order_declined_by_waiter',
        'order_status_updated',
        'kitchen_order_ready',
        'kitchen_order_accepted',
        'order_served',
        'orders_updated',
        'kitchen_note_added',
        'menu_updated',
        'categories_updated',
        'tables_updated',
        'settings_updated',
        'chef_updated',
        'payment_updated',
        'receipt_created',
        'refund_processed',
        'reservation_created',
        'reservation_updated',
        'feedback_submitted',
        'waiter_assigned',
        'waiters_updated',
        'waiter_updated',
      ];
      sseEvents.forEach(registerSseEvent);

      this.eventSource.onerror = () => {
        this.isConnected = false;
        if (this.eventSource) {
          this.eventSource.close();
          this.eventSource = null;
        }
        // Auto-reconnect in 3 seconds
        if (!this.reconnectTimer) {
          this.reconnectTimer = setTimeout(() => {
            this.reconnectTimer = null;
            this.connectSSE();
          }, 3000);
        }
      };
    } catch (err) {
      console.warn('Realtime SSE init failed, will rely on polling fallback:', err);
    }
  }

  // Versioned lightweight polling fallback so devices always stay synchronized smoothly at scale
  private startPollingFallback() {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = setInterval(async () => {
      try {
        const res = await fetch(`/api/realtime/sync?v=${this.lastSyncVersion}`, {
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (res.ok) {
          const data = await res.json();
          if (!data || data.unchanged) {
            return;
          }
          if (typeof data.version === 'number') {
            this.lastSyncVersion = data.version;
          }

          if (data.ordersDigest && data.ordersDigest !== this.lastOrdersDigest) {
            const hadPrev = this.lastOrdersDigest !== '';
            this.lastOrdersDigest = data.ordersDigest;
            if (hadPrev) {
              this.dispatchToListeners('orders_updated', { digest: data.ordersDigest });
            }
          }
          if (data.reservationsDigest && data.reservationsDigest !== this.lastReservationsDigest) {
            const hadPrev = this.lastReservationsDigest !== '';
            this.lastReservationsDigest = data.reservationsDigest;
            if (hadPrev) {
              this.dispatchToListeners('reservation_updated', { digest: data.reservationsDigest });
            }
          }
          if (data.chefsDigest && data.chefsDigest !== this.lastChefsDigest) {
            const hadPrev = this.lastChefsDigest !== '';
            this.lastChefsDigest = data.chefsDigest;
            if (hadPrev) {
              this.dispatchToListeners('chef_updated', { digest: data.chefsDigest });
            }
          }
          if (data.waitersDigest && data.waitersDigest !== this.lastWaitersDigest) {
            const hadPrev = this.lastWaitersDigest !== '';
            this.lastWaitersDigest = data.waitersDigest;
            if (hadPrev) {
              this.dispatchToListeners('waiters_updated', { digest: data.waitersDigest });
            }
          }

          if (data.settings) {
            const str = JSON.stringify(data.settings);
            if (str !== this.lastSettingsJson) {
              const hadPrev = this.lastSettingsJson !== '';
              this.lastSettingsJson = str;
              if (hadPrev) {
                this.dispatchToListeners('settings_updated', { settings: data.settings });
              }
            }
          }
          if (data.foodItems && Array.isArray(data.foodItems)) {
            const str = JSON.stringify(data.foodItems);
            if (str !== this.lastMenuJson) {
              const hadPrev = this.lastMenuJson !== '';
              this.lastMenuJson = str;
              if (hadPrev) {
                this.dispatchToListeners('menu_updated', { foodItems: data.foodItems });
              }
            }
          }
          if (data.categories && Array.isArray(data.categories)) {
            const str = JSON.stringify(data.categories);
            if (str !== this.lastCategoriesJson) {
              const hadPrev = this.lastCategoriesJson !== '';
              this.lastCategoriesJson = str;
              if (hadPrev) {
                this.dispatchToListeners('categories_updated', { categories: data.categories });
              }
            }
          }
          if (data.tables && Array.isArray(data.tables)) {
            const str = JSON.stringify(data.tables);
            if (str !== this.lastTablesJson) {
              const hadPrev = this.lastTablesJson !== '';
              this.lastTablesJson = str;
              if (hadPrev) {
                this.dispatchToListeners('tables_updated', { tables: data.tables });
              }
            }
          }
        }
      } catch {
        // Silent catch for temporary offline
      }
    }, 3500);
  }

  public subscribe(
    listenerOrType: RealtimeListener | RealtimeEventType,
    maybeHandler?: (data: any) => void
  ): () => void {
    if (typeof listenerOrType === 'function') {
      const listener = listenerOrType;
      this.listeners.add(listener);
      this.start();
      return () => {
        this.listeners.delete(listener);
      };
    } else {
      const targetType = listenerOrType;
      const handler = maybeHandler!;
      const wrapper: RealtimeListener = (event) => {
        if (event.type === targetType) {
          handler(event.data);
        }
      };
      this.listeners.add(wrapper);
      this.start();
      return () => {
        this.listeners.delete(wrapper);
      };
    }
  }

  public broadcastLocal(type: RealtimeEventType, data: any) {
    // Notify local listeners
    this.dispatchToListeners(type, data);
    // Broadcast across other tabs on the same device
    if (this.broadcastChannel) {
      try {
        this.broadcastChannel.postMessage({ type, data });
      } catch {}
    }
  }

  private dispatchToListeners(type: RealtimeEventType, data: any) {
    this.listeners.forEach((listener) => {
      try {
        listener({ type, data });
      } catch (err) {
        console.error('Error in realtime listener:', err);
      }
    });
  }

  public isLive(): boolean {
    return this.isConnected;
  }
}

export const realtimeManager = new RealtimeSyncManager();

// Synthesized gentle notification chime for admin when a new order arrives
export function playOrderNotificationSound() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    // Arpeggio chime: 587Hz (D5) -> 880Hz (A5)
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880.0, now + 0.15);

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.25, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.5);
  } catch {
    // Audio may be blocked by browser policy until user interacts
  }
}
