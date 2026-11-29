import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ChefHat,
  LogOut,
  Bell,
  BellOff,
  Clock,
  CheckCircle2,
  AlertCircle,
  Flame,
  UtensilsCrossed,
  MessageSquare,
  Search,
  Sparkles,
  ToggleLeft,
  ToggleRight,
  Send,
  X,
  Phone,
  Timer,
  Ban,
  ArrowRight,
  Volume2,
  RefreshCw,
  Loader2,
  Info,
} from 'lucide-react';
import {
  Order,
  ChefUser,
  FoodItem,
  OrderStatus,
} from '../types/foody';
import {
  fetchOrders,
  updateOrderStatus,
  addKitchenNote,
  toggleFoodAvailability,
  fetchFoodItems,
  chefLogout,
  toggleChefAvailability,
} from '../api/client';
import { realtimeManager } from '../services/realtime';

interface ChefDashboardProps {
  currentChef: ChefUser;
  onLogout: () => void;
  onNavigateCustomerMenu?: () => void;
}

// Audio notification chime using Web Audio API (zero external asset dependency)
function playKitchenNotificationChime() {
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    
    // Play warm melodic two-tone kitchen bell
    const now = ctx.currentTime;
    
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    gain1.gain.setValueAtTime(0.18, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.4);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880, now + 0.12); // A5
    gain2.gain.setValueAtTime(0.22, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.7);
  } catch (err) {
    console.warn('Could not play audio notification:', err);
  }
}

export const ChefDashboard: React.FC<ChefDashboardProps> = ({
  currentChef,
  onLogout,
  onNavigateCustomerMenu,
}) => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    return localStorage.getItem('foody_chef_sound') !== 'false';
  });
  type ChefTabType = 'available' | 'my_active' | 'my_completed';
  type MySubFilterType = 'all' | 'accepted' | 'preparing' | 'ready';

  const [activeTab, setActiveTab] = useState<ChefTabType>('available');
  const [mySubFilter, setMySubFilter] = useState<MySubFilterType>('all');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'mine'>('all');
  const [actionLoadingIds, setActionLoadingIds] = useState<Record<string, boolean>>({});
  const [toastNotification, setToastNotification] = useState<{
    id: string;
    message: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToastNotification({ id, message, type });
    setTimeout(() => {
      setToastNotification((curr) => (curr?.id === id ? null : curr));
    }, 4000);
  };

  // Chef Availability State
  const [isChefAvailable, setIsChefAvailable] = useState<boolean>(() => {
    return currentChef.isAvailable !== false && currentChef.availabilityStatus !== 'unavailable';
  });
  const [updatingAvailability, setUpdatingAvailability] = useState(false);

  const handleToggleMyAvailability = async () => {
    if (updatingAvailability) return;
    const nextState = !isChefAvailable;
    setUpdatingAvailability(true);
    try {
      await toggleChefAvailability(currentChef.id, nextState);
      setIsChefAvailable(nextState);
      showToast(
        nextState
          ? 'You are now marked AVAILABLE to prepare orders.'
          : 'You are now marked UNAVAILABLE.',
        nextState ? 'success' : 'info'
      );
    } catch (err: any) {
      showToast(err.message || 'Failed to update availability status', 'error');
    } finally {
      setUpdatingAvailability(false);
    }
  };

  const [searchQuery, setSearchQuery] = useState('');
  
  // Modals & Panels
  const [showAvailabilityModal, setShowAvailabilityModal] = useState(false);
  const [selectedOrderForNote, setSelectedOrderForNote] = useState<Order | null>(null);
  const [newNoteText, setNewNoteText] = useState('');
  const [noteSubmitting, setNoteSubmitting] = useState(false);

  // Cancellation modal
  const [cancellingOrder, setCancellingOrder] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelSubmitting, setCancelSubmitting] = useState(false);

  // Live Clock
  const [currentTime, setCurrentTime] = useState(new Date());

  // Track known orders to avoid re-chiming on page reload
  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const initialLoadRef = useRef(true);

  // Clock ticker
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Persist sound state
  useEffect(() => {
    localStorage.setItem('foody_chef_sound', soundEnabled ? 'true' : 'false');
  }, [soundEnabled]);

  // Load orders & food items
  const loadData = async () => {
    try {
      const [fetchedOrders, fetchedItems] = await Promise.all([
        fetchOrders(undefined, undefined, 'chef'),
        fetchFoodItems(),
      ]);
      const confirmedOrders = fetchedOrders.filter((o) => o.kitchenConfirmed !== false);
      setOrders(confirmedOrders);
      setFoodItems(fetchedItems);

      // Smart initial tab selection: if no available orders but has active orders, show my_active
      if (initialLoadRef.current) {
        confirmedOrders.forEach((o) => knownOrderIdsRef.current.add(o.id));
        const hasAvailable = confirmedOrders.some((o) => o.status === 'New' && !o.assignedChefId);
        const hasMyActive = confirmedOrders.some((o) => o.assignedChefId === currentChef.id && o.status !== 'Completed' && o.status !== 'Cancelled');
        if (!hasAvailable && hasMyActive) {
          setActiveTab('my_active');
        }
        initialLoadRef.current = false;
      }
    } catch (err) {
      console.error('Failed to load kitchen data:', err);
    } finally {
      setLoading(false);
    }
  };

  // Manual refresh state
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshNotification, setRefreshNotification] = useState<string | null>(null);

  // Manual Refresh Handler - Fetches latest orders from server immediately
  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      const [fetchedOrders, fetchedItems] = await Promise.all([
        fetchOrders(undefined, undefined, 'chef'),
        fetchFoodItems(),
      ]);
      const confirmedOrders = fetchedOrders.filter((o) => o.kitchenConfirmed !== false);
      setOrders(confirmedOrders);
      setFoodItems(fetchedItems);
      setRefreshNotification(`Updated: ${confirmedOrders.length} orders loaded`);
      setTimeout(() => setRefreshNotification(null), 3000);
    } catch (err: any) {
      setRefreshNotification('Failed to refresh orders. Check network connection.');
      setTimeout(() => setRefreshNotification(null), 3500);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();

    // Subscribe to real-time events
    const unsubOrderCreated = realtimeManager.subscribe('order_created', (data) => {
      const newOrder: Order = data.order;
      // Chefs only receive orders after Waiter/Admin confirmation!
      if (newOrder && newOrder.kitchenConfirmed === true && newOrder.status === 'New' && !newOrder.assignedChefId) {
        setOrders((prev) => {
          if (prev.some((o) => o.id === newOrder.id)) return prev;
          return [newOrder, ...prev];
        });

        if (!knownOrderIdsRef.current.has(newOrder.id)) {
          knownOrderIdsRef.current.add(newOrder.id);
          if (soundEnabled) {
            playKitchenNotificationChime();
          }
        }
      }
    });

    const unsubOrderConfirmed = realtimeManager.subscribe('order_confirmed_to_kitchen', (data) => {
      const confirmedOrder: Order = data.order;
      if (confirmedOrder && confirmedOrder.kitchenConfirmed === true && confirmedOrder.status === 'New' && !confirmedOrder.assignedChefId) {
        setOrders((prev) => {
          if (prev.some((o) => o.id === confirmedOrder.id)) {
            return prev.map((o) => (o.id === confirmedOrder.id ? confirmedOrder : o));
          }
          return [confirmedOrder, ...prev];
        });

        if (!knownOrderIdsRef.current.has(confirmedOrder.id)) {
          knownOrderIdsRef.current.add(confirmedOrder.id);
          if (soundEnabled) {
            playKitchenNotificationChime();
          }
          showToast(
            `Order #${confirmedOrder.id} confirmed by ${confirmedOrder.confirmedByWaiterName || 'Waiter'} for ${confirmedOrder.tableNumber}`,
            'info'
          );
        }
      }
    });

    const handleOrderUpdated = (data: { order?: Order }) => {
      const updated = data?.order;
      if (!updated) return;

      // Keep completed/finished orders in Kitchen History regardless of chef assignment
      if (updated.status === 'Completed' && updated.kitchenConfirmed !== false) {
        setOrders((prev) => {
          const exists = prev.some((o) => o.id === updated.id);
          return exists ? prev.map((o) => (o.id === updated.id ? updated : o)) : [updated, ...prev];
        });
        if (selectedOrderForNote?.id === updated.id) {
          setSelectedOrderForNote(updated);
        }
        return;
      }

      // EXCLUSIVE ASSIGNMENT REAL-TIME VISIBILITY RULES FOR ACTIVE COOKING:
      // 1. If assigned to ANOTHER chef: REMOVE from this chef's active screen!
      if (updated.assignedChefId && updated.assignedChefId !== currentChef.id) {
        setOrders((prev) => prev.filter((o) => o.id !== updated.id));
        if (selectedOrderForNote?.id === updated.id) {
          setSelectedOrderForNote(null);
        }
        return;
      }

      // 2. If assigned to THIS chef: update or add to this chef's orders!
      if (updated.assignedChefId === currentChef.id) {
        setOrders((prev) => {
          const exists = prev.some((o) => o.id === updated.id);
          if (exists) {
            return prev.map((o) => (o.id === updated.id ? updated : o));
          }
          return [updated, ...prev];
        });
        if (selectedOrderForNote?.id === updated.id) {
          setSelectedOrderForNote(updated);
        }
        return;
      }

      // 3. If unassigned New order that HAS been confirmed by Waiter/Admin:
      if (updated.status === 'New' && !updated.assignedChefId && updated.kitchenConfirmed === true) {
        setOrders((prev) => {
          const exists = prev.some((o) => o.id === updated.id);
          if (exists) {
            return prev.map((o) => (o.id === updated.id ? updated : o));
          }
          return [updated, ...prev];
        });
        return;
      }

      // Any other state not belonging to this chef or unconfirmed: filter out!
      setOrders((prev) => prev.filter((o) => o.id !== updated.id));
    };

    const unsubOrderUpdated = realtimeManager.subscribe('order_status_updated', handleOrderUpdated);
    const unsubOrderServed = realtimeManager.subscribe('order_served', handleOrderUpdated);

    const unsubOrdersSynced = realtimeManager.subscribe('orders_updated', () => {
      loadData();
    });

    const unsubMenuUpdated = realtimeManager.subscribe('menu_updated', (data) => {
      if (data?.foodItems) {
        setFoodItems(data.foodItems);
      } else {
        fetchFoodItems().then(setFoodItems).catch(() => {});
      }
    });

    const unsubChefUpdated = realtimeManager.subscribe('chef_updated', (data) => {
      const updatedChef: ChefUser = data?.chef;
      if (updatedChef && updatedChef.id === currentChef.id) {
        const isAvail = updatedChef.isAvailable !== false && updatedChef.availabilityStatus !== 'unavailable';
        setIsChefAvailable(isAvail);
        showToast(
          isAvail
            ? 'Admin marked your status as AVAILABLE.'
            : 'Admin marked your status as UNAVAILABLE.',
          isAvail ? 'success' : 'info'
        );
      }
    });

    return () => {
      unsubOrderCreated();
      unsubOrderConfirmed();
      unsubOrderUpdated();
      unsubOrderServed();
      unsubOrdersSynced();
      unsubMenuUpdated();
      unsubChefUpdated();
    };
  }, [soundEnabled, selectedOrderForNote, currentChef.id]);

  // Handle direct stage transitions - NO confirmation popups!
  const handleUpdateStatus = async (order: Order, newStatus: OrderStatus) => {
    if (newStatus === 'Accepted' && !isChefAvailable) {
      showToast('You are currently marked UNAVAILABLE. Please switch to Available in the top bar to accept orders.', 'error');
      return;
    }

    if (actionLoadingIds[order.id]) return;

    setActionLoadingIds((prev) => ({ ...prev, [order.id]: true }));

    try {
      const updated = await updateOrderStatus(order.id, newStatus, undefined, undefined, 'chef');
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === order.id);
        if (exists) {
          return prev.map((o) => (o.id === order.id ? updated : o));
        }
        return [updated, ...prev];
      });

      if (newStatus === 'Accepted') {
        showToast(`Order #${order.id} accepted! Moved to My Active Orders.`, 'success');
        setActiveTab('my_active');
        setMySubFilter('all');
      } else if (newStatus === 'Preparing') {
        showToast(`Order #${order.id} is now PREPARING.`, 'success');
      } else if (newStatus === 'Ready') {
        showToast(`Order #${order.id} marked READY for serving!`, 'success');
      }
    } catch (err: any) {
      console.error('Failed to update status:', err);
      const errMsg = err.message || '';
      if (errMsg.includes('already been accepted') || errMsg.includes('409') || errMsg.includes('Conflict')) {
        // Remove from this chef's screen immediately!
        setOrders((prev) => prev.filter((o) => o.id !== order.id));
        showToast(`Order #${order.id} was just claimed by another chef.`, 'info');
      } else {
        showToast(errMsg || 'Failed to update order status', 'error');
      }
    } finally {
      setActionLoadingIds((prev) => {
        const next = { ...prev };
        delete next[order.id];
        return next;
      });
    }
  };

  // Add kitchen note
  const handleAddNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrderForNote || !newNoteText.trim()) return;

    setNoteSubmitting(true);
    try {
      const updated = await addKitchenNote(selectedOrderForNote.id, newNoteText.trim());
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setSelectedOrderForNote(null);
      setNewNoteText('');
    } catch (err: any) {
      alert(err.message || 'Failed to post kitchen note');
    } finally {
      setNoteSubmitting(false);
    }
  };

  // Cancel order submit
  const handleCancelOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancellingOrder || !cancelReason.trim()) return;

    setCancelSubmitting(true);
    try {
      const updated = await updateOrderStatus(cancellingOrder.id, 'Cancelled', cancelReason.trim(), undefined, 'chef');
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setCancellingOrder(null);
      setCancelReason('');
    } catch (err: any) {
      alert(err.message || 'Failed to cancel order');
    } finally {
      setCancelSubmitting(false);
    }
  };

  // Toggle dish availability
  const handleToggleAvailability = async (item: FoodItem) => {
    try {
      const nextState = !item.isAvailable;
      await toggleFoodAvailability(item.id, nextState);
      setFoodItems((prev) =>
        prev.map((f) => (f.id === item.id ? { ...f, isAvailable: nextState } : f))
      );
    } catch (err: any) {
      alert(err.message || 'Failed to update dish availability');
    }
  };

  // Compute stats counts
  const counts = useMemo(() => {
    // Unassigned new orders available to be accepted by any active chef
    const available = orders.filter((o) => o.status === 'New' && !o.assignedChefId).length;
    // Orders exclusively assigned to THIS logged-in chef
    const myOrders = orders.filter((o) => o.assignedChefId === currentChef.id);
    const myActive = myOrders.filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled').length;
    const myAccepted = myOrders.filter((o) => o.status === 'Accepted').length;
    const myPreparing = myOrders.filter((o) => o.status === 'Preparing').length;
    const myReady = myOrders.filter((o) => o.status === 'Ready').length;
    const myCompleted = myOrders.filter((o) => o.status === 'Completed').length;
    const allCompleted = orders.filter((o) => o.status === 'Completed').length;

    return { available, myActive, myAccepted, myPreparing, myReady, myCompleted, allCompleted };
  }, [orders, currentChef.id]);

  // Filtered orders according to activeTab and mySubFilter
  const filteredOrders = useMemo(() => {
    let list = [...orders];

    if (activeTab === 'available') {
      list = list.filter((o) => o.status === 'New' && !o.assignedChefId);
    } else if (activeTab === 'my_active') {
      list = list.filter(
        (o) => o.assignedChefId === currentChef.id && o.status !== 'Completed' && o.status !== 'Cancelled'
      );
      if (mySubFilter === 'accepted') {
        list = list.filter((o) => o.status === 'Accepted');
      } else if (mySubFilter === 'preparing') {
        list = list.filter((o) => o.status === 'Preparing');
      } else if (mySubFilter === 'ready') {
        list = list.filter((o) => o.status === 'Ready');
      }
    } else if (activeTab === 'my_completed') {
      list = list.filter((o) =>
        historyFilter === 'mine'
          ? o.assignedChefId === currentChef.id && o.status === 'Completed'
          : o.status === 'Completed'
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (o) =>
          o.id.toLowerCase().includes(q) ||
          o.tableNumber.toLowerCase().includes(q) ||
          o.customerName.toLowerCase().includes(q) ||
          o.items.some((i) => i.name.toLowerCase().includes(q))
      );
    }

    return list;
  }, [orders, activeTab, mySubFilter, historyFilter, searchQuery, currentChef.id]);

  // Elapsed time helper
  const getElapsedMinutes = (dateStr: string) => {
    const created = new Date(dateStr).getTime();
    const diff = Math.max(0, currentTime.getTime() - created);
    return Math.floor(diff / 60000);
  };

  // Time in Status tracker helper for ACCEPTED & PREPARING orders
  const getTimeInStatus = (order: Order): {
    label: string;
    durationText: string;
    isUrgent: boolean;
    isWarning: boolean;
    minutes: number;
    seconds: number;
  } | null => {
    let startTimestamp: string | undefined;
    let label = '';

    if (order.status === 'Accepted') {
      startTimestamp = order.acceptedAt || order.acceptedTime || order.updatedAt;
      label = 'Time in Accepted';
    } else if (order.status === 'Preparing') {
      startTimestamp = order.preparingAt || order.preparationStartTime || order.updatedAt;
      label = 'Time in Prep';
    } else {
      return null;
    }

    if (!startTimestamp) return null;

    const startTime = new Date(startTimestamp).getTime();
    if (isNaN(startTime)) return null;

    const diffSeconds = Math.max(0, Math.floor((currentTime.getTime() - startTime) / 1000));
    const minutes = Math.floor(diffSeconds / 60);
    const seconds = diffSeconds % 60;

    let durationText = `${minutes}m ${seconds.toString().padStart(2, '0')}s`;
    if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      const remMinutes = minutes % 60;
      durationText = `${hours}h ${remMinutes}m ${seconds.toString().padStart(2, '0')}s`;
    }

    // Performance thresholds for kitchen SLA:
    // Accepted: Warning >= 5 mins, Urgent >= 10 mins (waiting too long to start cooking)
    // Preparing: Warning >= 15 mins, Urgent >= 25 mins (delay in kitchen prep)
    const isWarning =
      (order.status === 'Accepted' && minutes >= 5) ||
      (order.status === 'Preparing' && minutes >= 15);
    const isUrgent =
      (order.status === 'Accepted' && minutes >= 10) ||
      (order.status === 'Preparing' && minutes >= 25);

    return { label, durationText, isUrgent, isWarning, minutes, seconds };
  };

  // SMART BATCH COOKING OPPORTUNITY DETECTION (Section 9 of Spec)
  const batchOpportunities = useMemo(() => {
    const activeKitchenOrders = orders.filter(
      (o) => o.status === 'New' || o.status === 'Accepted' || o.status === 'Preparing'
    );
    const dishMap: Record<string, { dishName: string; orderIds: string[]; tables: string[]; totalQty: number }> = {};
    activeKitchenOrders.forEach((order) => {
      order.items.forEach((item) => {
        const key = item.foodId || item.name;
        if (!dishMap[key]) {
          dishMap[key] = { dishName: item.name, orderIds: [], tables: [], totalQty: 0 };
        }
        if (!dishMap[key].orderIds.includes(order.id)) {
          dishMap[key].orderIds.push(order.id);
          dishMap[key].tables.push(order.tableNumber);
        }
        dishMap[key].totalQty += (item.quantity || 1);
      });
    });

    return Object.values(dishMap)
      .filter((g) => g.orderIds.length >= 2 && g.totalQty >= 2)
      .map((g) => {
        const separateTime = g.totalQty * 12;
        const batchTime = 14 + (g.totalQty - 1) * 3;
        const timeSaved = Math.max(5, separateTime - batchTime);
        return {
          ...g,
          estimatedBatchTime: batchTime,
          timeSaved,
        };
      });
  }, [orders]);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-stone-900 flex flex-col selection:bg-amber-500 selection:text-stone-950 overflow-x-hidden w-full max-w-full">
      {/* 1. TOP HEADER - LIGHT THEME MATCHING CUSTOMER & ADMIN */}
      <header className="border-b border-stone-200/90 bg-white/95 backdrop-blur-md px-3 sm:px-6 py-3 sticky top-0 z-30 shadow-2xs w-full">
        {/* Main Header Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 w-full">
          {/* Brand & Chef Profile */}
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <div className="flex items-center space-x-3">
              <img
                src="/assets/restaurant/image_4d0e4080.png"
                alt="FOODY"
                className="w-10 h-10 object-contain"
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-display font-black text-amber-500 text-xl leading-none">
                    FOODY
                  </span>
                  <span className="font-display font-black text-stone-900 text-xl leading-none">
                    KITCHEN
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                    KDS
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-xs text-stone-500 mt-0.5 flex-wrap">
                  <span className="font-semibold text-stone-700">Station: {currentChef.name}</span>
                  <span className="text-stone-300">•</span>
                  <span className="capitalize text-amber-800 font-bold bg-amber-50 px-2 py-0.2 rounded-md border border-amber-200/80 text-[11px]">
                    {currentChef.role?.replace('_', ' ')}
                  </span>
                </div>
              </div>
            </div>

            {/* Mobile Sound, Availability & Exit (Visible only on very small screens) */}
            <div className="flex items-center gap-1.5 sm:hidden">
              <button
                type="button"
                onClick={handleToggleMyAvailability}
                disabled={updatingAvailability}
                className={`px-2 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer ${
                  isChefAvailable
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800 shadow-2xs'
                    : 'bg-rose-50 border-rose-300 text-rose-800'
                }`}
                title={`Click to set ${isChefAvailable ? 'Unavailable' : 'Available'}`}
              >
                <span className={`w-2 h-2 rounded-full ${isChefAvailable ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                <span>{updatingAvailability ? '...' : isChefAvailable ? 'Avail' : 'Off'}</span>
              </button>
              <button
                type="button"
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                className="p-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-2xs cursor-pointer disabled:opacity-60"
                title="Refresh latest customer orders"
              >
                <RefreshCw className={`w-4 h-4 text-stone-950 ${isRefreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) playKitchenNotificationChime();
                }}
                className={`p-2 rounded-xl border text-xs font-semibold flex items-center transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'bg-amber-50 border-amber-300 text-amber-800 shadow-2xs'
                    : 'bg-stone-50 border-stone-200 text-stone-400'
                }`}
                title={soundEnabled ? 'Chime ON' : 'Chime MUTED'}
              >
                {soundEnabled ? <Volume2 className="w-4 h-4 text-amber-600 animate-pulse" /> : <BellOff className="w-4 h-4 text-stone-400" />}
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center Digital Clock */}
          <div className="hidden lg:flex items-center space-x-3 bg-stone-50 px-4 py-2 rounded-2xl border border-stone-200 shadow-2xs">
            <Clock className="w-4 h-4 text-amber-600" />
            <span className="font-mono text-sm font-bold text-stone-800 tracking-wider">
              {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
            </span>
            <span className="text-stone-300">|</span>
            <span className="text-xs text-stone-500 font-medium">
              {currentTime.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
            </span>
          </div>

          {/* Action Bar: Availability, Refresh, Sound, Dishes, Menu, Logout */}
          <div className="flex items-center gap-2 flex-wrap justify-between sm:justify-end">
            {/* Chef Availability Toggle Button */}
            <button
              type="button"
              onClick={handleToggleMyAvailability}
              disabled={updatingAvailability}
              className={`px-3 py-1.5 rounded-xl border text-xs font-black flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer ${
                isChefAvailable
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                  : 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100'
              }`}
              title={`Your current status: ${isChefAvailable ? 'Available' : 'Unavailable'}. Click to toggle.`}
            >
              <span className={`w-2 h-2 rounded-full ${isChefAvailable ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
              <span>{updatingAvailability ? 'Updating...' : isChefAvailable ? '● Available' : '○ Unavailable'}</span>
            </button>

            {/* Manual Refresh Button */}
            <button
              type="button"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-95 text-stone-950 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer disabled:opacity-60"
              title="Refresh and fetch the latest customer orders"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-stone-950 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
            </button>
            {/* Audio Alert Toggle */}
            <button
              type="button"
              onClick={() => {
                const next = !soundEnabled;
                setSoundEnabled(next);
                if (next) playKitchenNotificationChime();
              }}
              className={`hidden sm:flex px-3 py-1.5 rounded-xl border text-xs font-bold items-center gap-1.5 transition-all cursor-pointer ${
                soundEnabled
                  ? 'bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100 shadow-2xs'
                  : 'bg-stone-50 border-stone-200 text-stone-500 hover:text-stone-800'
              }`}
            >
              {soundEnabled ? (
                <>
                  <Volume2 className="w-4 h-4 text-amber-600 animate-pulse" />
                  <span>Chime ON</span>
                </>
              ) : (
                <>
                  <BellOff className="w-4 h-4 text-stone-400" />
                  <span>Chime Muted</span>
                </>
              )}
            </button>

            {/* Quick Dish Availability Drawer */}
            <button
              type="button"
              onClick={() => setShowAvailabilityModal(true)}
              className="px-3 py-1.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
            >
              <UtensilsCrossed className="w-3.5 h-3.5 text-amber-600" />
              <span>Dish Availability</span>
            </button>

            {/* Navigate to Customer View */}
            {onNavigateCustomerMenu && (
              <button
                type="button"
                onClick={onNavigateCustomerMenu}
                className="px-3 py-1.5 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-700 text-xs font-bold transition-all shadow-2xs cursor-pointer"
              >
                Customer Menu
              </button>
            )}

            {/* Logout */}
            <button
              type="button"
              onClick={onLogout}
              className="hidden sm:flex px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-bold items-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Exit</span>
            </button>
          </div>
        </div>

        {/* Refresh feedback toast */}
        {refreshNotification && (
          <div className="mt-2.5 py-1.5 px-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center justify-between shadow-2xs animate-in fade-in">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{refreshNotification}</span>
            </div>
            <button
              type="button"
              onClick={() => setRefreshNotification(null)}
              className="text-emerald-600 hover:text-emerald-800 p-0.5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* 2. TABS & FILTER BAR (WRAPPED SO NO HORIZONTAL SCROLL ON MOBILE) */}
        <div className="mt-3 pt-3 border-t border-stone-150 flex flex-col gap-2.5 w-full">
          {/* Main Tabs */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 w-full">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full md:w-auto">
              {/* Tab 1: Available Orders (NEW) */}
              <button
                type="button"
                onClick={() => {
                  setActiveTab('available');
                  setMySubFilter('all');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
                  activeTab === 'available'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
                }`}
              >
                {counts.available > 0 && (
                  <span className="w-2 h-2 rounded-full bg-blue-300 animate-ping inline-block" />
                )}
                <span>Available Orders</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === 'available'
                      ? 'bg-blue-700 text-white'
                      : 'bg-blue-100 text-blue-800'
                  }`}
                >
                  {counts.available}
                </span>
              </button>

              {/* Tab 2: My Active Orders */}
              <button
                type="button"
                onClick={() => {
                  setActiveTab('my_active');
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
                  activeTab === 'my_active'
                    ? 'bg-amber-500 text-stone-950 shadow-xs'
                    : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
                }`}
              >
                <Flame className={`w-3.5 h-3.5 ${activeTab === 'my_active' ? 'text-stone-950' : 'text-amber-500'}`} />
                <span>My Active Orders</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === 'my_active'
                      ? 'bg-amber-600 text-stone-950'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {counts.myActive}
                </span>
              </button>

              {/* Tab 3: Shift History (Completed) */}
              <button
                type="button"
                onClick={() => {
                  setActiveTab('my_completed');
                  setMySubFilter('all');
                }}
                className={`px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'my_completed'
                    ? 'bg-stone-800 text-white shadow-xs'
                    : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-50'
                }`}
              >
                <span>Completed History</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    activeTab === 'my_completed'
                      ? 'bg-stone-700 text-stone-200'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {counts.allCompleted}
                </span>
              </button>
            </div>

            {/* Quick Search - Full width on phone, 64 on desktop */}
            <div className="relative w-full md:w-64">
              <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search table, item, customer..."
                className="w-full pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-hidden focus:border-amber-500 shadow-2xs"
              />
            </div>
          </div>

          {/* Sub-filter chips for My Active Orders */}
          {activeTab === 'my_active' && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-stone-100 text-xs">
              <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mr-1">Filter:</span>
              <button
                type="button"
                onClick={() => setMySubFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  mySubFilter === 'all'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                All Active ({counts.myActive})
              </button>
              <button
                type="button"
                onClick={() => setMySubFilter('accepted')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  mySubFilter === 'accepted'
                    ? 'bg-purple-700 text-white'
                    : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200'
                }`}
              >
                <span>Accepted</span>
                <span className="text-[10px]">({counts.myAccepted})</span>
              </button>
              <button
                type="button"
                onClick={() => setMySubFilter('preparing')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  mySubFilter === 'preparing'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                }`}
              >
                <Flame className="w-3 h-3 text-amber-500" />
                <span>Preparing</span>
                <span className="text-[10px]">({counts.myPreparing})</span>
              </button>
              <button
                type="button"
                onClick={() => setMySubFilter('ready')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                  mySubFilter === 'ready'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                }`}
              >
                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                <span>Ready</span>
                <span className="text-[10px]">({counts.myReady})</span>
              </button>
            </div>
          )}

          {/* Sub-filter chips for Completed History */}
          {activeTab === 'my_completed' && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-stone-100 text-xs">
              <span className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mr-1">History:</span>
              <button
                type="button"
                onClick={() => setHistoryFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  historyFilter === 'all'
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                All Completed ({counts.allCompleted})
              </button>
              <button
                type="button"
                onClick={() => setHistoryFilter('mine')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  historyFilter === 'mine'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200'
                }`}
              >
                Prepared by Me ({counts.myCompleted})
              </button>
            </div>
          )}
        </div>
      </header>

      {/* 3. ORDER CARDS GRID (TABLET & TOUCH FRIENDLY, 100% WIDTH ONE-VIEW ON MOBILE) */}
      <main className="flex-1 p-3 sm:p-6 overflow-y-auto w-full max-w-7xl mx-auto">
        {/* Availability Notice Banner if Chef is marked Unavailable */}
        {!isChefAvailable && (
          <div className="mb-4 p-4 rounded-2xl bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-950 shadow-2xs">
            <div className="flex items-start sm:items-center gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
              <div>
                <p className="font-bold text-sm text-amber-900">You are currently marked as UNAVAILABLE</p>
                <p className="text-xs text-amber-800">
                  You cannot claim new customer orders while marked unavailable. Click "Set Available Now" when ready to take orders.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleToggleMyAvailability}
              disabled={updatingAvailability}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shrink-0 cursor-pointer shadow-xs transition-colors self-start sm:self-auto"
            >
              {updatingAvailability ? 'Updating...' : 'Set Available Now'}
            </button>
          </div>
        )}

        {/* Smart Batch Cooking Opportunities Banner (Section 9) */}
        {batchOpportunities.length > 0 && (
          <div className="mb-4 p-4 rounded-3xl bg-amber-500/10 border border-amber-500/30 text-stone-900 shadow-2xs">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-5 h-5 text-amber-600 shrink-0" />
              <h4 className="font-display font-black text-sm text-stone-900">
                Smart Batch Cooking Opportunities Detected ({batchOpportunities.length})
              </h4>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {batchOpportunities.map((b, idx) => (
                <div key={idx} className="p-3 bg-white rounded-2xl border border-amber-200/80 shadow-2xs space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-xs text-stone-900 truncate">
                      {b.totalQty}× {b.dishName}
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                      Save ~{b.timeSaved}m
                    </span>
                  </div>
                  <p className="text-[11px] text-stone-600">
                    Tables: <strong className="text-amber-800">{b.tables.join(', ')}</strong> ({b.orderIds.join(', ')})
                  </p>
                  <p className="text-[10px] text-stone-500 font-mono">
                    Batch time: ~{b.estimatedBatchTime}m (vs ~{b.totalQty * 12}m separately)
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-stone-500">
            <div className="w-10 h-10 border-3 border-amber-500 border-t-transparent rounded-full animate-spin mb-4" />
            <p className="text-sm font-semibold">Connecting to live kitchen feed...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-stone-500 text-center max-w-md mx-auto p-6 bg-white rounded-3xl border border-stone-200 shadow-2xs">
            <div className="w-16 h-16 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mb-4">
              <UtensilsCrossed className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-stone-900">
              {activeTab === 'available'
                ? 'No Available Orders'
                : activeTab === 'my_active'
                ? 'No Active Orders'
                : 'No Completed Orders in History'}
            </h3>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">
              {activeTab === 'available'
                ? 'All incoming customer orders have been accepted or no new orders have arrived yet. Fresh orders will appear here automatically.'
                : activeTab === 'my_active'
                ? mySubFilter === 'all'
                  ? "You don't have any active orders right now. Check the 'Available Orders' tab to claim incoming orders!"
                  : `You don't have any orders currently in "${mySubFilter.toUpperCase()}" status.`
                : 'Orders you prepare and mark ready will be listed in shift history once served by the admin.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5 w-full">
            {filteredOrders.map((order) => {
              const elapsedMinutes = getElapsedMinutes(order.createdAt);
              const isUrgent = elapsedMinutes > 20 && order.status !== 'Ready' && order.status !== 'Completed';
              const statusTracker = getTimeInStatus(order);

              // Determine border and theme color based on status
              let statusBadgeBg = 'bg-stone-100 text-stone-700 border-stone-200';
              let statusBorder = 'border-stone-200';
              if (order.status === 'New') {
                statusBadgeBg = 'bg-blue-100 text-blue-800 border-blue-300';
                statusBorder = 'border-blue-300 ring-2 ring-blue-100';
              } else if (order.status === 'Accepted') {
                statusBadgeBg = 'bg-purple-100 text-purple-800 border-purple-300';
                statusBorder = 'border-purple-300';
              } else if (order.status === 'Preparing') {
                statusBadgeBg = 'bg-amber-100 text-amber-800 border-amber-300 animate-pulse';
                statusBorder = 'border-amber-300 ring-2 ring-amber-100';
              } else if (order.status === 'Ready') {
                statusBadgeBg = 'bg-emerald-100 text-emerald-800 border-emerald-300';
                statusBorder = 'border-emerald-300 ring-2 ring-emerald-100';
              } else if (order.status === 'Cancelled') {
                statusBadgeBg = 'bg-rose-100 text-rose-800 border-rose-300';
                statusBorder = 'border-rose-200 opacity-80';
              }

              const isTakeaway = order.orderType === 'Takeaway' ||
                (Boolean(order.tableNumber) && /takeaway|pickup|parcel/i.test(order.tableNumber)) ||
                order.tableNumber === '00';
              const cleanTableNum = order.tableNumber
                ? order.tableNumber.replace(/[^0-9]/g, '').replace(/^0+/, '') || order.tableNumber.replace(/[^0-9]/g, '') || order.tableNumber
                : '';

              return (
                <div
                  key={order.id}
                  className={`bg-white rounded-3xl border ${statusBorder} flex flex-col justify-between overflow-hidden shadow-xs hover:shadow-md transition-all duration-200 w-full`}
                >
                  {/* Card Top: Table & Order ID Header */}
                  <div className="p-3.5 sm:p-4 bg-stone-50/80 border-b border-stone-100 flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-3 min-w-0">
                      {isTakeaway ? (
                        <div className="w-16 h-12 rounded-2xl bg-amber-500 text-stone-950 flex flex-col items-center justify-center font-black shadow-xs shrink-0 px-1 text-center select-none">
                          <span className="text-[9px] tracking-wider uppercase font-extrabold leading-tight">Takeaway</span>
                          <span className="text-[10px] font-black uppercase leading-tight text-stone-900">Pickup</span>
                        </div>
                      ) : (
                        <div className="w-12 h-12 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center font-black shadow-xs shrink-0 select-none">
                          <span className="text-2xl font-display font-black leading-none">{cleanTableNum || order.tableNumber}</span>
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black font-mono text-stone-900">#{order.id}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${statusBadgeBg}`}>
                            {order.status}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600 flex items-center gap-1.5 mt-0.5 truncate">
                          <span className="font-semibold text-stone-900 truncate">{order.customerName}</span>
                          <span className="px-1.5 py-0.5 rounded-md bg-stone-100 text-stone-600 font-mono text-[10px] uppercase font-bold shrink-0">
                            {order.orderType || 'Dine In'}
                          </span>
                        </p>
                      </div>
                    </div>

                    {/* Elapsed Time Callout */}
                    <div className="text-right shrink-0">
                      <div className={`flex items-center justify-end gap-1 text-xs font-mono font-bold ${
                        isUrgent ? 'text-rose-600 animate-bounce' : 'text-stone-500'
                      }`}>
                        <Timer className="w-3.5 h-3.5" />
                        <span>{elapsedMinutes}m ago</span>
                      </div>
                      <span className="text-[10px] text-stone-400 font-mono block">
                        {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>

                  {/* 29-Minute Maximum Operational Prep Target Monitor (Section 10) */}
                  {order.status !== 'Completed' && order.status !== 'Cancelled' && (
                    <div
                      className={`px-3.5 py-1.5 flex items-center justify-between text-xs font-bold border-b ${
                        elapsedMinutes > 29
                          ? 'bg-rose-600 text-white animate-pulse'
                          : elapsedMinutes >= 20
                          ? 'bg-amber-100 text-amber-950 border-amber-200'
                          : 'bg-emerald-50 text-emerald-900 border-emerald-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0 truncate">
                        {elapsedMinutes > 29 ? (
                          <AlertCircle className="w-4 h-4 text-white shrink-0" />
                        ) : (
                          <Timer className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="text-[11px] uppercase tracking-wider truncate">
                          {elapsedMinutes > 29
                            ? `TARGET BREACHED: 29m Limit Exceeded (+${elapsedMinutes - 29}m delay)`
                            : `Prep Target: < 29m (${29 - elapsedMinutes}m remaining)`}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono shrink-0 font-black">
                        {elapsedMinutes > 29 ? 'EXPEDITE' : 'ON TRACK'}
                      </span>
                    </div>
                  )}

                  {/* Time in Status Performance Tracker (For ACCEPTED & PREPARING) */}
                  {statusTracker && (
                    <div
                      className={`px-3.5 py-2 flex items-center justify-between text-xs font-semibold border-b transition-colors ${
                        statusTracker.isUrgent
                          ? 'bg-rose-50 border-rose-200 text-rose-900 animate-pulse'
                          : statusTracker.isWarning
                          ? 'bg-amber-50 border-amber-200 text-amber-950'
                          : order.status === 'Accepted'
                          ? 'bg-purple-50/90 border-purple-200 text-purple-900'
                          : 'bg-amber-50/70 border-amber-200 text-amber-950'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {statusTracker.isUrgent ? (
                          <Flame className="w-4 h-4 text-rose-600 shrink-0 animate-bounce" />
                        ) : statusTracker.isWarning ? (
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                        ) : (
                          <Clock
                            className={`w-4 h-4 shrink-0 ${
                              order.status === 'Accepted' ? 'text-purple-600' : 'text-amber-600'
                            }`}
                          />
                        )}
                        <span className="text-[11px] font-bold uppercase tracking-wider truncate">
                          {statusTracker.label}
                        </span>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-black text-sm tracking-tight">
                          {statusTracker.durationText}
                        </span>
                        {statusTracker.isUrgent ? (
                          <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white font-black text-[9px] uppercase tracking-wider">
                            Delayed
                          </span>
                        ) : statusTracker.isWarning ? (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-stone-950 font-black text-[9px] uppercase tracking-wider">
                            Warning
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded-full bg-stone-200/80 text-stone-700 font-bold text-[9px] uppercase tracking-wider">
                            On Track
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Card Body: Ordered Items with Big High-Contrast Quantities */}
                  <div className="p-4 sm:p-5 flex-1 space-y-3.5">
                    {/* Item List */}
                    <div className="space-y-2">
                      {order.items.map((item, idx) => (
                        <div
                          key={idx}
                          className="p-3 rounded-2xl bg-stone-50 border border-stone-200/80 space-y-1.5"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center space-x-3 min-w-0">
                              <span className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-800 border border-amber-300 flex items-center justify-center font-mono font-black text-sm shrink-0">
                                ×{item.quantity}
                              </span>
                              <div className="min-w-0">
                                <p className="text-sm font-bold text-stone-900 leading-tight">
                                  {item.name}
                                </p>
                                <p className="text-[11px] text-stone-500 font-mono">
                                  Rs. {item.price.toLocaleString()} each
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Selected Customization Tags for the Chef */}
                          {item.selectedCustomizations && item.selectedCustomizations.length > 0 && (
                            <div className="pl-11 flex flex-wrap gap-1.5 pt-1">
                              {item.selectedCustomizations.map((group, gIdx) => (
                                <div key={gIdx} className="flex flex-wrap gap-1 items-center">
                                  {group.selectedOptions.map((opt, oIdx) => {
                                    const isSpicy = group.groupName.toLowerCase().includes('spicy') || (opt.chillies !== undefined && opt.chillies > 0);
                                    return (
                                      <span
                                        key={oIdx}
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-semibold border ${
                                          isSpicy
                                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                                            : 'bg-amber-50 text-amber-900 border-amber-200'
                                        }`}
                                      >
                                        {isSpicy && <Flame className="w-3 h-3 text-rose-600 fill-rose-500" />}
                                        <span className="text-stone-500 font-normal">{group.groupName}:</span> {opt.name}
                                        {opt.priceDelta > 0 && (
                                          <span className="text-[10px] text-amber-700/80 font-mono">(+Rs.{opt.priceDelta})</span>
                                        )}
                                      </span>
                                    );
                                  })}
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Item-specific Special Instructions */}
                          {item.specialInstructions && (
                            <div className="ml-11 mt-1 p-2 rounded-xl bg-amber-50/80 border border-amber-300/80 text-[11px] text-amber-950 flex items-start gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-bold text-amber-800">Note: </span>
                                <span className="font-medium italic">"{item.specialInstructions}"</span>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Special Instructions (from customer) */}
                    {order.orderNotes && (
                      <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950">
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 uppercase tracking-wider mb-1">
                          <Sparkles className="w-3.5 h-3.5 text-amber-600" /> Special Request:
                        </div>
                        <p className="text-xs text-amber-900 italic font-medium leading-relaxed break-words">
                          "{order.orderNotes}"
                        </p>
                      </div>
                    )}

                    {/* Kitchen Notes Section (Chef Notes) */}
                    {order.kitchenNotes && order.kitchenNotes.length > 0 && (
                      <div className="space-y-1.5 pt-1">
                        <div className="text-[10px] font-bold uppercase tracking-wider text-stone-500 flex items-center gap-1">
                          <MessageSquare className="w-3 h-3 text-amber-600" /> Kitchen Notes:
                        </div>
                        <div className="space-y-1">
                          {order.kitchenNotes.map((note) => (
                            <div
                              key={note.id}
                              className="text-xs bg-stone-50 border border-stone-200 p-2.5 rounded-xl text-stone-800"
                            >
                              <div className="flex items-center justify-between text-[10px] text-stone-400 mb-0.5">
                                <span className="font-bold text-amber-700">{note.chefName}</span>
                                <span className="font-mono">
                                  {new Date(note.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </div>
                              <p className="leading-snug break-words">{note.note}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Waiter Confirmed & Assigned Chef Info */}
                    {(order.confirmedByWaiterName || order.assignedChefName) && (
                      <div className="text-[11px] text-stone-500 flex items-center justify-between pt-1 border-t border-stone-100 gap-2 flex-wrap">
                        {order.confirmedByWaiterName && (
                          <span className="text-emerald-700 font-semibold">
                            Confirmed by: {order.confirmedByWaiterName}
                          </span>
                        )}
                        {order.assignedChefName && (
                          <span className="font-semibold text-stone-800 flex items-center gap-1 ml-auto">
                            <ChefHat className="w-3.5 h-3.5 text-amber-600" /> {order.assignedChefName}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Cancellation Reason if cancelled */}
                    {order.status === 'Cancelled' && order.cancellationReason && (
                      <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                        <span className="font-bold">Cancellation Reason: </span>
                        {order.cancellationReason}
                      </div>
                    )}
                  </div>

                  {/* Card Bottom: Tactile Action Buttons */}
                  <div className="p-3.5 sm:p-4 bg-stone-50/70 border-t border-stone-100 space-y-2">
                    {order.status === 'New' && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!isChefAvailable) {
                            handleToggleMyAvailability();
                            return;
                          }
                          handleUpdateStatus(order, 'Accepted');
                        }}
                        disabled={!!actionLoadingIds[order.id]}
                        className={`w-full py-3 px-4 rounded-2xl font-black text-sm shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                          !isChefAvailable
                            ? 'bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300'
                            : 'bg-blue-600 hover:bg-blue-500 active:scale-98 text-white'
                        }`}
                        title={!isChefAvailable ? 'Click to become Available and accept orders' : 'Accept order'}
                      >
                        {actionLoadingIds[order.id] ? (
                          <Loader2 className="w-4 h-4 animate-spin text-current" />
                        ) : !isChefAvailable ? (
                          <AlertCircle className="w-4 h-4 text-amber-700 stroke-[2.5]" />
                        ) : (
                          <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                        )}
                        <span>
                          {actionLoadingIds[order.id]
                            ? 'Accepting...'
                            : !isChefAvailable
                            ? 'Switch to Available to Accept'
                            : 'Accept Order'}
                        </span>
                      </button>
                    )}

                    {order.status === 'Accepted' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(order, 'Preparing')}
                        disabled={!!actionLoadingIds[order.id]}
                        className="w-full py-3.5 px-4 rounded-2xl bg-amber-500 hover:bg-amber-400 active:scale-98 text-stone-950 font-black text-sm sm:text-base shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {actionLoadingIds[order.id] ? (
                          <Loader2 className="w-5 h-5 animate-spin text-stone-950" />
                        ) : (
                          <Flame className="w-5 h-5 text-stone-950" />
                        )}
                        <span>{actionLoadingIds[order.id] ? 'Starting...' : 'Start Preparing'}</span>
                      </button>
                    )}

                    {order.status === 'Preparing' && (
                      <button
                        type="button"
                        onClick={() => handleUpdateStatus(order, 'Ready')}
                        disabled={!!actionLoadingIds[order.id]}
                        className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white font-black text-sm sm:text-base shadow-xs flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {actionLoadingIds[order.id] ? (
                          <Loader2 className="w-5 h-5 animate-spin text-white" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5 text-white" />
                        )}
                        <span>{actionLoadingIds[order.id] ? 'Marking Ready...' : 'Mark Ready'}</span>
                      </button>
                    )}

                    {order.status === 'Ready' && (
                      <div className="w-full py-3 px-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold text-xs sm:text-sm flex items-center justify-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>Waiting for Waiter to Serve</span>
                      </div>
                    )}

                    {order.status === 'Completed' && (
                      <div className="w-full py-2.5 px-3 rounded-xl bg-stone-100 border border-stone-200 text-stone-600 font-bold text-xs flex items-center justify-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-stone-500" />
                        <span>Completed</span>
                      </div>
                    )}

                    {/* Secondary Actions (Add Note, Cancel) */}
                    {order.status !== 'Completed' && order.status !== 'Cancelled' && (
                      <div className="flex items-center justify-between pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedOrderForNote(order);
                            setNewNoteText('');
                          }}
                          className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1 transition-colors cursor-pointer py-1"
                        >
                          <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                          <span>+ Add Kitchen Note</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setCancellingOrder(order);
                            setCancelReason('');
                          }}
                          className="text-xs font-bold text-rose-600 hover:text-rose-700 flex items-center gap-1 transition-colors cursor-pointer py-1"
                        >
                          <Ban className="w-3.5 h-3.5" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* 4. MODAL: ADD KITCHEN NOTE (LIGHT THEME) */}
      {selectedOrderForNote && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-stone-200 rounded-3xl w-full max-w-md p-5 sm:p-6 shadow-2xl relative max-w-[calc(100vw-2rem)]">
            <button
              type="button"
              onClick={() => setSelectedOrderForNote(null)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700 p-1"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-stone-900 text-base">Add Kitchen Note</h3>
                <p className="text-xs text-stone-500 truncate">
                  Order #{selectedOrderForNote.id} • Table {selectedOrderForNote.tableNumber}
                </p>
              </div>
            </div>

            <form onSubmit={handleAddNoteSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-stone-700 mb-1">
                  Note to Admin & Waiters:
                </label>
                <textarea
                  rows={3}
                  required
                  value={newNoteText}
                  onChange={(e) => setNewNoteText(e.target.value)}
                  placeholder="e.g. Chicken Kottu will take 15 minutes due to high volume."
                  className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-hidden focus:border-amber-500"
                />
              </div>

              {/* Quick suggestion pills */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Will take 15 mins',
                  'Chicken stock running low',
                  'Customer requested extra gravy',
                  'Preparation in final stage',
                ].map((quick) => (
                  <button
                    type="button"
                    key={quick}
                    onClick={() => setNewNoteText(quick)}
                    className="text-[11px] px-2.5 py-1 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-lg cursor-pointer transition-colors font-medium"
                  >
                    {quick}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedOrderForNote(null)}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={noteSubmitting || !newNoteText.trim()}
                  className="px-5 py-2 bg-amber-500 hover:bg-amber-400 active:scale-98 text-stone-950 rounded-xl text-xs font-black flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{noteSubmitting ? 'Posting...' : 'Post Note'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. MODAL: CANCEL ORDER WITH REASON (LIGHT THEME) */}
      {cancellingOrder && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-rose-200 rounded-3xl w-full max-w-md p-5 sm:p-6 shadow-2xl relative max-w-[calc(100vw-2rem)]">
            <button
              type="button"
              onClick={() => setCancellingOrder(null)}
              className="absolute top-4 right-4 text-stone-400 hover:text-stone-700 p-1"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center shrink-0">
                <Ban className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-stone-900 text-base">Cancel Order #{cancellingOrder.id}</h3>
                <p className="text-xs text-rose-700 font-medium truncate">Table {cancellingOrder.tableNumber} • Customer: {cancellingOrder.customerName}</p>
              </div>
            </div>

            <form onSubmit={handleCancelOrderSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-stone-700 mb-1">
                  Reason for Cancellation:
                </label>
                <input
                  type="text"
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Ingredients out of stock / Customer requested"
                  className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-hidden focus:border-rose-500"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCancellingOrder(null)}
                  className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={cancelSubmitting || !cancelReason.trim()}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
                >
                  <span>{cancelSubmitting ? 'Cancelling...' : 'Confirm Cancellation'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 6. MODAL: DISH AVAILABILITY (CHEF TOGGLES SOLD OUT ITEMS) */}
      {showAvailabilityModal && (
        <div className="fixed inset-0 z-50 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white border border-stone-200 rounded-3xl w-full max-w-2xl max-h-[85vh] flex flex-col shadow-2xl relative overflow-hidden max-w-[calc(100vw-2rem)]">
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-stone-150 flex items-center justify-between bg-stone-50/70">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                  <UtensilsCrossed className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900 text-base">Kitchen Dish Availability</h3>
                  <p className="text-xs text-stone-500">Toggle items on/off. Instant live sync to customer menu.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAvailabilityModal(false)}
                className="text-stone-400 hover:text-stone-700 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* List */}
            <div className="p-3 sm:p-5 flex-1 overflow-y-auto divide-y divide-stone-100">
              {foodItems.map((item) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center space-x-3 min-w-0">
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover border border-stone-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-stone-900 truncate">{item.name}</p>
                      <p className="text-[11px] text-stone-500 font-mono">Rs. {item.price.toLocaleString()}</p>
                    </div>
                  </div>

                  {/* Toggle Button */}
                  <button
                    type="button"
                    onClick={() => handleToggleAvailability(item)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer shrink-0 ${
                      item.isAvailable
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800 hover:bg-emerald-100'
                        : 'bg-rose-50 border-rose-300 text-rose-800 hover:bg-rose-100'
                    }`}
                  >
                    {item.isAvailable ? (
                      <>
                        <ToggleRight className="w-4 h-4 text-emerald-600" />
                        <span>Available</span>
                      </>
                    ) : (
                      <>
                        <ToggleLeft className="w-4 h-4 text-rose-600" />
                        <span>Sold Out</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-stone-150 bg-stone-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-[11px] text-stone-500 leading-tight">
                Unavailable items are immediately hidden or disabled on customer order screens.
              </span>
              <button
                type="button"
                onClick={() => setShowAvailabilityModal(false)}
                className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-stone-950 rounded-xl text-xs font-black cursor-pointer shadow-xs self-end sm:self-auto"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. NON-BLOCKING TOAST NOTIFICATION */}
      {toastNotification && (
        <div
          className={`fixed bottom-5 right-5 z-50 py-3 px-4 rounded-2xl shadow-xl flex items-center gap-3 border transition-all animate-in fade-in slide-in-from-bottom-3 max-w-sm ${
            toastNotification.type === 'error'
              ? 'bg-rose-900 text-white border-rose-700'
              : toastNotification.type === 'info'
              ? 'bg-blue-900 text-white border-blue-700'
              : 'bg-stone-900 text-white border-stone-800'
          }`}
        >
          {toastNotification.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
          ) : toastNotification.type === 'info' ? (
            <Info className="w-5 h-5 text-blue-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          )}
          <span className="text-xs font-semibold leading-snug">{toastNotification.message}</span>
          <button
            type="button"
            onClick={() => setToastNotification(null)}
            className="p-1 hover:bg-white/10 rounded-lg text-white/70 hover:text-white ml-auto cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
};
