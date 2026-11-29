import React, { useState, useEffect, useRef } from 'react';
import {
  UtensilsCrossed,
  LogOut,
  Bell,
  BellOff,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search,
  Timer,
  Home,
  Check,
  Sparkles,
  RefreshCw,
  UserCheck,
  Coffee,
  Send,
  Banknote,
  CreditCard,
  Building,
  Phone,
  Flame,
  XCircle,
  X,
  AlertTriangle,
} from 'lucide-react';
import { Order, WaiterUser } from '../types/foody';
import {
  confirmOrderToKitchen,
  declineOrderByWaiter,
  fetchWaiterOrders,
  markOrderServed,
  toggleWaiterAvailability,
  waiterLogout,
} from '../api/client';
import { realtimeManager } from '../services/realtime';

interface WaiterDashboardProps {
  currentWaiter: WaiterUser;
  onLogout: () => void;
  onNavigateCustomerMenu?: () => void;
}

// Audio chime for Waiter Station when new customer order arrives or food is Ready
function playFoodReadyChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;

    // Harmonious high dual bell
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(659.25, now); // E5
    gain1.gain.setValueAtTime(0.25, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.5);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(987.77, now + 0.15); // B5
    gain2.gain.setValueAtTime(0.28, now + 0.15);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.15);
    osc2.stop(now + 0.8);
  } catch (err) {
    console.warn('Could not play audio notification:', err);
  }
}

export const WaiterDashboard: React.FC<WaiterDashboardProps> = ({
  currentWaiter,
  onLogout,
  onNavigateCustomerMenu,
}) => {
  const [pendingConfirmOrders, setPendingConfirmOrders] = useState<Order[]>([]);
  const [readyOrders, setReadyOrders] = useState<Order[]>([]);
  const [confirmedActiveOrders, setConfirmedActiveOrders] = useState<Order[]>([]);
  const [myAssignedOrders, setMyAssignedOrders] = useState<Order[]>([]);
  const [myServedOrders, setMyServedOrders] = useState<Order[]>([]);
  const [completedOrders, setCompletedOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'confirm' | 'ready' | 'history'>('confirm');
  const [taskFilter, setTaskFilter] = useState<'all' | 'assigned_to_me'>('all');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'mine'>('all');

  const initialTabSelectedRef = useRef(false);

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    return localStorage.getItem('foody_waiter_sound') !== 'false';
  });

  // Availability status
  const [status, setStatus] = useState<'available' | 'busy' | 'offline'>(
    currentWaiter.status || 'available'
  );
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Action loading state maps (non-blocking spinners per order)
  const [confirmLoadingIds, setConfirmLoadingIds] = useState<Record<string, boolean>>({});
  const [servingLoadingIds, setServingLoadingIds] = useState<Record<string, boolean>>({});

  // Decline Order Modal state
  const [decliningOrder, setDecliningOrder] = useState<Order | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [declineError, setDeclineError] = useState<string | null>(null);
  const [declineSubmitting, setDeclineSubmitting] = useState(false);

  const WAITER_DECLINE_PRESETS = [
    'Customer not at table',
    'Table empty — guest left',
    'Customer requested to cancel',
    'Duplicate or accidental order',
  ];

  // Toast
  const [toast, setToast] = useState<{ id: string; message: string; type: 'success' | 'info' | 'error' } | null>(null);

  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4000);
  };

  // Live Clock
  const [currentTime, setCurrentTime] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Persist sound state
  useEffect(() => {
    localStorage.setItem('foody_waiter_sound', soundEnabled ? 'true' : 'false');
  }, [soundEnabled]);

  // Load waiter tasks
  const loadData = async () => {
    try {
      const data = await fetchWaiterOrders();
      const pending = data.pendingConfirmOrders || [];
      const ready = data.readyOrders || [];
      setPendingConfirmOrders(pending);
      setReadyOrders(ready);
      setConfirmedActiveOrders(data.confirmedActiveOrders || []);
      setMyAssignedOrders(data.myAssignedOrders || []);
      const myServed = data.myServedOrders || [];
      setMyServedOrders(myServed);
      setCompletedOrders(data.completedOrders || myServed);

      if (!initialTabSelectedRef.current) {
        initialTabSelectedRef.current = true;
        if (pending.length === 0 && ready.length > 0) {
          setActiveTab('ready');
        }
      }
    } catch (err) {
      console.error('Failed to load waiter tasks:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();

    const unsubscribe = realtimeManager.subscribe((event) => {
      if (event.type === 'order_created') {
        const newOrder = event.data?.order as Order;
        if (
          newOrder &&
          newOrder.status === 'New' &&
          newOrder.kitchenConfirmed !== true &&
          newOrder.orderType !== 'Takeaway'
        ) {
          setPendingConfirmOrders((prev) => {
            if (prev.some((o) => o.id === newOrder.id)) return prev;
            return [newOrder, ...prev];
          });
          if (soundEnabled) {
            playFoodReadyChime();
          }
          showToast(`New order #${newOrder.id} (${newOrder.tableNumber}) awaiting confirmation!`, 'info');
        }
      } else if (event.type === 'order_confirmed_to_kitchen') {
        const confirmedOrder = event.data?.order as Order;
        if (confirmedOrder) {
          setPendingConfirmOrders((prev) => prev.filter((o) => o.id !== confirmedOrder.id));
          setConfirmedActiveOrders((prev) => {
            if (prev.some((o) => o.id === confirmedOrder.id)) {
              return prev.map((o) => (o.id === confirmedOrder.id ? confirmedOrder : o));
            }
            return [confirmedOrder, ...prev];
          });
        }
      } else if (event.type === 'order_status_updated') {
        const updated = event.data?.order as Order;
        if (updated) {
          if (
            updated.status === 'New' &&
            updated.kitchenConfirmed !== true &&
            updated.orderType !== 'Takeaway'
          ) {
            setPendingConfirmOrders((prev) => {
              const exists = prev.some((o) => o.id === updated.id);
              return exists ? prev.map((o) => (o.id === updated.id ? updated : o)) : [updated, ...prev];
            });
          } else {
            setPendingConfirmOrders((prev) => prev.filter((o) => o.id !== updated.id));
          }

          if (updated.status === 'Ready') {
            setReadyOrders((prev) => {
              const exists = prev.some((o) => o.id === updated.id);
              if (exists) {
                return prev.map((o) => (o.id === updated.id ? updated : o));
              }
              return [updated, ...prev];
            });
            setConfirmedActiveOrders((prev) => prev.filter((o) => o.id !== updated.id));
            if (soundEnabled) {
              playFoodReadyChime();
            }
            showToast(`${updated.tableNumber} Food is READY for serving!`, 'info');
          } else {
            setReadyOrders((prev) => prev.filter((o) => o.id !== updated.id));
            if (updated.kitchenConfirmed && updated.status !== 'Completed' && updated.status !== 'Cancelled') {
              setConfirmedActiveOrders((prev) => {
                const exists = prev.some((o) => o.id === updated.id);
                return exists ? prev.map((o) => (o.id === updated.id ? updated : o)) : [updated, ...prev];
              });
            } else {
              setConfirmedActiveOrders((prev) => prev.filter((o) => o.id !== updated.id));
            }
            if (updated.status === 'Completed') {
              setCompletedOrders((prev) => [updated, ...prev.filter((o) => o.id !== updated.id)]);
              if (updated.assignedWaiterId === currentWaiter.id) {
                setMyServedOrders((prev) => [updated, ...prev.filter((o) => o.id !== updated.id)]);
              }
            }
          }
        }
      } else if (event.type === 'order_served') {
        const servedOrder = event.data?.order as Order | undefined;
        if (servedOrder) {
          setPendingConfirmOrders((prev) => prev.filter((o) => o.id !== servedOrder.id));
          setReadyOrders((prev) => prev.filter((o) => o.id !== servedOrder.id));
          setConfirmedActiveOrders((prev) => prev.filter((o) => o.id !== servedOrder.id));
          setCompletedOrders((prev) => [servedOrder, ...prev.filter((o) => o.id !== servedOrder.id)]);
          if (servedOrder.assignedWaiterId === currentWaiter.id) {
            setMyServedOrders((prev) => [servedOrder, ...prev.filter((o) => o.id !== servedOrder.id)]);
          }
        }
        loadData();
      } else if (event.type === 'order_declined_by_waiter') {
        const declined = event.data?.order as Order | undefined;
        if (declined) {
          setPendingConfirmOrders((prev) => prev.filter((o) => o.id !== declined.id));
          setConfirmedActiveOrders((prev) => prev.filter((o) => o.id !== declined.id));
          setCompletedOrders((prev) => [declined, ...prev.filter((o) => o.id !== declined.id)]);
        }
      } else if (
        event.type === 'waiter_assigned' ||
        event.type === 'orders_updated' ||
        event.type === 'payment_updated'
      ) {
        loadData();
      }
    });

    return () => {
      unsubscribe();
    };
  }, [soundEnabled, currentWaiter.id]);

  // Handle Accept Order & Dispatch to Kitchen
  const handleConfirmToKitchen = async (order: Order) => {
    if (confirmLoadingIds[order.id]) return;

    setConfirmLoadingIds((prev) => ({ ...prev, [order.id]: true }));
    try {
      const updated = await confirmOrderToKitchen(order.id, true, 'waiter');
      setPendingConfirmOrders((prev) => prev.filter((o) => o.id !== order.id));
      setConfirmedActiveOrders((prev) => [updated, ...prev.filter((o) => o.id !== order.id)]);
      showToast(`Order #${order.id} accepted & sent to Kitchen!`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to accept order to kitchen', 'error');
    } finally {
      setConfirmLoadingIds((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
    }
  };

  // Open Decline Modal
  const handleOpenDeclineModal = (order: Order) => {
    setDecliningOrder(order);
    setDeclineReason('');
    setDeclineError(null);
  };

  // Submit Decline Order with Valid Reason
  const handleSubmitDecline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decliningOrder || declineSubmitting) return;

    const cleanReason = declineReason.trim();
    if (cleanReason.length < 3) {
      setDeclineError('Please select or enter a valid reason (at least 3 characters).');
      return;
    }

    setDeclineError(null);
    setDeclineSubmitting(true);
    try {
      const updated = await declineOrderByWaiter(decliningOrder.id, cleanReason);
      setPendingConfirmOrders((prev) => prev.filter((o) => o.id !== decliningOrder.id));
      setCompletedOrders((prev) => [updated, ...prev.filter((o) => o.id !== updated.id)]);
      showToast(`Order #${decliningOrder.id} declined: "${cleanReason}"`, 'info');
      setDecliningOrder(null);
      setDeclineReason('');
    } catch (err: any) {
      setDeclineError(err.message || 'Failed to decline order. Please try again.');
    } finally {
      setDeclineSubmitting(false);
    }
  };

  // Handle Mark as Served
  const handleMarkServed = async (order: Order) => {
    if (servingLoadingIds[order.id]) return;

    setServingLoadingIds((prev) => ({ ...prev, [order.id]: true }));
    try {
      const updated = await markOrderServed(order.id);
      setReadyOrders((prev) => prev.filter((o) => o.id !== order.id));
      setCompletedOrders((prev) => [updated, ...prev.filter((o) => o.id !== order.id)]);
      setMyServedOrders((prev) => [updated, ...prev.filter((o) => o.id !== order.id)]);
      showToast(`Order #${order.id} served (${order.tableNumber})! Order completed.`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to mark order as served', 'error');
    } finally {
      setServingLoadingIds((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
    }
  };

  // Handle availability toggle
  const handleToggleStatus = async () => {
    if (updatingStatus) return;
    const nextStatus = status === 'available' ? 'busy' : status === 'busy' ? 'offline' : 'available';
    setUpdatingStatus(true);
    try {
      await toggleWaiterAvailability(nextStatus, nextStatus !== 'offline');
      setStatus(nextStatus);
      showToast(`Status updated to: ${nextStatus.toUpperCase()}`, 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to update status', 'error');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const matchesSearch = (order: Order) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      order.id.toLowerCase().includes(q) ||
      order.tableNumber.toLowerCase().includes(q) ||
      order.customerName.toLowerCase().includes(q) ||
      (order.customerPhone || '').toLowerCase().includes(q) ||
      order.items.some((i) => i.name.toLowerCase().includes(q))
    );
  };

  const filteredPendingConfirm = pendingConfirmOrders.filter(matchesSearch);

  // Filtered ready orders
  const displayOrders = readyOrders.filter((order) => {
    if (taskFilter === 'assigned_to_me' && order.assignedWaiterId !== currentWaiter.id) {
      return false;
    }
    return matchesSearch(order);
  });

  const renderPaymentBadge = (order: Order) => {
    const method = order.paymentMethod || 'cash';
    if (method === 'card') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
          <CreditCard className="w-3 h-3" /> Card
        </span>
      );
    }
    if (method === 'bank_transfer') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-800 border border-purple-200">
          <Building className="w-3 h-3" /> Bank Transfer
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
        <Banknote className="w-3 h-3" /> Cash
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-850 flex flex-col font-sans">
      {/* 1. TOAST NOTIFICATION */}
      {toast && (
        <div className="fixed top-4 right-4 z-50 max-w-md animate-in fade-in slide-in-from-top-4 duration-300">
          <div
            className={`p-3.5 rounded-2xl shadow-xl border flex items-center gap-3 ${
              toast.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-700'
                : toast.type === 'error'
                ? 'bg-rose-900 text-white border-rose-700'
                : 'bg-stone-900 text-white border-stone-700'
            }`}
          >
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : toast.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
            ) : (
              <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
            )}
            <p className="text-xs font-semibold leading-snug">{toast.message}</p>
          </div>
        </div>
      )}

      {/* 2. TOP APP BAR */}
      <header className="bg-stone-900 text-white border-b border-stone-800 sticky top-0 z-40 shadow-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-3">
          {/* Brand & Waiter Badge */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center font-black shadow-xs shrink-0">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-black text-lg tracking-tight text-white leading-tight">
                  FOODY Waiter Station
                </span>
                <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  Floor Service
                </span>
              </div>
              <p className="text-xs text-stone-400 flex items-center gap-2">
                <span>Serving Staff:</span>
                <span className="text-white font-bold">{currentWaiter.name}</span>
                <span className="text-stone-500">•</span>
                <span className="text-stone-400 font-mono">@{currentWaiter.username}</span>
              </p>
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Live Clock */}
            <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-800/80 border border-stone-700 text-xs font-mono font-bold text-amber-400">
              <Clock className="w-3.5 h-3.5" />
              <span>{currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
            </div>

            {/* Waiter Status Toggle */}
            <button
              onClick={handleToggleStatus}
              disabled={updatingStatus}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border cursor-pointer ${
                status === 'available'
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/30'
                  : status === 'busy'
                  ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 hover:bg-amber-500/30'
                  : 'bg-stone-800 text-stone-400 border-stone-700 hover:bg-stone-750'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  status === 'available'
                    ? 'bg-emerald-400 animate-pulse'
                    : status === 'busy'
                    ? 'bg-amber-400'
                    : 'bg-stone-500'
                }`}
              />
              <span className="capitalize">{status}</span>
            </button>

            {/* Sound Chime Toggle */}
            <button
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playFoodReadyChime();
              }}
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                soundEnabled
                  ? 'bg-stone-800 hover:bg-stone-750 text-amber-400 border-stone-700'
                  : 'bg-stone-850 hover:bg-stone-800 text-stone-500 border-stone-800'
              }`}
              title={soundEnabled ? 'Chime sound is active' : 'Chime is muted'}
            >
              {soundEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
            </button>

            {/* Customer Menu Link */}
            {onNavigateCustomerMenu && (
              <button
                onClick={onNavigateCustomerMenu}
                className="hidden lg:flex items-center gap-1.5 text-xs font-bold text-stone-300 hover:text-white px-3 py-1.5 rounded-xl bg-stone-800 hover:bg-stone-750 border border-stone-700 cursor-pointer transition-colors"
              >
                <Home className="w-3.5 h-3.5" />
                <span>Customer Menu</span>
              </button>
            )}

            {/* Logout */}
            <button
              onClick={() => {
                waiterLogout();
                onLogout();
              }}
              className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/30 transition-colors cursor-pointer"
              title="Logout from Waiter Station"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Strip */}
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2 border-t border-stone-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setActiveTab('confirm')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'confirm'
                  ? 'bg-amber-500 text-stone-950 font-black shadow-xs'
                  : 'bg-stone-800 text-stone-300 hover:text-white hover:bg-stone-750 border border-stone-700'
              }`}
            >
              {pendingConfirmOrders.length > 0 && (
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping inline-block" />
              )}
              <Send className="w-3.5 h-3.5" />
              <span>Confirm Orders</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'confirm'
                    ? 'bg-stone-950 text-amber-400'
                    : pendingConfirmOrders.length > 0
                    ? 'bg-rose-600 text-white'
                    : 'bg-stone-700 text-white'
                }`}
              >
                {pendingConfirmOrders.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('ready')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'ready'
                  ? 'bg-amber-500 text-stone-950 font-black shadow-xs'
                  : 'bg-stone-800 text-stone-400 hover:text-white hover:bg-stone-750 border border-stone-700'
              }`}
            >
              <UtensilsCrossed className="w-3.5 h-3.5" />
              <span>Ready to Serve</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'ready'
                    ? 'bg-stone-950 text-amber-400'
                    : readyOrders.length > 0
                    ? 'bg-emerald-600 text-white'
                    : 'bg-stone-700 text-white'
                }`}
              >
                {readyOrders.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('history')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'history'
                  ? 'bg-amber-500 text-stone-950 font-black shadow-xs'
                  : 'bg-stone-800 text-stone-400 hover:text-white hover:bg-stone-750 border border-stone-700'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Completed History</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                  activeTab === 'history' ? 'bg-stone-950 text-amber-400' : 'bg-stone-700 text-white'
                }`}
              >
                {completedOrders.length}
              </span>
            </button>
          </div>

          {/* Quick Search */}
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search table, order, or item..."
              className="w-full pl-9 pr-3 py-1.5 bg-stone-800 border border-stone-700 rounded-xl text-xs text-white placeholder-stone-400 focus:outline-hidden focus:border-amber-500"
            />
          </div>
        </div>
      </header>

      {/* 3. MAIN CONTENT AREA */}
      <main className="flex-1 p-3 sm:p-6 max-w-7xl mx-auto w-full">
        {/* TAB 1: CONFIRM NEW CUSTOMER ORDERS BEFORE KITCHEN */}
        {activeTab === 'confirm' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-stone-700">
                  Awaiting Waiter Confirmation ({filteredPendingConfirm.length})
                </span>
                {confirmedActiveOrders.length > 0 && (
                  <span className="px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-amber-600" />
                    <span>{confirmedActiveOrders.length} active in Kitchen</span>
                  </span>
                )}
              </div>

              <button
                onClick={loadData}
                className="px-3 py-1 rounded-xl bg-white text-stone-600 hover:text-stone-900 border border-stone-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-stone-50 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-stone-500">
                <div className="w-8 h-8 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mb-3" />
                <p className="text-xs font-bold">Loading incoming customer orders...</p>
              </div>
            ) : filteredPendingConfirm.length === 0 ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-8 sm:p-12 text-center max-w-lg mx-auto shadow-xs">
                <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mx-auto mb-4">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-display font-black text-stone-900">
                  All Customer Orders Confirmed!
                </h3>
                <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
                  New orders placed by guests will appear here immediately with a sound chime so you can verify them with the customer and dispatch to the kitchen.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                {filteredPendingConfirm.map((order) => {
                  const elapsedWaitMinutes = Math.floor(
                    (currentTime.getTime() - new Date(order.createdAt).getTime()) / 60000
                  );
                  const isConfirmUrgent = elapsedWaitMinutes >= 3;
                  const isConfirming = Boolean(confirmLoadingIds[order.id]);

                  const isTakeaway = order.orderType === 'Takeaway' ||
                    (Boolean(order.tableNumber) && /takeaway|pickup|parcel/i.test(order.tableNumber)) ||
                    order.tableNumber === '00';
                  const cleanTableNum = order.tableNumber
                    ? order.tableNumber.replace(/[^0-9]/g, '').replace(/^0+/, '') || order.tableNumber.replace(/[^0-9]/g, '') || order.tableNumber
                    : '';

                  return (
                    <div
                      key={order.id}
                      className="bg-white rounded-3xl border-2 border-amber-300 ring-2 ring-amber-100 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                    >
                      {/* Card Top */}
                      <div className="p-4 bg-amber-50/70 border-b border-amber-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          {isTakeaway ? (
                            <div className="w-16 h-12 rounded-2xl bg-amber-500 text-stone-950 flex flex-col items-center justify-center font-black shadow-xs shrink-0 px-1 text-center select-none">
                              <span className="text-[9px] uppercase tracking-wider font-extrabold leading-tight">Takeaway</span>
                              <span className="text-[10px] font-black uppercase leading-tight text-stone-900">Pickup</span>
                            </div>
                          ) : (
                            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center font-black shadow-xs shrink-0 select-none">
                              <span className="text-2xl font-display font-black leading-none">{cleanTableNum || order.tableNumber}</span>
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-black font-mono text-stone-900">#{order.id}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-blue-100 text-blue-800 border border-blue-300">
                                New Order
                              </span>
                            </div>
                            <p className="text-xs text-stone-600 mt-0.5 font-semibold">
                              Guest: <span className="text-stone-900">{order.customerName}</span>
                            </p>
                          </div>
                        </div>

                        {/* Wait timer */}
                        <div className="text-right shrink-0">
                          <div
                            className={`flex items-center justify-end gap-1 text-xs font-mono font-bold ${
                              isConfirmUrgent ? 'text-rose-600 animate-pulse' : 'text-amber-800'
                            }`}
                          >
                            <Timer className="w-3.5 h-3.5" />
                            <span>{Math.max(0, elapsedWaitMinutes)}m wait</span>
                          </div>
                          <span className="text-[10px] text-stone-400 font-mono block">
                            {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>

                      {/* Guest Contact & Payment Strip */}
                      <div className="px-4 py-2 bg-stone-50 border-b border-stone-100 flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-1.5 text-stone-700 font-mono font-semibold">
                          <Phone className="w-3.5 h-3.5 text-stone-400" />
                          <span>{order.customerPhone}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {renderPaymentBadge(order)}
                          <span className="font-mono font-black text-stone-900">
                            Rs. {order.totalAmount.toLocaleString()}
                          </span>
                        </div>
                      </div>

                      {/* Items List */}
                      <div className="p-4 flex-1 space-y-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                          Verify Items ({order.items.reduce((s, i) => s + (i.quantity || 1), 0)} items):
                        </p>
                        <div className="space-y-2">
                          {order.items.map((item, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 rounded-2xl bg-stone-50 border border-stone-150 flex items-start justify-between gap-2"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-lg bg-amber-500 text-stone-950 font-black text-xs flex items-center justify-center shrink-0">
                                    {item.quantity}×
                                  </span>
                                  <span className="text-xs font-bold text-stone-900 leading-tight">
                                    {item.name}
                                  </span>
                                </div>

                                {item.selectedCustomizations && item.selectedCustomizations.length > 0 && (
                                  <div className="pl-7 space-y-0.5">
                                    {item.selectedCustomizations.map((g, gIdx) => (
                                      <p key={gIdx} className="text-[10px] text-stone-600 font-medium">
                                        <span className="font-bold text-stone-700">{g.groupName}:</span>{' '}
                                        {g.selectedOptions.map((o) => o.name).join(', ')}
                                      </p>
                                    ))}
                                  </div>
                                )}

                                {item.specialInstructions && (
                                  <p className="pl-7 text-[10px] text-amber-800 font-bold bg-amber-50 px-2 py-0.5 rounded-md inline-block">
                                    Note: "{item.specialInstructions}"
                                  </p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {order.orderNotes && (
                          <div className="p-2 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 font-medium">
                            <span className="font-bold">Customer Note:</span> {order.orderNotes}
                          </div>
                        )}
                      </div>

                      {/* Bottom Accept & Decline Action Bar */}
                      <div className="p-4 bg-stone-50 border-t border-stone-150 flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleOpenDeclineModal(order)}
                          disabled={isConfirming}
                          className="py-3 px-3.5 rounded-2xl bg-rose-50 hover:bg-rose-100 active:scale-[0.99] text-rose-700 border border-rose-200 font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                          title="Decline order with reason"
                        >
                          <XCircle className="w-4 h-4 text-rose-600" />
                          <span>Decline</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => handleConfirmToKitchen(order)}
                          disabled={isConfirming}
                          className="flex-1 py-3 px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-stone-950 font-black text-xs sm:text-sm tracking-wide transition-all shadow-md shadow-amber-500/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          {isConfirming ? (
                            <>
                              <div className="w-4 h-4 border-2 border-stone-950 border-t-transparent rounded-full animate-spin" />
                              <span>Sending...</span>
                            </>
                          ) : (
                            <>
                              <Send className="w-4 h-4 text-stone-950" />
                              <span>Accept & Send to Kitchen</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: READY TO SERVE */}
        {activeTab === 'ready' && (
          <div className="space-y-4">
            {/* Sub-filter chips */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">Tasks:</span>
                <button
                  onClick={() => setTaskFilter('all')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    taskFilter === 'all'
                      ? 'bg-stone-900 text-white shadow-xs'
                      : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                  }`}
                >
                  All Ready Dishes ({readyOrders.length})
                </button>
                <button
                  onClick={() => setTaskFilter('assigned_to_me')}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                    taskFilter === 'assigned_to_me'
                      ? 'bg-amber-600 text-white shadow-xs'
                      : 'bg-white text-amber-800 border border-amber-200 hover:bg-amber-50'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5 text-amber-600" />
                  <span>Assigned to Me</span>
                  <span className="text-[10px] font-mono">
                    ({readyOrders.filter((o) => o.assignedWaiterId === currentWaiter.id).length})
                  </span>
                </button>
              </div>

              <button
                onClick={loadData}
                className="px-3 py-1 rounded-xl bg-white text-stone-600 hover:text-stone-900 border border-stone-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-stone-50 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh</span>
              </button>
            </div>

            {/* Ready Orders Grid */}
            {loading ? (
              <div className="flex flex-col items-center justify-center py-20 text-stone-500">
                <div className="w-8 h-8 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mb-3" />
                <p className="text-xs font-bold">Checking kitchen pass for ready dishes...</p>
              </div>
            ) : displayOrders.length === 0 ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-8 sm:p-12 text-center max-w-lg mx-auto shadow-xs">
                <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mx-auto mb-4">
                  <Coffee className="w-8 h-8" />
                </div>
                <h3 className="text-lg font-display font-black text-stone-900">
                  {taskFilter === 'assigned_to_me'
                    ? 'No Tasks Currently Assigned to You'
                    : 'Kitchen Pass is Clear!'}
                </h3>
                <p className="text-xs text-stone-500 mt-1.5 leading-relaxed">
                  {taskFilter === 'assigned_to_me'
                    ? 'Check "All Ready Dishes" to see orders prepared by chefs and ready to be served to guests.'
                    : 'When chefs mark food ready in the kitchen, dishes will automatically appear here with sound chimes for serving.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
                {displayOrders.map((order) => {
                  const readyTime = order.readyAt || order.readyTime || order.updatedAt;
                  const elapsedPassMinutes = Math.floor(
                    (currentTime.getTime() - new Date(readyTime).getTime()) / 60000
                  );
                  const isPassUrgent = elapsedPassMinutes >= 5;
                  const isServingThis = Boolean(servingLoadingIds[order.id]);

                  const isTakeaway = order.orderType === 'Takeaway' ||
                    (Boolean(order.tableNumber) && /takeaway|pickup|parcel/i.test(order.tableNumber)) ||
                    order.tableNumber === '00';
                  const cleanTableNum = order.tableNumber
                    ? order.tableNumber.replace(/[^0-9]/g, '').replace(/^0+/, '') || order.tableNumber.replace(/[^0-9]/g, '') || order.tableNumber
                    : '';

                  return (
                    <div
                      key={order.id}
                      className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between"
                    >
                      {/* Card Top */}
                      <div className="p-4 bg-stone-50 border-b border-stone-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          {isTakeaway ? (
                            <div className="w-16 h-12 rounded-2xl bg-amber-500 text-stone-950 flex flex-col items-center justify-center font-black shadow-xs shrink-0 px-1 text-center select-none">
                              <span className="text-[9px] uppercase tracking-wider font-extrabold leading-tight">Takeaway</span>
                              <span className="text-[10px] font-black uppercase leading-tight text-stone-900">Pickup</span>
                            </div>
                          ) : (
                            <div className="w-12 h-12 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center font-black shadow-xs shrink-0 select-none">
                              <span className="text-2xl font-display font-black leading-none">{cleanTableNum || order.tableNumber}</span>
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-black font-mono text-stone-900">#{order.id}</span>
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300">
                                Food Ready
                              </span>
                            </div>
                            <p className="text-xs text-stone-600 mt-0.5 font-semibold">
                              Guest: <span className="text-stone-900">{order.customerName}</span>
                            </p>
                          </div>
                        </div>

                        {/* Ready timer */}
                        <div className="text-right shrink-0">
                          <div
                            className={`flex items-center justify-end gap-1 text-xs font-mono font-bold ${
                              isPassUrgent ? 'text-rose-600 animate-pulse' : 'text-emerald-700'
                            }`}
                          >
                            <Timer className="w-3.5 h-3.5" />
                            <span>{Math.max(0, elapsedPassMinutes)}m on pass</span>
                          </div>
                          <span className="text-[10px] text-stone-400 font-mono block">
                            Ready: {new Date(readyTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>

                      {/* Prepared by Chef callout */}
                      {(order.assignedChefName || order.paymentMethod) && (
                        <div className="px-4 py-1.5 bg-purple-50/70 border-b border-purple-100 text-[11px] text-purple-900 flex items-center justify-between font-medium gap-2">
                          <span>
                            {order.assignedChefName ? (
                              <>Prepared by: <strong className="font-bold">{order.assignedChefName}</strong></>
                            ) : (
                              'Ready on Pass'
                            )}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {renderPaymentBadge(order)}
                            {order.assignedWaiterName && (
                              <span className="font-bold text-amber-800">
                                Waiter: {order.assignedWaiterName}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Items List */}
                      <div className="p-4 flex-1 space-y-2.5">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
                          Dishes to Serve ({order.items.reduce((s, i) => s + (i.quantity || 1), 0)} items):
                        </p>
                        <div className="space-y-2">
                          {order.items.map((item, idx) => (
                            <div
                              key={idx}
                              className="p-2.5 rounded-2xl bg-stone-50 border border-stone-150 flex items-start justify-between gap-2"
                            >
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="w-5 h-5 rounded-lg bg-amber-500 text-stone-950 font-black text-xs flex items-center justify-center shrink-0">
                                    {item.quantity}×
                                  </span>
                                  <span className="text-xs font-bold text-stone-900 leading-tight">
                                    {item.name}
                                  </span>
                                </div>

                                {/* Customizations */}
                                {item.selectedCustomizations && item.selectedCustomizations.length > 0 && (
                                  <div className="pl-7 space-y-0.5">
                                    {item.selectedCustomizations.map((g, gIdx) => (
                                      <p key={gIdx} className="text-[10px] text-stone-600 font-medium">
                                        <span className="font-bold text-stone-700">{g.groupName}:</span>{' '}
                                        {g.selectedOptions.map((o) => o.name).join(', ')}
                                      </p>
                                    ))}
                                  </div>
                                )}

                                {/* Special instruction */}
                                {item.specialInstructions && (
                                  <p className="pl-7 text-[10px] text-amber-800 font-bold bg-amber-50 px-2 py-0.5 rounded-md inline-block">
                                    Note: "{item.specialInstructions}"
                                  </p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {order.orderNotes && (
                          <div className="p-2 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-900 font-medium">
                            <span className="font-bold">Table Note:</span> {order.orderNotes}
                          </div>
                        )}
                      </div>

                      {/* Bottom Serving Action Bar */}
                      <div className="p-4 bg-stone-50 border-t border-stone-150 flex flex-col gap-2">
                        <button
                          type="button"
                          onClick={() => handleMarkServed(order)}
                          disabled={isServingThis}
                          className="w-full py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] text-white font-bold text-sm tracking-wide transition-all shadow-md shadow-emerald-600/20 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          {isServingThis ? (
                            <>
                              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                              <span>Completing Serving...</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-5 h-5 text-emerald-200" />
                              <span>
                                {isTakeaway
                                  ? 'Mark as Served (Takeaway Pickup)'
                                  : `Mark as Served (Table ${cleanTableNum || order.tableNumber})`}
                              </span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Serving History Tab */}
        {activeTab === 'history' && (() => {
          const baseHistory = historyFilter === 'mine' ? myServedOrders : completedOrders;
          const filteredHistory = baseHistory.filter(matchesSearch);

          return (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-black text-lg text-stone-900">
                    Completed Orders History
                  </h3>
                  <p className="text-xs text-stone-500">
                    Total Completed: {completedOrders.length} · Served by {currentWaiter.name}: {myServedOrders.length}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('all')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      historyFilter === 'all'
                        ? 'bg-stone-900 text-white shadow-xs'
                        : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    All Completed ({completedOrders.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryFilter('mine')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                      historyFilter === 'mine'
                        ? 'bg-amber-500 text-stone-950 font-black shadow-xs'
                        : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
                    }`}
                  >
                    Served by Me ({myServedOrders.length})
                  </button>
                  <button
                    type="button"
                    onClick={loadData}
                    className="px-3 py-1.5 rounded-xl bg-white text-stone-600 hover:text-stone-900 border border-stone-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer hover:bg-stone-50 transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Refresh</span>
                  </button>
                </div>
              </div>

              {filteredHistory.length === 0 ? (
                <div className="bg-white rounded-3xl border border-stone-200 p-8 text-center max-w-md mx-auto shadow-xs">
                  <p className="text-xs text-stone-500">
                    {searchQuery.trim()
                      ? 'No completed orders match your search.'
                      : historyFilter === 'mine'
                      ? 'No orders served by you yet. Switch to "All Completed" or serve a ready order to see it here.'
                      : 'No completed orders yet. Completed orders will appear here in real time.'}
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-3xl border border-stone-200 overflow-hidden shadow-xs divide-y divide-stone-100">
                  {filteredHistory.map((order) => {
                    const isTakeaway = order.orderType === 'Takeaway' ||
                      (Boolean(order.tableNumber) && /takeaway|pickup|parcel/i.test(order.tableNumber)) ||
                      order.tableNumber === '00';
                    const cleanTableNum = order.tableNumber
                      ? order.tableNumber.replace(/[^0-9]/g, '').replace(/^0+/, '') || order.tableNumber.replace(/[^0-9]/g, '') || order.tableNumber
                      : '';
                    const isCancelled = order.status === 'Cancelled';

                    return (
                      <div key={order.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-50 transition-colors">
                        <div className="flex items-center gap-3">
                          {isTakeaway ? (
                            <div className="w-14 h-10 rounded-xl bg-stone-900 text-amber-400 flex flex-col items-center justify-center font-black shrink-0 px-1 text-center">
                              <span className="text-[7.5px] uppercase tracking-wider font-extrabold leading-tight">Takeaway</span>
                              <span className="text-[8.5px] font-black uppercase leading-tight text-white">Pickup</span>
                            </div>
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-stone-900 text-white flex items-center justify-center font-black shrink-0">
                              <span className="text-base font-display font-black leading-none">{cleanTableNum || order.tableNumber}</span>
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-bold text-xs text-stone-900">#{order.id}</span>
                              <span className="text-xs font-semibold text-stone-600">{order.customerName}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                isCancelled ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'
                              }`}>
                                {isCancelled ? 'Declined / Cancelled' : order.status}
                              </span>
                              {renderPaymentBadge(order)}
                            </div>
                            <p className="text-xs text-stone-600 mt-0.5">
                              {order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                            </p>
                            {isCancelled && order.cancellationReason && (
                              <p className="text-[11px] text-rose-700 font-semibold mt-1 bg-rose-50 px-2 py-0.5 rounded-lg inline-block border border-rose-200/80">
                                Reason: "{order.cancellationReason}"
                                {order.declinedByWaiterName ? ` · by ${order.declinedByWaiterName}` : ''}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <p className={`text-xs font-mono font-bold flex items-center sm:justify-end gap-1 ${
                            isCancelled ? 'text-rose-700' : 'text-emerald-700'
                          }`}>
                            {isCancelled ? <XCircle className="w-3.5 h-3.5" /> : <Check className="w-3.5 h-3.5" />}
                            <span>
                              {isCancelled
                                ? order.declinedByWaiterName
                                  ? `Declined by ${order.declinedByWaiterName}`
                                  : 'Declined / Cancelled'
                                : order.assignedWaiterName
                                ? `Served by ${order.assignedWaiterName}`
                                : 'Served'}
                            </span>
                          </p>
                          <span className="text-[10px] text-stone-400 font-mono">
                            {order.declinedAt || order.servedAt || order.completedAt
                              ? new Date((order.declinedAt || order.servedAt || order.completedAt)!).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                              : new Date(order.updatedAt || order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
      </main>

      {/* DECLINE ORDER REASON MODAL */}
      {decliningOrder && (
        <div
          className="fixed inset-0 z-50 bg-stone-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-150"
          onClick={() => !declineSubmitting && setDecliningOrder(null)}
        >
          <div
            className="bg-white w-full max-w-md rounded-3xl border border-stone-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 bg-rose-50 border-b border-rose-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-base text-stone-900">
                    Decline Order #{decliningOrder.id}
                  </h3>
                  <p className="text-xs text-stone-600">
                    {decliningOrder.tableNumber} · {decliningOrder.customerName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !declineSubmitting && setDecliningOrder(null)}
                className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-rose-100 cursor-pointer transition-colors"
                aria-label="Close decline modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitDecline} className="p-4 sm:p-5 space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-stone-700">
                  Quick Select Valid Reason
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {WAITER_DECLINE_PRESETS.map((preset) => {
                    const selected = declineReason.trim() === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => {
                          setDeclineReason(preset);
                          setDeclineError(null);
                        }}
                        className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                          selected
                            ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-rose-50 hover:border-rose-200'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="waiterDeclineReason" className="block text-xs font-bold text-stone-700">
                  Reason for Declining <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="waiterDeclineReason"
                  rows={3}
                  required
                  value={declineReason}
                  onChange={(e) => {
                    setDeclineReason(e.target.value);
                    if (declineError) setDeclineError(null);
                  }}
                  placeholder="e.g. Customer not at table after checking seating area..."
                  className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-2xl text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-rose-500 focus:bg-white transition-all resize-none"
                />
                {declineError && (
                  <p className="text-xs font-semibold text-rose-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{declineError}</span>
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setDecliningOrder(null)}
                  disabled={declineSubmitting}
                  className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold text-xs cursor-pointer transition-colors disabled:opacity-50"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={declineSubmitting || declineReason.trim().length < 3}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-black text-xs flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs disabled:opacity-50"
                >
                  <XCircle className="w-4 h-4" />
                  <span>{declineSubmitting ? 'Declining...' : 'Confirm Decline Order'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
