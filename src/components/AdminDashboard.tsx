import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  LayoutDashboard,
  UtensilsCrossed,
  ShoppingBag,
  Tags,
  QrCode,
  Settings as SettingsIcon,
  Plus,
  Edit2,
  Trash2,
  CheckCircle,
  Clock,
  AlertCircle,
  ExternalLink,
  MessageSquare,
  LogOut,
  Download,
  Printer,
  Search,
  Eye,
  EyeOff,
  RefreshCw,
  Upload,
  Camera,
  Image as ImageIcon,
  Menu,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Check,
  Filter,
  ChefHat,
  Flame,
  CheckCircle2,
  UserCheck,
  UserX,
  KeyRound,
  ShieldAlert,
  Users,
  Receipt,
  Send,
  FileText,
  Share2,
  ArrowLeft,
  Loader2,
  Banknote,
  CreditCard,
  RotateCcw,
  Calendar,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  Category,
  FoodItem,
  RestaurantTable,
  RestaurantSettings,
  Order,
  DashboardStats,
  OrderStatus,
  ChefUser,
  KitchenActivityLog,
  KitchenNote,
  CustomizationGroup,
  CustomizationOption,
  WhatsAppBillingStatus,
  Receipt as ReceiptType,
  RefundRecord,
  TableReservation,
  OrderItem,
  WaiterUser,
} from '../types/foody';
import {
  fetchStats,
  fetchOrders,
  updateOrderStatus,
  serveOrder,
  sendWhatsAppBill,
  updateOrderBillingStatus,
  reassignChef,
  resetChefPassword,
  fetchTestOrders,
  deleteTestOrders,
  fetchFoodItems,
  createFoodItem,
  updateFoodItem,
  deleteFoodItem,
  updateFoodCustomizations,
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  fetchTables,
  createTable,
  updateTable,
  deleteTable,
  fetchSettings,
  updateSettings,
  setAuthToken,
  fetchChefs,
  createChef,
  updateChef,
  deleteChef,
  toggleChefAvailability,
  fetchKitchenActivity,
  confirmOrderToKitchen,
  fetchReceipts,
  fetchReceipt,
  fetchRefunds,
  fetchReservations,
  updateReservationStatus,
  deleteReservation,
  createReservation,
  fetchWaiters,
  createWaiter,
  updateWaiter,
  deleteWaiter,
  assignWaiterToOrder,
} from '../api/client';
import { generateFinalBillText, formatPhoneForWhatsApp } from '../data/customizationDefaults';
import { realtimeManager, playOrderNotificationSound } from '../services/realtime';
import { FoodVisual } from './FoodVisual';
import { MenuCustomizationManager } from './MenuCustomizationManager';
import { ReceiptModal } from './ReceiptModal';
import { RefundModal } from './RefundModal';
import { PaymentModal } from './PaymentModal';
import { OrderLoadChart } from './OrderLoadChart';

interface AdminDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  onLogout: () => void;
}

type TabType = 'overview' | 'orders' | 'billing' | 'reservations' | 'refunds' | 'kitchen' | 'chefs' | 'waiters' | 'food' | 'customizations' | 'categories' | 'tables' | 'settings';

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ isOpen, onClose, onLogout }) => {
  const [activeTab, setActiveTab] = useState<TabType>('overview');

  // Data states
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [foodItems, setFoodItems] = useState<FoodItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [settings, setSettings] = useState<RestaurantSettings | null>(null);

  // Reservations state
  const [reservations, setReservations] = useState<TableReservation[]>([]);
  const [reservationFilter, setReservationFilter] = useState<string>('all');
  const [isAddReservationModalOpen, setIsAddReservationModalOpen] = useState(false);
  const [newResForm, setNewResForm] = useState({
    customerName: '',
    customerPhone: '',
    customerEmail: '',
    reservationDate: new Date().toISOString().slice(0, 10),
    reservationTime: '19:30',
    guestCount: 2,
    tableId: '',
    tableNumber: 'Table 01',
    specialRequests: '',
  });

  // Receipts & Refunds state
  const [receiptsList, setReceiptsList] = useState<ReceiptType[]>([]);
  const [refundsList, setRefundsList] = useState<RefundRecord[]>([]);

  // Payment, Refund & Receipt modals
  const [paymentModalOrder, setPaymentModalOrder] = useState<Order | null>(null);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);

  const [refundModalOrder, setRefundModalOrder] = useState<Order | null>(null);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);

  const [receiptModalReceipt, setReceiptModalReceipt] = useState<ReceiptType | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);

  // Kitchen & Chef states
  const [chefs, setChefs] = useState<ChefUser[]>([]);
  const [kitchenActivities, setKitchenActivities] = useState<KitchenActivityLog[]>([]);
  const [isChefModalOpen, setIsChefModalOpen] = useState(false);
  const [chefSubView, setChefSubView] = useState<'list' | 'create' | 'edit'>('list');
  const [editingChef, setEditingChef] = useState<Partial<ChefUser> & { password?: string } | null>(null);
  const [chefFormSubmitting, setChefFormSubmitting] = useState(false);
  const [activityFilter, setActivityFilter] = useState<'all' | 'accepted' | 'preparing' | 'ready'>('all');

  // Waiter states
  const [waiters, setWaiters] = useState<WaiterUser[]>([]);
  const [waiterSubView, setWaiterSubView] = useState<'list' | 'create' | 'edit'>('list');
  const [editingWaiter, setEditingWaiter] = useState<WaiterUser | null>(null);
  const [waiterFormName, setWaiterFormName] = useState('');
  const [waiterFormUsername, setWaiterFormUsername] = useState('');
  const [waiterFormPassword, setWaiterFormPassword] = useState('');
  const [waiterFormPhone, setWaiterFormPhone] = useState('');
  const [waiterFormStatus, setWaiterFormStatus] = useState<'available' | 'busy' | 'offline'>('available');

  // Chef management extras
  const [resetPasswordChef, setResetPasswordChef] = useState<ChefUser | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState('');
  const [reassigningChef, setReassigningChef] = useState<ChefUser | null>(null);
  const [targetReassignChefId, setTargetReassignChefId] = useState('');

  // 3 Test Orders Cleanup state
  const [testOrders, setTestOrders] = useState<Order[]>([]);
  const [isDeleteTestOrdersModalOpen, setIsDeleteTestOrdersModalOpen] = useState(false);
  const [deletingTestOrders, setDeletingTestOrders] = useState(false);

  const [loading, setLoading] = useState(false);
  const [searchFilter, setSearchFilter] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');

  // Modals for editing / adding
  const [editingFood, setEditingFood] = useState<Partial<FoodItem> | null>(null);
  const [isFoodModalOpen, setIsFoodModalOpen] = useState(false);

  const [editingCategory, setEditingCategory] = useState<Partial<Category> | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);

  const [newTableNum, setNewTableNum] = useState('');
  const [newTableCapacity, setNewTableCapacity] = useState('4');

  // Selected order details viewer
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Final Billing states
  const [billingFilterStatus, setBillingFilterStatus] = useState<string>('all');
  const [billingSearch, setBillingSearch] = useState<string>('');
  const [previewingBillOrder, setPreviewingBillOrder] = useState<Order | null>(null);
  const [serveCompletedOrder, setServeCompletedOrder] = useState<Order | null>(null);
  const [sendingBillId, setSendingBillId] = useState<string | null>(null);

  // Settings form
  const [settingsForm, setSettingsForm] = useState<Partial<RestaurantSettings>>({});
  const [settingsSuccess, setSettingsSuccess] = useState(false);

  // Action feedback message
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Mobile Navigation Drawer (hidden by default on mobile, swipe left/right to toggle)
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const touchStartXRef = useRef<number>(0);
  const touchStartYRef = useRef<number>(0);

  // Swipe gesture detection
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const deltaX = e.changedTouches[0].clientX - touchStartXRef.current;
    const deltaY = e.changedTouches[0].clientY - touchStartYRef.current;

    // Horizontal swipe threshold: at least 50px horizontally and less than 80px vertically
    if (Math.abs(deltaY) < 80) {
      if (deltaX > 50 && touchStartXRef.current < 90) {
        // Swiped from left edge to right -> OPEN mobile navigation
        setIsMobileNavOpen(true);
      } else if (deltaX < -50 && isMobileNavOpen) {
        // Swiped from right to left -> CLOSE mobile navigation
        setIsMobileNavOpen(false);
      }
    }
  };

  const showFeedback = (text: string, type: 'success' | 'error' = 'success') => {
    setFeedback({ text, type });
    setTimeout(() => setFeedback(null), 3500);
  };

  // Image Upload Handler
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 12 * 1024 * 1024) {
      showFeedback('Image file is too large. Please select an image under 12MB', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_DIM = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_DIM) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          }
        } else {
          if (height > MAX_DIM) {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
          setEditingFood((prev) => (prev ? { ...prev, image: compressedDataUrl } : null));
          showFeedback('Product image uploaded and attached to dish');
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Refresh all dashboard data
  const loadDashboardData = async () => {
    setLoading(true);
    try {
      const [sData, oData, fData, cData, tData, setts, chefsData, activitiesData] = await Promise.all([
        fetchStats().catch(() => null),
        fetchOrders().catch(() => []),
        fetchFoodItems().catch(() => []),
        fetchCategories().catch(() => []),
        fetchTables().catch(() => []),
        fetchSettings().catch(() => null),
        fetchChefs().catch(() => []),
        fetchKitchenActivity().catch(() => []),
      ]);
      setStats(sData);
      setOrders(oData);
      setFoodItems(fData);
      setCategories(cData);
      setTables(tData);
      setChefs(chefsData);
      setKitchenActivities(activitiesData);
      fetchTestOrders().then((r) => setTestOrders(r.testOrders || [])).catch(() => {});
      fetchReservations().then(setReservations).catch(() => {});
      fetchReceipts().then(setReceiptsList).catch(() => {});
      fetchRefunds().then(setRefundsList).catch(() => {});
      fetchWaiters().then(setWaiters).catch(() => {});
      if (setts) {
        setSettings(setts);
        setSettingsForm(setts);
      }
    } catch (err) {
      console.error('Error fetching admin data:', err);
    } finally {
      setLoading(false);
    }
  };

  const activeTabRef = useRef<TabType>(activeTab);
  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    if (isOpen) {
      loadDashboardData();

      const unsubscribe = realtimeManager.subscribe((event) => {
        if (event.type === 'order_created' && event.data?.order) {
          const newOrder = event.data.order;
          setOrders((prev) => {
            if (prev.some((o) => o.id === newOrder.id)) return prev;
            return [newOrder, ...prev];
          });
          playOrderNotificationSound();
          showFeedback(`🔔 New Order #${newOrder.id} received from ${newOrder.customerName} (${newOrder.tableNumber})!`);
          fetchKitchenActivity().then(setKitchenActivities).catch(() => {});
          if (event.data.stats) {
            setStats(event.data.stats);
          } else {
            fetchStats().then((s) => setStats(s)).catch(() => {});
          }
        } else if (
          (event.type === 'order_status_updated' ||
            event.type === 'order_confirmed_to_kitchen' ||
            event.type === 'order_declined_by_waiter' ||
            event.type === 'kitchen_order_accepted' ||
            event.type === 'kitchen_order_ready' ||
            event.type === 'order_served') &&
          event.data?.order
        ) {
          const updated = event.data.order;
          setOrders((prev) => {
            const exists = prev.some((o) => o.id === updated.id);
            return exists ? prev.map((o) => (o.id === updated.id ? updated : o)) : [updated, ...prev];
          });
          if (selectedOrder && selectedOrder.id === updated.id) {
            setSelectedOrder(updated);
          }
          fetchKitchenActivity().then(setKitchenActivities).catch(() => {});
          if (event.type === 'order_status_updated' && updated.status === 'Ready') {
            showFeedback(`✅ Order #${updated.id} is marked READY for serving by the kitchen!`, 'success');
          } else if (event.type === 'order_declined_by_waiter') {
            showFeedback(
              `Order #${updated.id} declined by ${updated.declinedByWaiterName || 'Waiter'}: "${updated.cancellationReason || ''}"`,
              'error'
            );
          }
          if (event.data.stats) {
            setStats(event.data.stats);
          } else {
            fetchStats().then((s) => setStats(s)).catch(() => {});
          }
        } else if (event.type === 'orders_updated') {
          fetchOrders().then(setOrders).catch(() => {});
          fetchStats().then((s) => setStats(s)).catch(() => {});
          fetchKitchenActivity().then(setKitchenActivities).catch(() => {});
        } else if (event.type === 'kitchen_note_added' && event.data?.order) {
          const updated = event.data.order;
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          if (selectedOrder && selectedOrder.id === updated.id) {
            setSelectedOrder(updated);
          }
          fetchKitchenActivity().then(setKitchenActivities).catch(() => {});
          showFeedback(`📝 Kitchen Note added on Order #${updated.id} by chef`);
        } else if (event.type === 'payment_updated' && event.data?.order) {
          const updated = event.data.order;
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          if (selectedOrder && selectedOrder.id === updated.id) {
            setSelectedOrder(updated);
          }
          fetchReceipts().then(setReceiptsList).catch(() => {});
          fetchStats().then((s) => setStats(s)).catch(() => {});
          showFeedback(`💳 Order #${updated.id} marked PAID! Official receipt stored.`, 'success');
        } else if (event.type === 'refund_processed' && event.data?.order) {
          const updated = event.data.order;
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          if (selectedOrder && selectedOrder.id === updated.id) {
            setSelectedOrder(updated);
          }
          fetchReceipts().then(setReceiptsList).catch(() => {});
          fetchRefunds().then(setRefundsList).catch(() => {});
          fetchStats().then((s) => setStats(s)).catch(() => {});
          showFeedback(`↩️ Refund recorded for Order #${updated.id}. Ledger updated.`, 'success');
        } else if (event.type === 'receipt_created') {
          fetchReceipts().then(setReceiptsList).catch(() => {});
        } else if (event.type === 'reservation_created' || event.type === 'reservation_updated') {
          fetchReservations().then(setReservations).catch(() => {});
          if (event.type === 'reservation_created' && event.data?.reservation) {
            showFeedback(`📅 New Table Booking: ${event.data.reservation.customerName} (${event.data.reservation.tableNumber || 'Table'})!`, 'success');
          }
        } else if (event.type === 'menu_updated') {
          if (event.data?.foodItems) {
            setFoodItems(event.data.foodItems);
          } else {
            fetchFoodItems().then(setFoodItems).catch(() => {});
          }
        } else if (event.type === 'categories_updated') {
          if (event.data?.categories) {
            setCategories(event.data.categories);
          }
        } else if (event.type === 'tables_updated') {
          if (event.data?.tables) {
            setTables(event.data.tables);
          }
        } else if (event.type === 'settings_updated') {
          if (event.data?.settings) {
            setSettings(event.data.settings);
            // Do NOT overwrite user's form if currently viewing/editing settings
            if (activeTabRef.current !== 'settings') {
              setSettingsForm(event.data.settings);
            }
          }
        }
      });

      return () => {
        unsubscribe();
      };
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const getOrderStatusBadgeClass = (status: OrderStatus) => {
    switch (status) {
      case 'New':
        return 'bg-blue-100 text-blue-800 border border-blue-200';
      case 'Accepted':
        return 'bg-purple-100 text-purple-800 border border-purple-200';
      case 'Preparing':
        return 'bg-amber-100 text-amber-900 border border-amber-300';
      case 'Ready':
        return 'bg-emerald-100 text-emerald-900 border border-emerald-300';
      case 'Completed':
        return 'bg-stone-100 text-stone-700 border border-stone-200';
      case 'Cancelled':
        return 'bg-rose-100 text-rose-800 border border-rose-200';
      default:
        return 'bg-stone-100 text-stone-700 border border-stone-200';
    }
  };

  // Order status actions
  const handleStatusChange = async (orderId: string, newStatus: OrderStatus) => {
    try {
      const updated = await updateOrderStatus(orderId, newStatus);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder(updated);
      }
      showFeedback(`Order ${orderId} status changed to ${newStatus}`);
      fetchStats().then((s) => setStats(s)).catch(() => {});
      fetchKitchenActivity().then(setKitchenActivities).catch(() => {});
    } catch (err: any) {
      showFeedback(err.message || 'Failed to update order status', 'error');
    }
  };

  // Kitchen dispatch / confirm order
  const handleConfirmKitchenOrder = async (orderId: string) => {
    try {
      const updated = await confirmOrderToKitchen(orderId, true);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder(updated);
      }
      showFeedback(`Order #${orderId} sent and confirmed to Kitchen KDS station`);
      fetchKitchenActivity().then(setKitchenActivities).catch(() => {});
    } catch (err: any) {
      showFeedback(err.message || 'Failed to dispatch order to kitchen', 'error');
    }
  };

  // Dedicated Admin Serve Handler (Validates READY status, updates to COMPLETED)
  const handleServeOrder = async (orderId: string) => {
    try {
      const updatedOrder = await serveOrder(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder(updatedOrder);
      }
      setServeCompletedOrder(updatedOrder);
      showFeedback(`Order #${orderId} marked as COMPLETED & SERVED! Final bill generated.`, 'success');
      fetchStats().then(setStats).catch(() => {});
      fetchKitchenActivity().then(setKitchenActivities).catch(() => {});
      fetchChefs().then(setChefs).catch(() => {});
    } catch (err: any) {
      showFeedback(err.message || 'Failed to serve order', 'error');
    }
  };

  // WhatsApp Final Billing Handlers (Sections 6, 7 & 8)
  const handleSendWhatsAppBill = async (order: Order) => {
    try {
      setSendingBillId(order.id);
      const res = await sendWhatsAppBill(order.id);
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      if (selectedOrder && selectedOrder.id === order.id) {
        setSelectedOrder(res.order);
      }
      if (previewingBillOrder && previewingBillOrder.id === order.id) {
        setPreviewingBillOrder(res.order);
      }
      if (serveCompletedOrder && serveCompletedOrder.id === order.id) {
        setServeCompletedOrder(res.order);
      }

      if (res.customerWhatsAppUrl) {
        window.open(res.customerWhatsAppUrl, '_blank');
      }
      showFeedback(`WhatsApp opened with official bill for ${order.customerName} (${order.customerPhone})`, 'success');
    } catch (err: any) {
      showFeedback(err.message || 'Failed to send WhatsApp bill', 'error');
    } finally {
      setSendingBillId(null);
    }
  };

  const handleUpdateBillingStatus = async (orderId: string, status: WhatsAppBillingStatus) => {
    try {
      const updated = await updateOrderBillingStatus(orderId, status);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder(updated);
      }
      if (previewingBillOrder && previewingBillOrder.id === orderId) {
        setPreviewingBillOrder(updated);
      }
      if (serveCompletedOrder && serveCompletedOrder.id === orderId) {
        setServeCompletedOrder(updated);
      }
      showFeedback(`Billing status updated to "${status.replace('_', ' ').toUpperCase()}"`, 'success');
    } catch (err: any) {
      showFeedback(err.message || 'Failed to update billing status', 'error');
    }
  };

  const handlePrintFinalBill = (order: Order) => {
    const billText = order.finalBillText || generateFinalBillText(order, settings || undefined);
    const printWindow = window.open('', '_blank', 'width=450,height=650');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head>
            <title>Receipt - Order #${order.id}</title>
            <style>
              body { font-family: monospace; white-space: pre; padding: 20px; font-size: 13px; line-height: 1.4; color: #111; }
              @media print { body { padding: 0; } }
            </style>
          </head>
          <body>${billText}</body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    }
  };

  const handleDownloadFinalBill = (order: Order) => {
    const billText = order.finalBillText || generateFinalBillText(order, settings || undefined);
    const element = document.createElement('a');
    const file = new Blob([billText], { type: 'text/plain;charset=utf-8' });
    element.href = URL.createObjectURL(file);
    element.download = `FOODY-Bill-Order-${order.id}.txt`;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    showFeedback(`Downloaded receipt for Order #${order.id}`, 'success');
  };

  // Payment, Refund & Receipt Handlers
  const handleOpenPaymentModal = (order: Order) => {
    setPaymentModalOrder(order);
    setIsPaymentModalOpen(true);
  };

  const handleOpenRefundModal = (order: Order) => {
    setRefundModalOrder(order);
    setIsRefundModalOpen(true);
  };

  const handleOpenReceiptModal = async (order: Order) => {
    const existing = receiptsList.find((r) => r.orderId === order.id);
    if (existing) {
      setReceiptModalReceipt(existing);
      setIsReceiptModalOpen(true);
      return;
    }
    try {
      const res = await fetchReceipt(order.id);
      if (res) {
        setReceiptModalReceipt(res);
        setIsReceiptModalOpen(true);
      } else {
        showFeedback('No official receipt stored yet. Mark order as Paid first.', 'error');
      }
    } catch {
      showFeedback('No stored receipt found for this order', 'error');
    }
  };

  const handleReservationStatusChange = async (resId: string, status: TableReservation['status']) => {
    try {
      const res = await updateReservationStatus(resId, status);
      const updated = res.reservation;
      setReservations((prev) => prev.map((r) => (r.id === resId ? updated : r)));
      showFeedback(`Reservation status updated to "${status.toUpperCase()}"`, 'success');
      if (status === 'seated' && updated.preorderItems && updated.preorderItems.length > 0) {
        fetchOrders().then(setOrders).catch(() => {});
        showFeedback('Preordered food items automatically sent to kitchen display!', 'success');
      }
    } catch (err: any) {
      showFeedback(err.message || 'Failed to update reservation', 'error');
    }
  };

  const handleDeleteRes = async (resId: string) => {
    if (!confirm('Are you sure you want to delete this reservation?')) return;
    try {
      await deleteReservation(resId);
      setReservations((prev) => prev.filter((r) => r.id !== resId));
      showFeedback('Reservation deleted', 'success');
    } catch (err: any) {
      showFeedback(err.message || 'Failed to delete reservation', 'error');
    }
  };

  const handleCreateReservationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newResForm.customerName || !newResForm.customerPhone) {
      showFeedback('Please provide customer name and phone', 'error');
      return;
    }
    try {
      const res = await createReservation({
        customerName: newResForm.customerName.trim(),
        customerPhone: newResForm.customerPhone.trim(),
        customerEmail: newResForm.customerEmail?.trim() || undefined,
        reservationDate: newResForm.reservationDate,
        reservationTime: newResForm.reservationTime,
        guestCount: Number(newResForm.guestCount) || 2,
        tableId: newResForm.tableId || undefined,
        tableNumber: newResForm.tableNumber || undefined,
        specialRequests: newResForm.specialRequests?.trim() || undefined,
        status: 'confirmed',
      });
      const created = res.reservation;
      setReservations((prev) => [created, ...prev]);
      setIsAddReservationModalOpen(false);
      setNewResForm({
        customerName: '',
        customerPhone: '',
        customerEmail: '',
        reservationDate: new Date().toISOString().slice(0, 10),
        reservationTime: '19:30',
        guestCount: 2,
        tableId: '',
        tableNumber: 'Table 01',
        specialRequests: '',
      });
      showFeedback(`Reservation confirmed for ${created.customerName} on ${created.reservationDate}!`, 'success');
    } catch (err: any) {
      showFeedback(err.message || 'Failed to create reservation', 'error');
    }
  };

  const getPaymentStatusBadge = (status?: string) => {
    switch (status) {
      case 'paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle className="w-3 h-3 text-emerald-600" />
            <span>PAID</span>
          </span>
        );
      case 'partially_refunded':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
            <RotateCcw className="w-3 h-3 text-amber-600" />
            <span>PARTIAL REFUND</span>
          </span>
        );
      case 'refunded':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
            <RotateCcw className="w-3 h-3 text-rose-600" />
            <span>REFUNDED</span>
          </span>
        );
      case 'unpaid':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <AlertCircle className="w-3 h-3 text-rose-500" />
            <span>UNPAID</span>
          </span>
        );
    }
  };

  // 3 Test Orders Cleanup Handler
  const handleDeleteTestOrders = async () => {
    setDeletingTestOrders(true);
    try {
      const res = await deleteTestOrders();
      setTestOrders([]);
      setOrders((prev) => prev.filter((o) => !['FDY-0001', 'FDY-0002', 'FDY-0003'].includes(o.id)));
      setIsDeleteTestOrdersModalOpen(false);
      showFeedback(`Successfully deleted ${res.deletedCount || 3} test seed orders!`, 'success');
      fetchStats().then(setStats).catch(() => {});
    } catch (err: any) {
      showFeedback(err.message || 'Failed to delete test orders', 'error');
    } finally {
      setDeletingTestOrders(false);
    }
  };

  // Reset Chef Password Handler
  const handleResetChefPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetPasswordChef || !newPasswordInput.trim()) return;
    try {
      await resetChefPassword(resetPasswordChef.id, newPasswordInput.trim());
      showFeedback(`Password reset successfully for chef "${resetPasswordChef.name}"!`);
      setResetPasswordChef(null);
      setNewPasswordInput('');
    } catch (err: any) {
      showFeedback(err.message || 'Failed to reset chef password', 'error');
    }
  };

  // Reassign Order Handler
  const handleReassignChefOrder = async (orderId: string, targetChefId: string) => {
    try {
      await reassignChef(orderId, targetChefId);
      const [updatedChefs, updatedOrders] = await Promise.all([fetchChefs(), fetchOrders()]);
      setChefs(updatedChefs);
      setOrders(updatedOrders);
      showFeedback('Order reassigned to new chef successfully!');
    } catch (err: any) {
      showFeedback(err.message || 'Failed to reassign order', 'error');
    }
  };

  // Waiter Management Handlers
  const handleOpenCreateWaiter = () => {
    setEditingWaiter(null);
    setWaiterFormName('');
    setWaiterFormUsername('');
    setWaiterFormPassword('');
    setWaiterFormPhone('');
    setWaiterFormStatus('available');
    setWaiterSubView('create');
  };

  const handleOpenEditWaiter = (w: WaiterUser) => {
    setEditingWaiter(w);
    setWaiterFormName(w.name);
    setWaiterFormUsername(w.username);
    setWaiterFormPassword('');
    setWaiterFormPhone(w.phone || '');
    setWaiterFormStatus(w.status || 'available');
    setWaiterSubView('edit');
  };

  const handleSaveWaiter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waiterFormName.trim() || !waiterFormUsername.trim()) {
      showFeedback('Name and username are required', 'error');
      return;
    }
    try {
      if (editingWaiter) {
        await updateWaiter(editingWaiter.id, {
          name: waiterFormName.trim(),
          phone: waiterFormPhone.trim(),
          status: waiterFormStatus,
          isAvailable: waiterFormStatus !== 'offline',
          ...(waiterFormPassword.trim() ? { password: waiterFormPassword.trim() } : {}),
        });
        showFeedback(`Waiter ${waiterFormName} updated successfully!`);
      } else {
        await createWaiter({
          name: waiterFormName.trim(),
          username: waiterFormUsername.trim(),
          password: waiterFormPassword.trim() || 'waiter123',
          phone: waiterFormPhone.trim(),
          status: waiterFormStatus,
          isAvailable: waiterFormStatus !== 'offline',
        });
        showFeedback(`Waiter account for ${waiterFormName} created!`);
      }
      const updated = await fetchWaiters();
      setWaiters(updated);
      setWaiterSubView('list');
      setEditingWaiter(null);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to save waiter account', 'error');
    }
  };

  const handleDeleteWaiter = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to remove waiter ${name}?`)) return;
    try {
      await deleteWaiter(id);
      setWaiters((prev) => prev.filter((w) => w.id !== id));
      showFeedback(`Waiter ${name} removed`);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to delete waiter', 'error');
    }
  };

  const handleAssignWaiter = async (orderId: string, waiterId: string) => {
    try {
      const updated = await assignWaiterToOrder(orderId, waiterId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
      fetchWaiters().then(setWaiters).catch(() => {});
      showFeedback(`Assigned waiter to Order #${orderId}`, 'success');
    } catch (err: any) {
      showFeedback(err.message || 'Failed to assign waiter', 'error');
    }
  };

  // Chef Management Navigation & Handlers
  const openCreateChefPage = () => {
    setEditingChef({
      username: '',
      name: '',
      email: '',
      phone: '',
      phoneNumber: '',
      role: 'line_chef',
      specialization: 'Grill & Kottu Master',
      password: '0728044969',
      isActive: true,
      accountStatus: 'active',
      isAvailable: true,
      availabilityStatus: 'available',
    });
    setActiveTab('chefs');
    setChefSubView('create');
  };

  const openEditChefPage = (chef: ChefUser) => {
    setEditingChef({
      ...chef,
      phone: chef.phone || chef.phoneNumber || '',
      phoneNumber: chef.phone || chef.phoneNumber || '',
      password: '',
      isAvailable: chef.isAvailable !== false,
      availabilityStatus: chef.availabilityStatus || (chef.isAvailable !== false ? 'available' : 'unavailable'),
      specialization: chef.specialization || (chef.role === 'head_chef' ? 'Head Chef & Kitchen Lead' : 'Line Chef'),
    });
    setActiveTab('chefs');
    setChefSubView('edit');
  };

  const handleSaveChef = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingChef?.username || !editingChef?.name) {
      showFeedback('Please fill in username and name', 'error');
      return;
    }
    const cleanUser = editingChef.username.toLowerCase().trim();
    const cleanEmail = editingChef.email?.trim() || `${cleanUser}@foody.lk`;

    setChefFormSubmitting(true);
    try {
      if (editingChef.id) {
        const updated = await updateChef(editingChef.id, {
          ...editingChef,
          username: cleanUser,
          email: cleanEmail,
          phone: editingChef.phone || editingChef.phoneNumber || '',
          phoneNumber: editingChef.phone || editingChef.phoneNumber || '',
          role: editingChef.role || 'line_chef',
          specialization: editingChef.specialization || 'Kitchen Chef',
          isAvailable: editingChef.isAvailable !== false,
          availabilityStatus: editingChef.isAvailable !== false ? 'available' : 'unavailable',
        });
        setChefs((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        showFeedback(`Chef "${updated.name}" updated successfully`);
      } else {
        const created = await createChef({
          username: cleanUser,
          name: editingChef.name.trim(),
          email: cleanEmail,
          phone: editingChef.phone || editingChef.phoneNumber || '',
          phoneNumber: editingChef.phone || editingChef.phoneNumber || '',
          password: editingChef.password || '0728044969',
          role: editingChef.role || 'line_chef',
          specialization: editingChef.specialization || 'Kitchen Chef',
          isAvailable: editingChef.isAvailable !== false,
          availabilityStatus: editingChef.isAvailable !== false ? 'available' : 'unavailable',
          accountStatus: editingChef.accountStatus || 'active',
        });
        setChefs((prev) => {
          const exists = prev.some((c) => c.id === created.id);
          return exists ? prev.map((c) => (c.id === created.id ? created : c)) : [...prev, created];
        });
        showFeedback(`New chef account created for ${created.name}`);
      }
      setIsChefModalOpen(false);
      setChefSubView('list');
      setEditingChef(null);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to save chef account', 'error');
    } finally {
      setChefFormSubmitting(false);
    }
  };

  const handleToggleChefAvailability = async (chef: ChefUser) => {
    try {
      const nextAvailable = !(chef.isAvailable !== false);
      const updated = await toggleChefAvailability(chef.id, nextAvailable);
      setChefs((prev) =>
        prev.map((c) =>
          c.id === chef.id
            ? {
                ...c,
                ...updated,
                isAvailable: nextAvailable,
                availabilityStatus: nextAvailable ? 'available' : 'unavailable',
              }
            : c
        )
      );
      showFeedback(
        `Chef "${chef.name}" is now ${nextAvailable ? 'Available to accept orders' : 'marked Unavailable (Off Duty)'}`
      );
    } catch (err: any) {
      showFeedback(err.message || 'Failed to update chef availability', 'error');
    }
  };

  const handleDeleteChef = async (chefId: string, chefName: string) => {
    const target = chefs.find((c) => c.id === chefId);
    if (target?.activeOrderCount && target.activeOrderCount > 0) {
      showFeedback(`Cannot delete chef "${chefName}" while they have ${target.activeOrderCount} active orders! Please reassign their orders first.`, 'error');
      return;
    }
    if (!confirm(`Are you sure you want to delete chef ${chefName}?`)) return;
    try {
      await deleteChef(chefId);
      setChefs((prev) => prev.filter((c) => c.id !== chefId));
      showFeedback(`Chef account "${chefName}" deleted`);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to delete chef', 'error');
    }
  };

  const handleToggleChefStatus = async (chef: ChefUser) => {
    try {
      const nextActive = !chef.isActive;
      const updated = await updateChef(chef.id, {
        isActive: nextActive,
        accountStatus: nextActive ? 'active' : 'inactive',
      });
      setChefs((prev) => prev.map((c) => (c.id === chef.id ? updated : c)));
      showFeedback(`Chef "${chef.name}" login access is now ${updated.isActive ? 'Active' : 'Inactive'}`);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to update chef status', 'error');
    }
  };

  // Food Item Save / Delete
  const handleSaveFood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFood?.name || !editingFood?.price) return;
    try {
      if (editingFood.id) {
        const updated = await updateFoodItem(editingFood.id, editingFood);
        setFoodItems((prev) => {
          const next = prev.map((f) => (f.id === updated.id ? updated : f));
          realtimeManager.broadcastLocal('menu_updated', { foodItems: next });
          return next;
        });
        showFeedback(`Dish "${updated.name}" updated successfully`);
      } else {
        const created = await createFoodItem(editingFood);
        setFoodItems((prev) => {
          const next = [...prev, created];
          realtimeManager.broadcastLocal('menu_updated', { foodItems: next });
          return next;
        });
        showFeedback(`New dish "${created.name}" added to menu`);
      }
      setIsFoodModalOpen(false);
      setEditingFood(null);
      loadDashboardData();
    } catch (err: any) {
      showFeedback(err.message || 'Failed to save food item', 'error');
    }
  };

  const handleDeleteFood = async (id: string, name: string) => {
    try {
      await deleteFoodItem(id);
      setFoodItems((prev) => {
        const next = prev.filter((f) => f.id !== id);
        realtimeManager.broadcastLocal('menu_updated', { foodItems: next });
        return next;
      });
      showFeedback(`Dish "${name}" removed from menu`);
      loadDashboardData();
    } catch (err: any) {
      showFeedback(err.message || 'Failed to delete food item', 'error');
    }
  };

  const handleToggleFoodAvailability = async (item: FoodItem) => {
    try {
      const updated = await updateFoodItem(item.id, { isAvailable: !item.isAvailable });
      setFoodItems((prev) => {
        const next = prev.map((f) => (f.id === item.id ? updated : f));
        realtimeManager.broadcastLocal('menu_updated', { foodItems: next });
        return next;
      });
      showFeedback(`${item.name} is now ${updated.isAvailable ? 'Available' : 'Unavailable'}`);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to update availability', 'error');
    }
  };

  // Category Save / Delete
  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory?.name) return;
    try {
      if (editingCategory.id) {
        const updated = await updateCategory(editingCategory.id, editingCategory);
        setCategories((prev) => {
          const next = prev.map((c) => (c.id === updated.id ? updated : c));
          realtimeManager.broadcastLocal('categories_updated', { categories: next });
          return next;
        });
        showFeedback(`Category "${updated.name}" updated`);
      } else {
        const created = await createCategory(editingCategory);
        setCategories((prev) => {
          const next = [...prev, created];
          realtimeManager.broadcastLocal('categories_updated', { categories: next });
          return next;
        });
        showFeedback(`New category "${created.name}" created`);
      }
      setIsCategoryModalOpen(false);
      setEditingCategory(null);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to save category', 'error');
    }
  };

  const handleDeleteCategory = async (id: string, name: string) => {
    try {
      await deleteCategory(id);
      setCategories((prev) => {
        const next = prev.filter((c) => c.id !== id);
        realtimeManager.broadcastLocal('categories_updated', { categories: next });
        return next;
      });
      showFeedback(`Category "${name}" deleted`);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to delete category', 'error');
    }
  };

  // Tables
  const handleCreateTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTableNum) return;
    try {
      const created = await createTable(newTableNum, Number(newTableCapacity));
      setTables((prev) => {
        const next = [...prev, created];
        realtimeManager.broadcastLocal('tables_updated', { tables: next });
        return next;
      });
      setNewTableNum('');
      showFeedback(`Table ${created.tableNumber} added with QR code`);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to create table', 'error');
    }
  };

  const handleDeleteTable = async (id: string, name: string) => {
    try {
      await deleteTable(id);
      setTables((prev) => {
        const next = prev.filter((t) => t.id !== id);
        realtimeManager.broadcastLocal('tables_updated', { tables: next });
        return next;
      });
      showFeedback(`${name} deleted`);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to delete table', 'error');
    }
  };

  // Settings Save
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const updated = await updateSettings(settingsForm);
      setSettings(updated);
      setSettingsForm(updated);
      setSettingsSuccess(true);
      realtimeManager.broadcastLocal('settings_updated', { settings: updated });
      showFeedback('Restaurant settings saved successfully');
      setTimeout(() => setSettingsSuccess(false), 3000);
    } catch (err: any) {
      showFeedback(err.message || 'Failed to save settings', 'error');
    }
  };

  // Time-windowed order subsets (Orders tab = Last 24h only, Live Kitchen Orders = All Last 30 days)
  const nowTimestamp = Date.now();
  const last24HoursCutoff = nowTimestamp - 24 * 60 * 60 * 1000;
  const last30DaysCutoff = nowTimestamp - 30 * 24 * 60 * 60 * 1000;

  const last24HoursOrders = orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return !isNaN(t) && t >= last24HoursCutoff;
  });

  const last30DaysOrders = orders.filter((o) => {
    const t = new Date(o.createdAt).getTime();
    return !isNaN(t) && t >= last30DaysCutoff;
  });

  // Filtered orders (Admin Orders tab displays Last 24 Hours only)
  const filteredOrders = last24HoursOrders.filter((o) => {
    const matchesStatus = orderStatusFilter === 'all' || o.status.toLowerCase() === orderStatusFilter.toLowerCase();
    const matchesSearch =
      !searchFilter ||
      o.id.toLowerCase().includes(searchFilter.toLowerCase()) ||
      o.customerName.toLowerCase().includes(searchFilter.toLowerCase()) ||
      o.customerPhone.includes(searchFilter) ||
      o.tableNumber.toLowerCase().includes(searchFilter.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  // Filtered billing orders (eligible for post-serve WhatsApp final billing)
  const filteredBillingOrders = orders.filter((o) => {
    const effectiveStatus = o.whatsappBillingStatus || (o.status === 'Completed' ? 'ready_to_send' : 'not_generated');
    if (billingFilterStatus !== 'all' && effectiveStatus !== billingFilterStatus) {
      return false;
    }
    if (o.status !== 'Completed' && !o.whatsappBillingStatus) {
      return false;
    }
    if (billingSearch.trim()) {
      const q = billingSearch.toLowerCase();
      const matchId = o.id.toLowerCase().includes(q);
      const matchCust = o.customerName.toLowerCase().includes(q);
      const matchPhone = o.customerPhone.toLowerCase().includes(q);
      const matchTable = o.tableNumber.toLowerCase().includes(q);
      return matchId || matchCust || matchPhone || matchTable;
    }
    return true;
  });

  // Filtered food
  const filteredFood = foodItems.filter((f) => {
    return (
      !searchFilter ||
      f.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
      f.categoryName.toLowerCase().includes(searchFilter.toLowerCase())
    );
  });

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden bg-stone-900/70 backdrop-blur-xs flex"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div className="w-full h-full bg-white flex flex-col md:flex-row overflow-hidden relative">
        
        {/* Desktop Sidebar (hidden on mobile, visible on md+) */}
        <aside className="hidden md:flex md:w-64 bg-stone-900 text-stone-300 flex-col shrink-0 border-r border-stone-800 h-full">
          
          {/* Brand header */}
          <div className="p-4 sm:p-5 border-b border-stone-800 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/restaurant/image_4d0e4080.png"
                alt="FOODY"
                className="w-8 h-8 object-contain"
              />
              <div>
                <span className="font-display font-black text-amber-400 text-lg leading-none block">
                  FOODY ADMIN
                </span>
                <span className="text-[10px] text-stone-400 tracking-wider uppercase block">
                  Restaurant Manager
                </span>
              </div>
            </div>
          </div>

          {/* Nav Items */}
          <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
            <button
              onClick={() => setActiveTab('overview')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'overview'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span>Overview</span>
            </button>

            <button
              onClick={() => setActiveTab('orders')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'orders'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span>Orders</span>
              </div>
              {stats?.pendingOrders ? (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/20 text-amber-300">
                  {stats.pendingOrders}
                </span>
              ) : null}
            </button>

            <button
              onClick={() => setActiveTab('billing')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'billing'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <Receipt className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>Final Billing</span>
              </div>
              {orders.filter((o) => o.whatsappBillingStatus === 'ready_to_send' || (o.status === 'Completed' && !o.whatsappBillingStatus)).length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300">
                  {orders.filter((o) => o.whatsappBillingStatus === 'ready_to_send' || (o.status === 'Completed' && !o.whatsappBillingStatus)).length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('reservations')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'reservations'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <Calendar className="w-4 h-4 shrink-0 text-sky-400" />
                <span>Reservations</span>
              </div>
              {reservations.filter((r) => r.status === 'pending').length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300">
                  {reservations.filter((r) => r.status === 'pending').length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('refunds')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'refunds'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <RotateCcw className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Receipts & Refunds</span>
              </div>
              {refundsList.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300">
                  {refundsList.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('kitchen')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'kitchen'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <ChefHat className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Kitchen Monitoring</span>
              </div>
              {(stats?.kitchenPreparingOrders || stats?.kitchenNewOrders) ? (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300">
                  {(stats.kitchenPreparingOrders || 0) + (stats.kitchenNewOrders || 0)}
                </span>
              ) : null}
            </button>

            <button
              onClick={() => setActiveTab('chefs')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'chefs'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <Users className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Chef Management</span>
              </div>
              {chefs.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300">
                  {chefs.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('waiters')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'waiters'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <UserCheck className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Waiters & Floor</span>
              </div>
              {waiters.length > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400/20 text-amber-300">
                  {waiters.length}
                </span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('food')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'food'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <UtensilsCrossed className="w-4 h-4 shrink-0" />
              <span>Food Menu</span>
            </button>

            <button
              onClick={() => setActiveTab('customizations')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'customizations'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span>Customizations</span>
            </button>

            <button
              onClick={() => setActiveTab('categories')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'categories'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <Tags className="w-4 h-4 shrink-0" />
              <span>Categories</span>
            </button>

            <button
              onClick={() => setActiveTab('tables')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'tables'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <QrCode className="w-4 h-4 shrink-0" />
              <span>QR Code Tables</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                activeTab === 'settings'
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
              }`}
            >
              <SettingsIcon className="w-4 h-4 shrink-0" />
              <span>Restaurant Settings</span>
            </button>
          </nav>

          {/* Footer actions */}
          <div className="p-3 border-t border-stone-800 space-y-2">
            <a
              href="/chef/login"
              target="_blank"
              rel="noreferrer"
              className="w-full py-2 px-3 rounded-xl bg-stone-800 hover:bg-stone-750 border border-stone-700 text-amber-300 text-xs font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <ChefHat className="w-3.5 h-3.5 text-amber-400" />
              <span>Open Chef KDS Station</span>
              <ExternalLink className="w-3 h-3 text-stone-400" />
            </a>
            <div className="flex items-center justify-between text-xs px-1">
              <button
                onClick={onClose}
                className="text-stone-400 hover:text-white font-medium cursor-pointer"
              >
                View Live Store
              </button>
              <button
                onClick={onLogout}
                className="flex items-center gap-1.5 text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </div>
          </div>

        </aside>

        {/* Mobile Sidebar Off-Canvas Drawer (Shown on swipe right or top corner button) */}
        {isMobileNavOpen && (
          <div className="md:hidden fixed inset-0 z-50">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-stone-950/70 backdrop-blur-xs animate-in fade-in duration-200"
              onClick={() => setIsMobileNavOpen(false)}
            />
            {/* Drawer */}
            <aside
              aria-label="Mobile Navigation"
              className="fixed inset-y-0 left-0 w-72 max-w-[85vw] bg-stone-900 text-stone-300 flex flex-col z-10 shadow-2xl animate-in slide-in-from-left duration-250 border-r border-stone-800 h-full"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              {/* Header with Brand + Close button */}
              <div className="p-4 border-b border-stone-800 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/assets/restaurant/image_4d0e4080.png"
                    alt="FOODY"
                    className="w-8 h-8 object-contain"
                  />
                  <div>
                    <span className="font-display font-black text-amber-400 text-base leading-none block">
                      FOODY ADMIN
                    </span>
                    <span className="text-[10px] text-stone-400 tracking-wider uppercase block">
                      Restaurant Manager
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileNavOpen(false)}
                  className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800"
                  aria-label="Close Navigation"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Navigation buttons: clicking any button sets activeTab AND closes mobile drawer */}
              <nav className="flex-1 p-3 space-y-1.5 overflow-y-auto">
                <button
                  onClick={() => {
                    setActiveTab('overview');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'overview'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" />
                  <span>Overview</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('orders');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'orders'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <ShoppingBag className="w-4 h-4 shrink-0" />
                    <span>Orders</span>
                  </div>
                  {stats?.pendingOrders ? (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-400/20 text-amber-300">
                      {stats.pendingOrders}
                    </span>
                  ) : null}
                </button>

                <button
                  onClick={() => {
                    setActiveTab('billing');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'billing'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Receipt className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span>Final Billing</span>
                  </div>
                  {orders.filter((o) => o.whatsappBillingStatus === 'ready_to_send' || (o.status === 'Completed' && !o.whatsappBillingStatus)).length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300">
                      {orders.filter((o) => o.whatsappBillingStatus === 'ready_to_send' || (o.status === 'Completed' && !o.whatsappBillingStatus)).length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveTab('reservations');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'reservations'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Calendar className="w-4 h-4 shrink-0 text-sky-400" />
                    <span>Reservations</span>
                  </div>
                  {reservations.filter((r) => r.status === 'pending').length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-sky-500/20 text-sky-300">
                      {reservations.filter((r) => r.status === 'pending').length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveTab('refunds');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'refunds'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <RotateCcw className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>Receipts & Refunds</span>
                  </div>
                  {refundsList.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300">
                      {refundsList.length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveTab('kitchen');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'kitchen'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <ChefHat className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>Kitchen Monitoring</span>
                  </div>
                  {(stats?.kitchenPreparingOrders || stats?.kitchenNewOrders) ? (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-400/20 text-amber-300">
                      {(stats.kitchenPreparingOrders || 0) + (stats.kitchenNewOrders || 0)}
                    </span>
                  ) : null}
                </button>

                <button
                  onClick={() => {
                    setActiveTab('chefs');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'chefs'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Users className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>Chef Management</span>
                  </div>
                  {chefs.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-400/20 text-amber-300">
                      {chefs.length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveTab('waiters');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'waiters'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <UserCheck className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>Waiters & Floor</span>
                  </div>
                  {waiters.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-amber-400/20 text-amber-300">
                      {waiters.length}
                    </span>
                  )}
                </button>

                <button
                  onClick={() => {
                    setActiveTab('food');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'food'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <UtensilsCrossed className="w-4 h-4 shrink-0" />
                  <span>Food Menu</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('customizations');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'customizations'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4 shrink-0" />
                  <span>Customizations</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('categories');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'categories'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <Tags className="w-4 h-4 shrink-0" />
                  <span>Categories</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('tables');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'tables'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <QrCode className="w-4 h-4 shrink-0" />
                  <span>QR Code Tables</span>
                </button>

                <button
                  onClick={() => {
                    setActiveTab('settings');
                    setIsMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                    activeTab === 'settings'
                      ? 'bg-amber-500 text-stone-950 shadow-xs'
                      : 'text-stone-400 hover:text-white hover:bg-stone-800/60'
                  }`}
                >
                  <SettingsIcon className="w-4 h-4 shrink-0" />
                  <span>Restaurant Settings</span>
                </button>

                <div className="pt-3 mt-3 border-t border-stone-800/80 text-[11px] text-stone-500 px-2">
                  <span>← Swipe left to hide navigation</span>
                </div>
              </nav>

              {/* Mobile Footer actions */}
              <div className="p-4 border-t border-stone-800 flex items-center justify-between text-xs">
                <button
                  onClick={() => {
                    setIsMobileNavOpen(false);
                    onClose();
                  }}
                  className="text-stone-400 hover:text-white font-medium cursor-pointer"
                >
                  View Live Store
                </button>
                <button
                  onClick={onLogout}
                  className="flex items-center gap-1.5 text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Content Area */}
        <main className="flex-1 flex flex-col overflow-hidden bg-stone-50 w-full">
          
          {/* Top Bar */}
          <div className="p-3 sm:p-4 sm:px-6 bg-white border-b border-stone-200 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 sm:gap-3">
              {/* TOP CORNER MENU BUTTON (Visible on Mobile to toggle navigation menu) */}
              <button
                type="button"
                onClick={() => setIsMobileNavOpen((prev) => !prev)}
                className="md:hidden p-2 rounded-xl bg-stone-900 text-amber-400 hover:bg-stone-800 active:scale-95 transition-all flex items-center gap-1.5 shadow-xs cursor-pointer border border-stone-800"
                title="Toggle admin navigation menu"
                aria-label="Toggle navigation menu"
              >
                <Menu className="w-5 h-5 text-amber-400" />
                <span className="text-xs font-bold hidden xs:inline">Menu</span>
                {stats?.pendingOrders ? (
                  <span className="px-1.5 py-0.2 rounded-full bg-amber-500 text-stone-950 text-[10px] font-black">
                    {stats.pendingOrders}
                  </span>
                ) : null}
              </button>

              <h2 className="font-display text-lg sm:text-xl font-bold text-stone-900 capitalize truncate">
                {activeTab === 'food'
                  ? 'Food Menu'
                  : activeTab === 'customizations'
                  ? 'Menu Customization Manager'
                  : activeTab === 'kitchen'
                  ? 'Kitchen Monitoring'
                  : activeTab === 'chefs'
                  ? 'Chef Accounts & Team'
                  : activeTab}
              </h2>
              {loading && <RefreshCw className="w-4 h-4 text-amber-500 animate-spin" />}
              <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Real-time Sync Active</span>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                onClick={loadDashboardData}
                className="p-2 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 text-xs font-semibold flex items-center gap-1.5"
                title="Refresh data"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Refresh</span>
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold flex items-center gap-1"
                title="Close admin"
              >
                <X className="w-4 h-4" />
                <span className="hidden sm:inline">Close</span>
              </button>
            </div>
          </div>

          {/* Inline Action Feedback Banner */}
          {feedback && (
            <div className={`mx-4 sm:mx-6 mt-4 p-3 rounded-2xl text-xs font-semibold flex items-center justify-between shadow-2xs ${
              feedback.type === 'error'
                ? 'bg-rose-50 border border-rose-200 text-rose-800'
                : 'bg-emerald-50 border border-emerald-200 text-emerald-800'
            }`}>
              <span>{feedback.text}</span>
              <button onClick={() => setFeedback(null)} className="p-1 text-stone-400 hover:text-stone-700">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Scrollable View */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            
            {/* 1. OVERVIEW TAB */}
            {activeTab === 'overview' && stats && (
              <div className="space-y-6">
                {/* Metric Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-2xs">
                    <span className="text-xs text-stone-500 font-medium">Total Orders</span>
                    <p className="font-display text-2xl sm:text-3xl font-black text-stone-900 mt-1 tabular-nums">
                      {stats.totalOrders}
                    </p>
                    <span className="text-[11px] text-amber-600 font-semibold mt-1 block">
                      {stats.todayOrders} placed today
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-2xs">
                    <span className="text-xs text-stone-500 font-medium">Total Sales</span>
                    <p className="font-display text-2xl sm:text-3xl font-black text-stone-900 mt-1 tabular-nums">
                      Rs. {stats.totalSales.toLocaleString('en-US')}
                    </p>
                    <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
                      Rs. {stats.todaySales.toLocaleString('en-US')} today
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-2xs">
                    <span className="text-xs text-stone-500 font-medium">Pending Orders</span>
                    <p className="font-display text-2xl sm:text-3xl font-black text-amber-500 mt-1 tabular-nums">
                      {stats.pendingOrders}
                    </p>
                    <span className="text-[11px] text-stone-500 mt-1 block">
                      {stats.completedOrders} completed
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-2xs">
                    <span className="text-xs text-stone-500 font-medium">Menu Dishes</span>
                    <p className="font-display text-2xl sm:text-3xl font-black text-stone-900 mt-1 tabular-nums">
                      {stats.totalFoodItems}
                    </p>
                    <span className="text-[11px] text-emerald-600 font-semibold mt-1 block">
                      {stats.availableFoodItems} available · {stats.activeTables} tables
                    </span>
                  </div>
                </div>

                {/* 7-Day Order Frequency & Peak Ordering Times Chart */}
                <OrderLoadChart orders={orders} />

                {/* Recent Orders List Preview - All Orders Last 30 Days */}
                <div className="rounded-3xl bg-white border border-stone-200 p-5 shadow-2xs">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="font-display text-base font-bold text-stone-900">
                        Live Kitchen Orders
                      </h3>
                      <p className="text-xs text-stone-500">
                        Every order from the last 30 days ({last30DaysOrders.length} included)
                      </p>
                    </div>
                    <button
                      onClick={() => setActiveTab('orders')}
                      className="text-xs font-bold text-amber-600 hover:text-amber-700 cursor-pointer"
                    >
                      Last 24h Orders ({last24HoursOrders.length}) →
                    </button>
                  </div>

                  {/* Mobile Order Cards View (md:hidden) */}
                  <div className="md:hidden space-y-3 max-h-[540px] overflow-y-auto pr-1">
                    {last30DaysOrders.length === 0 ? (
                      <div className="py-8 text-center text-xs text-stone-400">
                        No orders in the last 30 days.
                      </div>
                    ) : (
                      last30DaysOrders.map((order) => (
                        <div key={order.id} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs bg-stone-900 text-amber-300 px-2 py-0.5 rounded-md">
                                #{order.id}
                              </span>
                              <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                                {order.tableNumber}
                              </span>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              order.status === 'New' ? 'bg-amber-100 text-amber-800' :
                              order.status === 'Accepted' ? 'bg-blue-100 text-blue-800' :
                              order.status === 'Preparing' ? 'bg-purple-100 text-purple-800' :
                              order.status === 'Ready' ? 'bg-emerald-100 text-emerald-800' :
                              order.status === 'Completed' ? 'bg-stone-100 text-stone-700' :
                              'bg-rose-100 text-rose-800'
                            }`}>
                              {order.status}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <div>
                              <span className="font-semibold text-stone-900 block">{order.customerName}</span>
                              <span className="text-stone-400 text-[11px]">{order.customerPhone}</span>
                            </div>
                            <div className="text-right">
                              <span className="font-bold text-stone-900 text-xs block tabular-nums">
                                Rs. {order.totalAmount.toLocaleString('en-US')}
                              </span>
                              <span className="text-[10px] text-stone-500">
                                {new Date(order.createdAt).toLocaleDateString()} · {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>
                          </div>
                          <div className="pt-2 border-t border-stone-200/70 flex items-center justify-between text-xs">
                            <span className="text-[11px] text-stone-500 truncate max-w-[190px]">
                              {order.items.map((i) => `${i.name} (${i.quantity})`).join(', ')}
                            </span>
                            <button
                              onClick={() => setSelectedOrder(order)}
                              className="px-2.5 py-1 rounded-lg bg-stone-200 hover:bg-stone-300 text-stone-800 text-[11px] font-bold shrink-0 cursor-pointer"
                            >
                              View
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Desktop Table View (hidden md:block) */}
                  <div className="hidden md:block overflow-x-auto max-h-[540px] overflow-y-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase sticky top-0 z-10">
                        <tr>
                          <th className="py-2.5 px-3">Order ID</th>
                          <th className="py-2.5 px-3">Date & Time</th>
                          <th className="py-2.5 px-3">Table</th>
                          <th className="py-2.5 px-3">Customer</th>
                          <th className="py-2.5 px-3">Items</th>
                          <th className="py-2.5 px-3 text-right">Total</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {last30DaysOrders.length === 0 ? (
                          <tr>
                            <td colSpan={8} className="py-8 text-center text-stone-400">
                              No orders in the last 30 days.
                            </td>
                          </tr>
                        ) : (
                          last30DaysOrders.map((order) => (
                            <tr key={order.id} className="hover:bg-stone-50/70">
                              <td className="py-3 px-3 font-mono font-bold text-stone-900">{order.id}</td>
                              <td className="py-3 px-3 text-stone-500 whitespace-nowrap">
                                <span className="block">{new Date(order.createdAt).toLocaleDateString()}</span>
                                <span className="text-[10px] text-stone-400">
                                  {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>
                              </td>
                              <td className="py-3 px-3 font-semibold text-amber-700 whitespace-nowrap">{order.tableNumber}</td>
                              <td className="py-3 px-3">
                                <span className="font-medium text-stone-900 block">{order.customerName}</span>
                                <span className="text-stone-400 text-[11px]">{order.customerPhone}</span>
                              </td>
                              <td className="py-3 px-3 text-stone-600">
                                {order.items.map((i) => `${i.name} (${i.quantity})`).join(', ')}
                              </td>
                              <td className="py-3 px-3 text-right font-bold text-stone-900 tabular-nums whitespace-nowrap">
                                Rs. {order.totalAmount.toLocaleString('en-US')}
                              </td>
                              <td className="py-3 px-3 whitespace-nowrap">
                                <span className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                                  order.status === 'New' ? 'bg-amber-100 text-amber-800' :
                                  order.status === 'Accepted' ? 'bg-blue-100 text-blue-800' :
                                  order.status === 'Preparing' ? 'bg-purple-100 text-purple-800' :
                                  order.status === 'Ready' ? 'bg-emerald-100 text-emerald-800' :
                                  order.status === 'Completed' ? 'bg-stone-100 text-stone-700' :
                                  'bg-rose-100 text-rose-800'
                                }`}>
                                  {order.status}
                                </span>
                              </td>
                              <td className="py-3 px-3 text-right">
                                <button
                                  onClick={() => setSelectedOrder(order)}
                                  className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold cursor-pointer"
                                >
                                  View
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 2. ORDERS MANAGEMENT TAB (LAST 24 HOURS ONLY) */}
            {activeTab === 'orders' && (
              <div className="space-y-4">
                {/* Search & Status Filters + Last 24h Scope Header */}
                <div className="bg-white p-4 rounded-2xl border border-stone-200 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-stone-100">
                    <div>
                      <h3 className="font-display font-bold text-sm text-stone-900">
                        Orders (Last 24 Hours Only)
                      </h3>
                      <p className="text-[11px] text-stone-500">
                        Showing {filteredOrders.length} of {last24HoursOrders.length} orders placed within the past 24 hours
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                      Last 24h Window
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 items-center justify-between">
                    <div className="relative w-full sm:w-72">
                      <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={searchFilter}
                        onChange={(e) => setSearchFilter(e.target.value)}
                        placeholder="Search ID, customer, table..."
                        className="w-full pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:bg-white"
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                      {['all', 'New', 'Accepted', 'Preparing', 'Ready', 'Completed', 'Cancelled'].map((st) => (
                        <button
                          key={st}
                          onClick={() => setOrderStatusFilter(st)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                            orderStatusFilter === st
                              ? 'bg-amber-500 text-stone-950 shadow-xs'
                              : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                          }`}
                        >
                          {st === 'all' ? 'All' : st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 3 Test Orders Cleanup Notification Banner */}
                {testOrders.length > 0 && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-amber-200/80 text-amber-900 flex items-center justify-center shrink-0">
                        <ShieldAlert className="w-5 h-5 text-amber-800" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                          <span>3 Initial Test Orders Detected ({testOrders.map((o) => o.id).join(', ')})</span>
                          <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-200 text-amber-900">
                            Seed Data
                          </span>
                        </h4>
                        <p className="text-xs text-amber-800 mt-0.5">
                          You can review and permanently delete only these 3 demo test orders without affecting any real customer orders.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsDeleteTestOrdersModalOpen(true)}
                      className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-amber-400 font-bold text-xs rounded-xl shadow-xs transition-colors shrink-0 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-amber-400" />
                      <span>Review & Delete 3 Test Orders</span>
                    </button>
                  </div>
                )}

                {/* Orders Container */}
                <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs overflow-hidden">
                  
                  {/* Mobile Order Cards View (md:hidden) - One view without horizontal scrolling */}
                  <div className="md:hidden divide-y divide-stone-100">
                    {filteredOrders.length === 0 ? (
                      <div className="p-8 text-center text-stone-400 text-xs">
                        No orders in the last 24 hours matching criteria.
                      </div>
                    ) : (
                      filteredOrders.map((order) => (
                        <div key={order.id} className="p-4 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-xs bg-stone-900 text-amber-300 px-2 py-0.5 rounded-md">
                                #{order.id}
                              </span>
                              <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                                TBL {order.tableNumber}
                              </span>
                            </div>
                            <span className="text-[10px] text-stone-400 font-mono">
                              {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-xs">
                            <div>
                              <span className="font-semibold text-stone-900 block">{order.customerName}</span>
                              <a
                                href={`tel:${order.customerPhone}`}
                                className="text-stone-500 hover:text-amber-600 text-[11px]"
                              >
                                {order.customerPhone}
                              </a>
                            </div>
                            <div className="text-right">
                              <span className="font-black text-stone-900 text-sm tabular-nums block">
                                Rs. {order.totalAmount.toLocaleString('en-US')}
                              </span>
                            </div>
                          </div>

                          {/* Dishes list */}
                          <div className="p-2.5 bg-stone-50 rounded-xl border border-stone-200 text-xs space-y-1.5">
                            {order.items.map((it, idx) => (
                              <div key={idx} className="space-y-0.5">
                                <div className="flex justify-between items-center text-[11px]">
                                  <span className="text-stone-800 font-semibold truncate">{it.name}</span>
                                  <span className="font-bold text-amber-700 font-mono shrink-0">×{it.quantity}</span>
                                </div>
                                {it.selectedCustomizations && it.selectedCustomizations.length > 0 && (
                                  <div className="flex flex-wrap gap-1 text-[10px] text-stone-600 pl-1">
                                    {it.selectedCustomizations.map((g, gi) => (
                                      <span key={gi} className="bg-amber-100/70 text-amber-900 px-1.5 py-0.2 rounded font-medium">
                                        {g.groupName}: {g.selectedOptions.map((o) => o.name).join(', ')}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                {it.specialInstructions && (
                                  <p className="text-[10px] text-amber-800 italic pl-1">
                                    "{it.specialInstructions}"
                                  </p>
                                )}
                              </div>
                            ))}
                            {order.orderNotes && (
                              <p className="text-[10px] text-amber-700 italic pt-1 border-t border-stone-150">
                                Note: "{order.orderNotes}"
                              </p>
                            )}
                          </div>

                          {/* Status Badge & Payment Status & Actions */}
                          <div className="flex flex-col gap-2 pt-2 border-t border-stone-150">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${getOrderStatusBadgeClass(order.status)}`}>
                                  {order.status}
                                </span>
                                {getPaymentStatusBadge(order.paymentStatus)}
                                {order.assignedChefName && (
                                  <span className="text-[11px] text-stone-600">
                                    Chef: <strong className="text-amber-800">{order.assignedChefName}</strong>
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              {order.paymentStatus !== 'paid' && order.paymentStatus !== 'refunded' && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenPaymentModal(order)}
                                  className="py-1 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                                  title="Record Payment"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>Mark Paid</span>
                                </button>
                              )}

                              {(order.paymentStatus === 'paid' || order.paymentStatus === 'partially_refunded' || order.paymentStatus === 'refunded') && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenReceiptModal(order)}
                                    className="py-1 px-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                                    title="View Stored Official Receipt"
                                  >
                                    <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Receipt</span>
                                  </button>
                                  {order.paymentStatus !== 'refunded' && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenRefundModal(order)}
                                      className="py-1 px-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                                      title="Issue Refund"
                                    >
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>Refund</span>
                                    </button>
                                  )}
                                </>
                              )}

                              {order.status === 'Ready' && (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <select
                                    value={order.assignedWaiterId || ''}
                                    onChange={(e) => handleAssignWaiter(order.id, e.target.value)}
                                    className="text-xs bg-amber-50 border border-amber-300 rounded-lg px-2 py-1 font-bold text-amber-950 focus:outline-hidden"
                                    title="Assign a waiter to deliver this ready order"
                                  >
                                    <option value="">{order.assignedWaiterName ? `Waiter: ${order.assignedWaiterName}` : 'Assign Waiter...'}</option>
                                    {waiters.map((w) => (
                                      <option key={w.id} value={w.id}>
                                        {w.name} ({w.status})
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => handleServeOrder(order.id)}
                                    className="py-1 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-lg text-xs flex items-center gap-1 shadow-xs cursor-pointer animate-pulse"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>[SERVE]</span>
                                  </button>
                                </div>
                              )}

                              <button
                                type="button"
                                onClick={() => setSelectedOrder(order)}
                                className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 shrink-0 cursor-pointer"
                                title="View full details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Desktop Table View (hidden md:block) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase">
                        <tr>
                          <th className="py-3 px-4">Order ID</th>
                          <th className="py-3 px-4">Date & Time</th>
                          <th className="py-3 px-4">Table</th>
                          <th className="py-3 px-4">Customer</th>
                          <th className="py-3 px-4">Dishes</th>
                          <th className="py-3 px-4 text-right">Amount</th>
                          <th className="py-3 px-4">Payment</th>
                          <th className="py-3 px-4">Kitchen Status</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {filteredOrders.length === 0 ? (
                          <tr>
                            <td colSpan={9} className="py-8 text-center text-stone-400">
                              No orders in the last 24 hours matching criteria.
                            </td>
                          </tr>
                        ) : (
                          filteredOrders.map((order) => (
                            <tr key={order.id} className="hover:bg-stone-50/70">
                              <td className="py-3.5 px-4 font-mono font-bold text-stone-900">{order.id}</td>
                              <td className="py-3.5 px-4 text-stone-500 whitespace-nowrap">
                                {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                <span className="block text-[10px] text-stone-400">
                                  {new Date(order.createdAt).toLocaleDateString()}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-bold text-amber-700 whitespace-nowrap">
                                {order.tableNumber}
                              </td>
                              <td className="py-3.5 px-4">
                                <span className="font-semibold text-stone-900 block">{order.customerName}</span>
                                <a
                                  href={`tel:${order.customerPhone}`}
                                  className="text-stone-500 hover:text-amber-600 text-[11px] block"
                                >
                                  {order.customerPhone}
                                </a>
                              </td>
                              <td className="py-3.5 px-4 max-w-sm text-stone-700">
                                <div className="space-y-1.5">
                                  {order.items.map((it, idx) => (
                                    <div key={idx} className="space-y-0.5 text-xs">
                                      <div className="flex justify-between gap-2">
                                        <span className="font-semibold text-stone-900 truncate">{it.name}</span>
                                        <span className="font-bold text-amber-700 shrink-0">×{it.quantity}</span>
                                      </div>
                                      {it.selectedCustomizations && it.selectedCustomizations.length > 0 && (
                                        <div className="flex flex-wrap gap-1 text-[10px] text-stone-600">
                                          {it.selectedCustomizations.map((g, gi) => (
                                            <span key={gi} className="bg-amber-100/70 text-amber-900 px-1.5 py-0.2 rounded font-medium">
                                              {g.groupName}: {g.selectedOptions.map((o) => o.name).join(', ')}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                      {it.specialInstructions && (
                                        <p className="text-[10px] text-amber-800 italic">
                                          "{it.specialInstructions}"
                                        </p>
                                      )}
                                    </div>
                                  ))}
                                  {order.orderNotes && (
                                    <p className="text-[10px] text-amber-700 italic pt-1 border-t border-stone-200">
                                      Note: "{order.orderNotes}"
                                    </p>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-right font-black text-stone-900 tabular-nums">
                                Rs. {order.totalAmount.toLocaleString('en-US')}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <div className="flex flex-col gap-1 items-start">
                                  {getPaymentStatusBadge(order.paymentStatus)}
                                  {order.paymentMethod && (
                                    <span className="text-[10px] text-stone-500 uppercase font-mono">
                                      via {order.paymentMethod}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${getOrderStatusBadgeClass(order.status)}`}>
                                    {order.status}
                                  </span>
                                  {order.status === 'Ready' && (
                                    <button
                                      type="button"
                                      onClick={() => handleServeOrder(order.id)}
                                      className="py-1 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-lg text-xs flex items-center gap-1 shadow-xs cursor-pointer animate-pulse"
                                      title="Serve this ready order to customer table"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>[SERVE ORDER]</span>
                                    </button>
                                  )}
                                </div>
                                {order.assignedChefName && (
                                  <span className="block text-[10px] text-stone-500 mt-0.5">
                                    Chef: <strong className="text-amber-800">{order.assignedChefName}</strong>
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1">
                                  {order.paymentStatus !== 'paid' && order.paymentStatus !== 'refunded' && (
                                    <button
                                      type="button"
                                      onClick={() => handleOpenPaymentModal(order)}
                                      className="py-1 px-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                                      title="Mark Order as Paid"
                                    >
                                      <CreditCard className="w-3 h-3" />
                                      <span>Pay</span>
                                    </button>
                                  )}
                                  {(order.paymentStatus === 'paid' || order.paymentStatus === 'partially_refunded' || order.paymentStatus === 'refunded') && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleOpenReceiptModal(order)}
                                        className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700"
                                        title="View Stored Official Receipt"
                                      >
                                        <Receipt className="w-3.5 h-3.5 text-emerald-600" />
                                      </button>
                                      {order.paymentStatus !== 'refunded' && (
                                        <button
                                          type="button"
                                          onClick={() => handleOpenRefundModal(order)}
                                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                                          title="Issue Full or Partial Refund"
                                        >
                                          <RotateCcw className="w-3.5 h-3.5" />
                                        </button>
                                      )}
                                    </>
                                  )}
                                  <button
                                    onClick={() => setSelectedOrder(order)}
                                    className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold"
                                    title="View full details"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 3. FINAL BILLING & CUSTOMER WHATSAPP BILLING TAB */}
            {activeTab === 'billing' && (
              <div className="space-y-6">
                {/* Header Banner */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 p-5 rounded-3xl text-white shadow-md border border-stone-800">
                  <div className="flex items-center space-x-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-500 to-teal-500 text-stone-950 flex items-center justify-center font-black shadow-lg shadow-emerald-500/20">
                      <Receipt className="w-7 h-7 stroke-[2.2]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-black text-xl text-white">Final Billing & WhatsApp Invoicing</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          POST-SERVE BILLING
                        </span>
                      </div>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Deliver official itemized final bills with full customization charges directly to customer WhatsApp after dining.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        fetchOrders().then(setOrders).catch(() => {});
                        fetchStats().then(setStats).catch(() => {});
                        showFeedback('Billing orders refreshed');
                      }}
                      className="py-2 px-3.5 bg-stone-800 hover:bg-stone-750 text-stone-200 border border-stone-700 font-bold text-xs rounded-xl shadow-xs flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh Bills</span>
                    </button>
                  </div>
                </div>

                {/* Billing Summary Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-2xs">
                    <span className="text-[11px] text-stone-500 font-medium">Eligible Orders (Served)</span>
                    <p className="font-display text-2xl font-black text-stone-900 mt-0.5">
                      {orders.filter((o) => o.status === 'Completed').length}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 shadow-2xs">
                    <span className="text-[11px] text-blue-700 font-bold flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" /> Ready to Send
                    </span>
                    <p className="font-display text-2xl font-black text-blue-900 mt-0.5">
                      {orders.filter((o) => o.whatsappBillingStatus === 'ready_to_send' || (o.status === 'Completed' && !o.whatsappBillingStatus)).length}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 shadow-2xs">
                    <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                      <MessageSquare className="w-3 h-3 text-emerald-600" /> WhatsApp Opened / Sent
                    </span>
                    <p className="font-display text-2xl font-black text-emerald-900 mt-0.5">
                      {orders.filter((o) => o.whatsappBillingStatus === 'whatsapp_opened' || o.whatsappBillingStatus === 'sent').length}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-stone-100 border border-stone-200 shadow-2xs">
                    <span className="text-[11px] text-stone-600 font-medium">Delivered / Paid</span>
                    <p className="font-display text-2xl font-black text-stone-800 mt-0.5">
                      {orders.filter((o) => o.whatsappBillingStatus === 'delivered').length}
                    </p>
                  </div>
                </div>

                {/* Search & Status Filters */}
                <div className="flex flex-col sm:flex-row gap-3 items-center justify-between bg-white p-4 rounded-2xl border border-stone-200">
                  <div className="relative w-full sm:w-80">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={billingSearch}
                      onChange={(e) => setBillingSearch(e.target.value)}
                      placeholder="Search Order ID, customer, phone, table..."
                      className="w-full pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                    {[
                      { key: 'all', label: 'All Bills' },
                      { key: 'ready_to_send', label: 'Ready to Send' },
                      { key: 'whatsapp_opened', label: 'WhatsApp Opened' },
                      { key: 'sent', label: 'Sent' },
                      { key: 'delivered', label: 'Delivered' },
                      { key: 'failed', label: 'Failed' },
                    ].map((st) => (
                      <button
                        key={st.key}
                        type="button"
                        onClick={() => setBillingFilterStatus(st.key)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                          billingFilterStatus === st.key
                            ? 'bg-amber-500 text-stone-950 shadow-xs'
                            : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Billing Orders Container */}
                <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs overflow-hidden">
                  {filteredBillingOrders.length === 0 ? (
                    <div className="p-12 text-center text-stone-400 space-y-2">
                      <Receipt className="w-10 h-10 mx-auto text-stone-300" />
                      <h4 className="font-display font-bold text-stone-700 text-base">No Final Bills Found</h4>
                      <p className="text-xs text-stone-500 max-w-sm mx-auto">
                        Final bills are automatically generated when kitchen orders reach READY and are served by Admin (READY → COMPLETED).
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Mobile Cards (md:hidden) */}
                      <div className="md:hidden divide-y divide-stone-100">
                        {filteredBillingOrders.map((order) => {
                            const effectiveStatus: WhatsAppBillingStatus = order.whatsappBillingStatus || 'ready_to_send';
                            return (
                              <div key={order.id} className="p-4 space-y-3">
                                <div className="flex items-start justify-between">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono font-bold text-stone-900 text-sm">#{order.id}</span>
                                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                                        {order.tableNumber}
                                      </span>
                                    </div>
                                    <span className="text-xs font-semibold text-stone-800 block mt-0.5">
                                      {order.customerName}
                                    </span>
                                    <span className="text-xs text-stone-500 font-mono">
                                      {order.customerPhone}
                                    </span>
                                  </div>

                                  <div className="text-right">
                                    <span className="font-black text-amber-600 font-mono text-base block">
                                      Rs. {order.totalAmount.toLocaleString('en-US')}
                                    </span>
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold mt-1 border ${
                                      effectiveStatus === 'ready_to_send' ? 'bg-amber-100 text-amber-800 border-amber-300' :
                                      effectiveStatus === 'whatsapp_opened' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' :
                                      effectiveStatus === 'sent' ? 'bg-indigo-100 text-indigo-800 border-indigo-300' :
                                      effectiveStatus === 'delivered' ? 'bg-teal-100 text-teal-800 border-teal-300' :
                                      'bg-stone-100 text-stone-600 border-stone-200'
                                    }`}>
                                      {effectiveStatus.replace('_', ' ').toUpperCase()}
                                    </span>
                                  </div>
                                </div>

                                {/* Items Breakdown */}
                                <div className="p-2.5 rounded-xl bg-stone-50 border border-stone-200/80 text-[11px] space-y-1.5">
                                  <div className="space-y-1 divide-y divide-stone-200/60">
                                    {order.items.map((it, idx) => (
                                      <div key={idx} className={idx > 0 ? 'pt-1' : ''}>
                                        <div className="flex justify-between font-semibold text-stone-800">
                                          <span>{it.name} × {it.quantity}</span>
                                          <span className="font-mono">Rs. {(it.lineTotal || it.subtotal).toLocaleString('en-US')}</span>
                                        </div>
                                        <div className="text-[10px] text-stone-500 flex justify-between">
                                          <span>Base: Rs. {it.price} | Unit: Rs. {it.unitPrice || it.price}</span>
                                          {it.selectedCustomizations && it.selectedCustomizations.length > 0 && (
                                            <span className="text-amber-700 truncate ml-2">
                                              {it.selectedCustomizations.map((g) => g.selectedOptions.map((o) => o.priceDelta > 0 ? `${o.name} (+Rs.${o.priceDelta})` : o.name).join(', ')).join('; ')}
                                            </span>
                                          )}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                {/* Actions */}
                                <div className="flex items-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() => handleSendWhatsAppBill(order)}
                                    disabled={sendingBillId === order.id}
                                    className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-500 active:scale-98 text-white font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                                  >
                                    <MessageSquare className="w-3.5 h-3.5" />
                                    <span>{effectiveStatus === 'whatsapp_opened' || effectiveStatus === 'sent' ? 'Resend WhatsApp' : 'Send WhatsApp'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewingBillOrder(order)}
                                    className="p-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
                                    title="Preview Official Bill"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handlePrintFinalBill(order)}
                                    className="p-2 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700"
                                    title="Print Bill"
                                  >
                                    <Printer className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop Table View (hidden md:block) */}
                        <div className="hidden md:block overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase">
                              <tr>
                                <th className="py-3 px-4">Order ID</th>
                                <th className="py-3 px-4">Table</th>
                                <th className="py-3 px-4">Customer</th>
                                <th className="py-3 px-4">Itemized Breakdown</th>
                                <th className="py-3 px-4 text-right">Subtotal / Final</th>
                                <th className="py-3 px-4">Billing Status</th>
                                <th className="py-3 px-4 text-right">Actions</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-stone-100">
                              {filteredBillingOrders.map((order) => {
                                const effectiveStatus: WhatsAppBillingStatus = order.whatsappBillingStatus || 'ready_to_send';
                                return (
                                  <tr key={order.id} className="hover:bg-stone-50/70">
                                    <td className="py-3.5 px-4 font-mono font-bold text-stone-900">
                                      #{order.id}
                                    </td>
                                    <td className="py-3.5 px-4 font-bold text-amber-700 whitespace-nowrap">
                                      {order.tableNumber}
                                    </td>
                                    <td className="py-3.5 px-4">
                                      <span className="font-semibold text-stone-900 block">{order.customerName}</span>
                                      <span className="text-stone-500 text-[11px] font-mono">{order.customerPhone}</span>
                                    </td>
                                    <td className="py-3.5 px-4 max-w-xs">
                                      <div className="space-y-1">
                                        {order.items.map((it, idx) => (
                                          <div key={idx} className="text-[11px]">
                                            <span className="font-medium text-stone-800">{it.name} × {it.quantity}</span>
                                            <span className="text-stone-400 font-mono ml-1 text-[10px]">(Rs. {it.unitPrice || it.price} ea)</span>
                                            {it.selectedCustomizations && it.selectedCustomizations.length > 0 && (
                                              <span className="block text-[10px] text-amber-700 truncate">
                                                {it.selectedCustomizations.map((g) => g.selectedOptions.map((o) => o.priceDelta > 0 ? `+${o.name} (Rs.${o.priceDelta})` : o.name).join(', ')).join('; ')}
                                              </span>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    </td>
                                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                      <span className="font-bold text-amber-600 font-mono text-sm block">
                                        Rs. {order.totalAmount.toLocaleString('en-US')}
                                      </span>
                                      <span className="text-[10px] text-stone-400 font-mono">Taxes/Service: Rs. 0</span>
                                    </td>
                                    <td className="py-3.5 px-4 whitespace-nowrap">
                                      <div className="space-y-1">
                                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                          effectiveStatus === 'ready_to_send' ? 'bg-amber-100 text-amber-800 border-amber-300' :
                                          effectiveStatus === 'whatsapp_opened' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' :
                                          effectiveStatus === 'sent' ? 'bg-indigo-100 text-indigo-800 border-indigo-300' :
                                          effectiveStatus === 'delivered' ? 'bg-teal-100 text-teal-800 border-teal-300' :
                                          'bg-stone-100 text-stone-600 border-stone-200'
                                        }`}>
                                          <span className={`w-1.5 h-1.5 rounded-full ${
                                            effectiveStatus === 'ready_to_send' ? 'bg-amber-500 animate-pulse' :
                                            effectiveStatus === 'whatsapp_opened' ? 'bg-emerald-500' :
                                            effectiveStatus === 'sent' ? 'bg-indigo-500' :
                                            effectiveStatus === 'delivered' ? 'bg-teal-500' : 'bg-stone-400'
                                          }`} />
                                          {effectiveStatus.replace('_', ' ').toUpperCase()}
                                        </span>

                                        {/* Status Changer Dropdown */}
                                        <select
                                          value={effectiveStatus}
                                          onChange={(e) => handleUpdateBillingStatus(order.id, e.target.value as WhatsAppBillingStatus)}
                                          className="block text-[10px] text-stone-500 bg-stone-50 border border-stone-200 rounded px-1.5 py-0.5 cursor-pointer mt-1"
                                        >
                                          <option value="ready_to_send">Ready to Send</option>
                                          <option value="whatsapp_opened">WhatsApp Opened</option>
                                          <option value="sent">Mark as Sent</option>
                                          <option value="delivered">Mark Delivered/Paid</option>
                                          <option value="failed">Mark Failed</option>
                                        </select>
                                      </div>
                                    </td>
                                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => handleSendWhatsAppBill(order)}
                                          disabled={sendingBillId === order.id}
                                          className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                                          title={`Send bill to WhatsApp: ${order.customerPhone}`}
                                        >
                                          <MessageSquare className="w-3.5 h-3.5" />
                                          <span>{effectiveStatus === 'whatsapp_opened' || effectiveStatus === 'sent' ? 'Resend' : 'Send WhatsApp'}</span>
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => setPreviewingBillOrder(order)}
                                          className="p-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 cursor-pointer"
                                          title="Preview Official Bill"
                                        >
                                          <Eye className="w-3.5 h-3.5" />
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => handlePrintFinalBill(order)}
                                          className="p-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 cursor-pointer"
                                          title="Print Bill"
                                        >
                                          <Printer className="w-3.5 h-3.5" />
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() => handleDownloadFinalBill(order)}
                                          className="p-1.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 cursor-pointer"
                                          title="Download Bill Receipt"
                                        >
                                          <Download className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </>
                    )}
                  </div>
              </div>
            )}

            {/* 4. TABLE RESERVATIONS & PREORDERS TAB */}
            {activeTab === 'reservations' && (
              <div className="space-y-6">
                {/* Header Banner */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-stone-900 via-sky-950 to-stone-900 p-5 rounded-3xl text-white shadow-md border border-stone-800">
                  <div className="flex items-center space-x-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-500 to-blue-600 text-stone-950 flex items-center justify-center font-black shadow-lg shadow-sky-500/20">
                      <Calendar className="w-7 h-7 stroke-[2.2] text-white" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-black text-xl text-white">Table Reservations & Preorders</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/30">
                          SEATING & PREORDERS
                        </span>
                      </div>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Manage customer table bookings, seat guests, and automatically release preordered dishes to the kitchen.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddReservationModalOpen(true)}
                      className="py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl shadow-md flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>New Reservation</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        fetchReservations().then(setReservations).catch(() => {});
                        showFeedback('Reservations refreshed');
                      }}
                      className="p-2.5 bg-stone-800 hover:bg-stone-750 text-stone-200 border border-stone-700 rounded-xl transition-all cursor-pointer"
                      title="Refresh Reservations"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-2xs">
                    <span className="text-[11px] text-stone-500 font-medium">Total Bookings</span>
                    <p className="font-display text-2xl font-black text-stone-900 mt-0.5">
                      {reservations.length}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 shadow-2xs">
                    <span className="text-[11px] text-amber-800 font-bold flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-600" /> Pending Confirmation
                    </span>
                    <p className="font-display text-2xl font-black text-amber-950 mt-0.5">
                      {reservations.filter((r) => r.status === 'pending').length}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-sky-50/60 border border-sky-200 shadow-2xs">
                    <span className="text-[11px] text-sky-800 font-bold flex items-center gap-1">
                      <CheckCircle className="w-3 h-3 text-sky-600" /> Confirmed
                    </span>
                    <p className="font-display text-2xl font-black text-sky-950 mt-0.5">
                      {reservations.filter((r) => r.status === 'confirmed').length}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 shadow-2xs">
                    <span className="text-[11px] text-emerald-800 font-bold flex items-center gap-1">
                      <Users className="w-3 h-3 text-emerald-600" /> Seated & Dining
                    </span>
                    <p className="font-display text-2xl font-black text-emerald-950 mt-0.5">
                      {reservations.filter((r) => r.status === 'seated').length}
                    </p>
                  </div>
                </div>

                {/* Status Filters */}
                <div className="flex flex-wrap items-center gap-2 bg-white p-3 rounded-2xl border border-stone-200">
                  <span className="text-xs font-bold text-stone-500 uppercase tracking-wider px-2">Filter:</span>
                  {[
                    { key: 'all', label: 'All' },
                    { key: 'pending', label: 'Pending' },
                    { key: 'confirmed', label: 'Confirmed' },
                    { key: 'seated', label: 'Seated' },
                    { key: 'completed', label: 'Completed' },
                    { key: 'cancelled', label: 'Cancelled' },
                  ].map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => setReservationFilter(st.key)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        reservationFilter === st.key
                          ? 'bg-sky-600 text-white shadow-xs'
                          : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>

                {/* Reservations List */}
                <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs overflow-hidden">
                  {reservations.filter((r) => reservationFilter === 'all' || r.status === reservationFilter).length === 0 ? (
                    <div className="p-12 text-center text-stone-400 space-y-2">
                      <Calendar className="w-8 h-8 text-stone-300 mx-auto" />
                      <p className="text-sm font-semibold">No reservations found for this filter.</p>
                      <button
                        type="button"
                        onClick={() => setIsAddReservationModalOpen(true)}
                        className="text-xs font-bold text-amber-600 hover:text-amber-700 underline"
                      >
                        + Create a new reservation
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase">
                          <tr>
                            <th className="py-3 px-4">Booking ID</th>
                            <th className="py-3 px-4">Date & Time</th>
                            <th className="py-3 px-4">Table & Guests</th>
                            <th className="py-3 px-4">Customer Details</th>
                            <th className="py-3 px-4">Preordered Dishes</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {reservations
                            .filter((r) => reservationFilter === 'all' || r.status === reservationFilter)
                            .map((res) => {
                              const preorderTotal = res.preorderItems?.reduce((sum: number, item: OrderItem) => sum + ((item.unitPrice || item.price) * item.quantity), 0) || 0;
                              return (
                                <tr key={res.id} className="hover:bg-stone-50/70">
                                  <td className="py-3.5 px-4 font-mono font-bold text-stone-900 whitespace-nowrap">
                                    #{res.id}
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <span className="font-bold text-stone-800 block">{res.reservationDate}</span>
                                    <span className="text-[11px] text-stone-500 font-mono">{res.reservationTime}</span>
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 block w-max">
                                      {res.tableNumber || 'Assigned on arrival'}
                                    </span>
                                    <span className="text-[11px] text-stone-500 font-semibold mt-0.5 block">
                                      👥 {res.guestCount} {res.guestCount === 1 ? 'Guest' : 'Guests'}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4">
                                    <span className="font-bold text-stone-900 block">{res.customerName}</span>
                                    <a
                                      href={`tel:${res.customerPhone}`}
                                      className="text-stone-500 hover:text-sky-600 text-[11px] font-mono block"
                                    >
                                      {res.customerPhone}
                                    </a>
                                    {res.specialRequests && (
                                      <p className="text-[10px] text-stone-500 italic mt-0.5 max-w-xs">
                                        "{res.specialRequests}"
                                      </p>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 max-w-xs">
                                    {res.preorderItems && res.preorderItems.length > 0 ? (
                                      <div className="space-y-1 bg-amber-50/70 p-2 rounded-xl border border-amber-200/80">
                                        <div className="flex items-center justify-between font-bold text-amber-900 text-[11px]">
                                          <span>{res.preorderItems.length} {res.preorderItems.length === 1 ? 'dish' : 'dishes'}</span>
                                          <span className="font-mono">Rs. {preorderTotal.toLocaleString('en-US')}</span>
                                        </div>
                                        <div className="space-y-0.5 text-[10px] text-stone-700">
                                          {res.preorderItems.map((it: OrderItem, idx: number) => (
                                            <div key={idx} className="flex justify-between">
                                              <span className="truncate">{it.name} × {it.quantity}</span>
                                              <span className="font-mono text-stone-500">Rs. {((it.unitPrice || it.price) * it.quantity).toLocaleString()}</span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    ) : (
                                      <span className="text-stone-400 text-[11px] italic">No preorder</span>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 whitespace-nowrap">
                                    <span
                                      className={`px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                                        res.status === 'confirmed'
                                          ? 'bg-sky-100 text-sky-800 border border-sky-300'
                                          : res.status === 'seated'
                                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                          : res.status === 'cancelled'
                                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                                          : res.status === 'completed'
                                          ? 'bg-stone-100 text-stone-700 border border-stone-200'
                                          : 'bg-amber-100 text-amber-900 border border-amber-300'
                                      }`}
                                    >
                                      {res.status}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                    <div className="flex items-center justify-end gap-1.5">
                                      {res.status === 'pending' && (
                                        <button
                                          type="button"
                                          onClick={() => handleReservationStatusChange(res.id, 'confirmed')}
                                          className="py-1 px-2.5 bg-sky-600 hover:bg-sky-500 text-white font-bold rounded-lg text-xs cursor-pointer shadow-xs"
                                        >
                                          Confirm
                                        </button>
                                      )}
                                      {(res.status === 'confirmed' || res.status === 'pending') && (
                                        <button
                                          type="button"
                                          onClick={() => handleReservationStatusChange(res.id, 'seated')}
                                          className="py-1 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs cursor-pointer shadow-xs"
                                          title="Mark guest as seated and send any preorders to kitchen"
                                        >
                                          Seat Guest
                                        </button>
                                      )}
                                      {res.status === 'seated' && (
                                        <button
                                          type="button"
                                          onClick={() => handleReservationStatusChange(res.id, 'completed')}
                                          className="py-1 px-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold rounded-lg text-xs cursor-pointer"
                                        >
                                          Complete
                                        </button>
                                      )}
                                      {res.status !== 'cancelled' && res.status !== 'completed' && (
                                        <button
                                          type="button"
                                          onClick={() => handleReservationStatusChange(res.id, 'cancelled')}
                                          className="py-1 px-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold rounded-lg text-xs cursor-pointer"
                                        >
                                          Cancel
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteRes(res.id)}
                                        className="p-1 rounded-lg text-stone-400 hover:text-rose-600 cursor-pointer"
                                        title="Delete reservation"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 5. STORED RECEIPTS & REFUND AUDIT TAB */}
            {activeTab === 'refunds' && (
              <div className="space-y-6">
                {/* Header Banner */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-stone-900 via-amber-950 to-stone-900 p-5 rounded-3xl text-white shadow-md border border-stone-800">
                  <div className="flex items-center space-x-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-stone-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/20">
                      <RotateCcw className="w-7 h-7 stroke-[2.2] text-stone-950" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-black text-xl text-white">Stored Receipts & Refund Records</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          FINANCIAL LEDGER
                        </span>
                      </div>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Official printable receipts for completed payments and full audit trails for customer refunds.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        fetchReceipts().then(setReceiptsList).catch(() => {});
                        fetchRefunds().then(setRefundsList).catch(() => {});
                        showFeedback('Receipts & Refunds ledger refreshed');
                      }}
                      className="py-2.5 px-4 bg-stone-800 hover:bg-stone-750 text-stone-200 border border-stone-700 font-bold text-xs rounded-xl shadow-xs flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh Ledger</span>
                    </button>
                  </div>
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl bg-white border border-stone-200 shadow-2xs">
                    <span className="text-[11px] text-stone-500 font-medium">Stored Paid Receipts</span>
                    <p className="font-display text-2xl font-black text-stone-900 mt-0.5">
                      {receiptsList.length}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 shadow-2xs">
                    <span className="text-[11px] text-emerald-800 font-bold flex items-center gap-1">
                      <Banknote className="w-3 h-3 text-emerald-600" /> Total Paid Collections
                    </span>
                    <p className="font-display text-2xl font-black text-emerald-950 mt-0.5">
                      Rs. {receiptsList.reduce((sum, r) => sum + (r.paidAmount || 0), 0).toLocaleString('en-US')}
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200 shadow-2xs">
                    <span className="text-[11px] text-rose-800 font-bold flex items-center gap-1">
                      <RotateCcw className="w-3 h-3 text-rose-600" /> Total Refunds Issued
                    </span>
                    <p className="font-display text-2xl font-black text-rose-950 mt-0.5">
                      {refundsList.length} (Rs. {refundsList.reduce((sum, r) => sum + (r.refundAmount || 0), 0).toLocaleString('en-US')})
                    </p>
                  </div>
                  <div className="p-4 rounded-2xl bg-stone-100 border border-stone-200 shadow-2xs">
                    <span className="text-[11px] text-stone-600 font-medium">Unpaid Live Orders</span>
                    <p className="font-display text-2xl font-black text-stone-800 mt-0.5">
                      {orders.filter((o) => o.paymentStatus !== 'paid' && o.paymentStatus !== 'refunded').length}
                    </p>
                  </div>
                </div>

                {/* Stored Receipts Table */}
                <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs overflow-hidden">
                  <div className="p-4 bg-stone-50/70 border-b border-stone-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-emerald-600" />
                      <h4 className="font-bold text-stone-900 text-sm">Stored Official Receipts ({receiptsList.length})</h4>
                    </div>
                    <span className="text-xs text-stone-500">Auto-saved when order is marked paid</span>
                  </div>

                  {receiptsList.length === 0 ? (
                    <div className="p-10 text-center text-stone-400 text-xs">
                      No stored receipts yet. As orders are marked Paid, receipts are permanently recorded here.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase">
                          <tr>
                            <th className="py-3 px-4">Receipt #</th>
                            <th className="py-3 px-4">Order #</th>
                            <th className="py-3 px-4">Date & Time</th>
                            <th className="py-3 px-4">Table</th>
                            <th className="py-3 px-4">Customer</th>
                            <th className="py-3 px-4">Payment Method</th>
                            <th className="py-3 px-4 text-right">Paid Amount</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {receiptsList.map((rec) => {
                            const order = orders.find((o) => o.id === rec.orderId);
                            return (
                              <tr key={rec.id} className="hover:bg-stone-50/70">
                                <td className="py-3.5 px-4 font-mono font-bold text-amber-700 whitespace-nowrap">
                                  {rec.receiptNumber}
                                </td>
                                <td className="py-3.5 px-4 font-mono font-bold text-stone-900 whitespace-nowrap">
                                  #{rec.orderId}
                                </td>
                                <td className="py-3.5 px-4 text-stone-500 whitespace-nowrap">
                                  {new Date(rec.paidAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                  <span className="block text-[10px] text-stone-400">
                                    {new Date(rec.paidAt).toLocaleDateString()}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 font-bold text-stone-700 whitespace-nowrap">
                                  {rec.tableNumber}
                                </td>
                                <td className="py-3.5 px-4">
                                  <span className="font-semibold text-stone-900 block">{rec.customerName}</span>
                                  <span className="text-[11px] text-stone-500 font-mono">{rec.customerPhone}</span>
                                </td>
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-800 font-mono text-[11px] uppercase font-bold">
                                    {rec.paymentMethod}
                                  </span>
                                </td>
                                <td className="py-3.5 px-4 text-right font-black text-stone-900 tabular-nums">
                                  Rs. {rec.paidAmount.toLocaleString('en-US')}
                                </td>
                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  {getPaymentStatusBadge(rec.paymentStatus)}
                                </td>
                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <div className="flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setReceiptModalReceipt(rec);
                                        setIsReceiptModalOpen(true);
                                      }}
                                      className="py-1 px-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                                      title="View / Print Receipt"
                                    >
                                      <Printer className="w-3.5 h-3.5" />
                                      <span>Receipt</span>
                                    </button>
                                    {order && order.paymentStatus !== 'refunded' && (
                                      <button
                                        type="button"
                                        onClick={() => handleOpenRefundModal(order)}
                                        className="py-1 px-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold rounded-lg text-xs flex items-center gap-1 cursor-pointer"
                                        title="Issue Refund for this order"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        <span>Refund</span>
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Refund Audit Ledger */}
                <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs overflow-hidden">
                  <div className="p-4 bg-stone-50/70 border-b border-stone-200 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <RotateCcw className="w-4 h-4 text-rose-600" />
                      <h4 className="font-bold text-stone-900 text-sm">Refund Audit Ledger ({refundsList.length})</h4>
                    </div>
                    <span className="text-xs text-stone-500">Full financial accountability record</span>
                  </div>

                  {refundsList.length === 0 ? (
                    <div className="p-10 text-center text-stone-400 text-xs">
                      No refunds have been processed.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase">
                          <tr>
                            <th className="py-3 px-4">Refund ID</th>
                            <th className="py-3 px-4">Order #</th>
                            <th className="py-3 px-4">Date & Time</th>
                            <th className="py-3 px-4 text-right">Amount Refunded</th>
                            <th className="py-3 px-4">Method</th>
                            <th className="py-3 px-4">Reason</th>
                            <th className="py-3 px-4">Processed By</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-stone-100">
                          {refundsList.map((ref) => (
                            <tr key={ref.id} className="hover:bg-stone-50/70">
                              <td className="py-3.5 px-4 font-mono font-bold text-rose-700 whitespace-nowrap">
                                #{ref.id}
                              </td>
                              <td className="py-3.5 px-4 font-mono font-bold text-stone-900 whitespace-nowrap">
                                #{ref.orderId}
                              </td>
                              <td className="py-3.5 px-4 text-stone-500 whitespace-nowrap">
                                {new Date(ref.processedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                <span className="block text-[10px] text-stone-400">
                                  {new Date(ref.processedAt).toLocaleDateString()}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 text-right font-black text-rose-700 tabular-nums">
                                -Rs. {ref.refundAmount.toLocaleString('en-US')}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-800 font-mono text-[11px] uppercase font-bold">
                                  {ref.refundMethod}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 max-w-sm text-stone-800 font-medium">
                                {ref.refundReason}
                              </td>
                              <td className="py-3.5 px-4 text-stone-600 whitespace-nowrap">
                                {ref.processedBy || 'Admin'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* KITCHEN MONITORING & ACTIVITY TAB */}
            {activeTab === 'kitchen' && (
              <div className="space-y-6">
                {/* Header Banner */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-stone-900 to-stone-950 p-5 rounded-3xl text-white shadow-md border border-stone-800">
                  <div className="flex items-center space-x-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-stone-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/20">
                      <ChefHat className="w-7 h-7 stroke-[2.2]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-display font-black text-xl text-white">Kitchen Display Monitoring</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                          LIVE KDS
                        </span>
                      </div>
                      <p className="text-xs text-stone-400 mt-0.5">
                        Real-time order synchronization with chef tablets & kitchen display stations.
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href="/chef/login"
                      target="_blank"
                      rel="noreferrer"
                      className="py-2.5 px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl shadow-md shadow-amber-500/20 flex items-center gap-2 transition-all cursor-pointer"
                    >
                      <ChefHat className="w-4 h-4 text-stone-950" />
                      <span>Open Chef Station</span>
                      <ExternalLink className="w-3.5 h-3.5 text-stone-800" />
                    </a>
                  </div>
                </div>

                {/* Kitchen Summary Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div className="p-3.5 rounded-2xl bg-white border border-stone-200 shadow-2xs">
                    <span className="text-[11px] text-stone-500 font-medium">Total Orders</span>
                    <p className="font-display text-2xl font-black text-stone-900 mt-0.5">
                      {stats?.kitchenTotalOrders ?? orders.length}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200 shadow-2xs">
                    <span className="text-[11px] text-blue-700 font-bold flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-blue-500" /> New Incoming
                    </span>
                    <p className="font-display text-2xl font-black text-blue-900 mt-0.5">
                      {stats?.kitchenNewOrders ?? orders.filter((o) => o.status === 'New').length}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-200 shadow-2xs">
                    <span className="text-[11px] text-purple-700 font-bold flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-purple-500" /> Accepted
                    </span>
                    <p className="font-display text-2xl font-black text-purple-900 mt-0.5">
                      {stats?.kitchenAcceptedOrders ?? orders.filter((o) => o.status === 'Accepted').length}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-amber-50/60 border border-amber-200 shadow-2xs">
                    <span className="text-[11px] text-amber-700 font-bold flex items-center gap-1">
                      <Flame className="w-3 h-3 text-amber-500" /> Preparing
                    </span>
                    <p className="font-display text-2xl font-black text-amber-900 mt-0.5">
                      {stats?.kitchenPreparingOrders ?? orders.filter((o) => o.status === 'Preparing').length}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-emerald-50/60 border border-emerald-200 shadow-2xs">
                    <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-500" /> Ready to Serve
                    </span>
                    <p className="font-display text-2xl font-black text-emerald-900 mt-0.5">
                      {stats?.kitchenReadyOrders ?? orders.filter((o) => o.status === 'Ready').length}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-stone-100 border border-stone-200 shadow-2xs">
                    <span className="text-[11px] text-stone-600 font-medium">Completed</span>
                    <p className="font-display text-2xl font-black text-stone-700 mt-0.5">
                      {stats?.kitchenCompletedOrders ?? orders.filter((o) => o.status === 'Completed').length}
                    </p>
                  </div>
                </div>

                {/* Two Panels: Activity Stream + Live Active Kitchen Orders */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  {/* Left Column (5 cols): Real-Time Kitchen Activity Panel */}
                  <div className="lg:col-span-5 bg-white rounded-3xl border border-stone-200 shadow-2xs p-5 flex flex-col h-full min-h-[420px]">
                    <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-amber-500" />
                        <h4 className="font-display font-bold text-stone-900 text-sm">
                          Real-Time Kitchen Activity
                        </h4>
                      </div>
                      <span className="text-[10px] uppercase font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        Live Stream
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-3 max-h-[500px] pr-1">
                      {kitchenActivities.length === 0 ? (
                        <div className="py-12 text-center text-stone-400 text-xs">
                          <ChefHat className="w-8 h-8 mx-auto text-stone-300 mb-2" />
                          <p>No kitchen activity recorded yet.</p>
                          <p className="text-[11px] text-stone-400 mt-0.5">
                            Status changes and chef updates will appear here live.
                          </p>
                        </div>
                      ) : (
                        kitchenActivities.map((act) => {
                          let badgeBg = 'bg-stone-100 text-stone-700 border-stone-200';
                          if (act.action.includes('New') || act.status === 'New') {
                            badgeBg = 'bg-blue-100 text-blue-800 border-blue-200';
                          } else if (act.action.includes('Accepted') || act.status === 'Accepted') {
                            badgeBg = 'bg-purple-100 text-purple-800 border-purple-200';
                          } else if (act.action.includes('Preparing') || act.status === 'Preparing') {
                            badgeBg = 'bg-amber-100 text-amber-800 border-amber-200';
                          } else if (act.action.includes('Ready') || act.status === 'Ready') {
                            badgeBg = 'bg-emerald-100 text-emerald-800 border-emerald-200';
                          } else if (act.action.includes('Completed') || act.status === 'Completed') {
                            badgeBg = 'bg-stone-100 text-stone-700 border-stone-200';
                          } else if (act.action.includes('Cancelled') || act.status === 'Cancelled') {
                            badgeBg = 'bg-rose-100 text-rose-800 border-rose-200';
                          }

                          return (
                            <div
                              key={act.id}
                              className="p-3 rounded-2xl bg-stone-50 border border-stone-150 hover:bg-stone-100/70 transition-colors text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-mono text-stone-500 font-semibold">
                                  {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeBg}`}>
                                  {act.action}
                                </span>
                              </div>
                              <p className="font-semibold text-stone-900 leading-snug">
                                {act.details}
                              </p>
                              <div className="flex items-center justify-between text-[10px] text-stone-500 pt-0.5">
                                <span className="flex items-center gap-1 font-medium text-amber-700">
                                  <ChefHat className="w-3 h-3 text-amber-500" /> {act.performedByName} ({act.performedByRole})
                                </span>
                                <span className="font-mono font-bold text-stone-600">Table {act.tableNumber}</span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  {/* Right Column (7 cols): Active Kitchen Orders Display */}
                  <div className="lg:col-span-7 bg-white rounded-3xl border border-stone-200 shadow-2xs p-5 flex flex-col h-full min-h-[420px]">
                    <div className="flex items-center justify-between pb-3 border-b border-stone-100 mb-4">
                      <div className="flex items-center gap-2">
                        <UtensilsCrossed className="w-4 h-4 text-amber-500" />
                        <h4 className="font-display font-bold text-stone-900 text-sm">
                          Live Active Kitchen Queue
                        </h4>
                      </div>
                      <span className="text-xs text-stone-500 font-mono">
                        {orders.filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled').length} Active
                      </span>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-3 max-h-[500px] pr-1">
                      {orders.filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled').length === 0 ? (
                        <div className="py-12 text-center text-stone-400 text-xs">
                          <CheckCircle2 className="w-8 h-8 mx-auto text-emerald-400 mb-2" />
                          <p className="font-semibold text-stone-700">Kitchen Queue is Empty</p>
                          <p className="text-[11px] text-stone-400 mt-0.5">
                            All kitchen orders have been prepared and served.
                          </p>
                        </div>
                      ) : (
                        orders
                          .filter((o) => o.status !== 'Completed' && o.status !== 'Cancelled')
                          .map((order) => (
                            <div
                              key={order.id}
                              className="p-4 rounded-2xl border border-stone-200 bg-stone-50/50 hover:bg-stone-50 space-y-3 transition-colors"
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2.5">
                                  <span className="px-2.5 py-1 rounded-xl bg-amber-500 text-stone-950 font-black text-xs font-mono">
                                    TBL {order.tableNumber}
                                  </span>
                                  <div>
                                    <span className="font-mono font-bold text-xs text-stone-900">#{order.id}</span>
                                    <span className="text-[11px] text-stone-500 block">{order.customerName}</span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                                    order.status === 'New' ? 'bg-blue-100 text-blue-800' :
                                    order.status === 'Accepted' ? 'bg-purple-100 text-purple-800' :
                                    order.status === 'Preparing' ? 'bg-amber-100 text-amber-800 animate-pulse' :
                                    order.status === 'Ready' ? 'bg-emerald-100 text-emerald-800' :
                                    'bg-stone-100 text-stone-700'
                                  }`}>
                                    {order.status}
                                  </span>
                                </div>
                              </div>

                              {/* Dishes */}
                              <div className="space-y-1.5 text-xs text-stone-700 bg-white p-2.5 rounded-xl border border-stone-200">
                                {order.items.map((it, idx) => (
                                  <div key={idx} className="space-y-0.5">
                                    <div className="flex justify-between items-center text-xs">
                                      <span className="font-semibold text-stone-900">{it.name}</span>
                                      <span className="font-mono font-bold text-amber-700">×{it.quantity}</span>
                                    </div>
                                    {it.selectedCustomizations && it.selectedCustomizations.length > 0 && (
                                      <div className="flex flex-wrap gap-1 text-[10px] text-stone-600">
                                        {it.selectedCustomizations.map((g, gi) => (
                                          <span key={gi} className="bg-amber-100/70 text-amber-900 px-1.5 py-0.2 rounded font-medium">
                                            {g.groupName}: {g.selectedOptions.map((o) => o.name).join(', ')}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                    {it.specialInstructions && (
                                      <p className="text-[10px] text-amber-800 italic">
                                        "{it.specialInstructions}"
                                      </p>
                                    )}
                                  </div>
                                ))}
                                {order.orderNotes && (
                                  <p className="text-[11px] text-amber-700 italic pt-1 border-t border-stone-100">
                                    Customer Note: "{order.orderNotes}"
                                  </p>
                                )}
                              </div>

                              {/* Kitchen Notes */}
                              {order.kitchenNotes && order.kitchenNotes.length > 0 && (
                                <div className="text-[11px] space-y-1">
                                  <span className="font-bold text-stone-500 flex items-center gap-1">
                                    <MessageSquare className="w-3 h-3 text-amber-500" /> Chef Notes:
                                  </span>
                                  {order.kitchenNotes.map((kn) => (
                                    <div key={kn.id} className="p-2 bg-amber-50/60 border border-amber-200 rounded-lg text-amber-900">
                                      <span className="font-bold text-amber-800">{kn.chefName}: </span>
                                      <span>{kn.note}</span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {/* Kitchen Stage Status & Admin Serve Control */}
                              <div className="flex items-center justify-between pt-2 border-t border-stone-200/80 text-xs">
                                <span className="text-[11px] text-stone-500 font-mono">
                                  Placed: {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </span>

                                <div className="flex items-center gap-2">
                                  {order.status === 'Ready' ? (
                                    <button
                                      type="button"
                                      onClick={() => handleServeOrder(order.id)}
                                      className="py-1.5 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs flex items-center gap-1 shadow-xs cursor-pointer animate-pulse"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>[SERVE ORDER]</span>
                                    </button>
                                  ) : (
                                    <span className="text-[11px] font-bold text-stone-600 bg-stone-100 px-2.5 py-1 rounded-lg">
                                      {order.status === 'New' && 'Awaiting Chef Acceptance'}
                                      {order.status === 'Accepted' && `Accepted by ${order.assignedChefName || 'Chef'}`}
                                      {order.status === 'Preparing' && `Preparing (${order.assignedChefName || 'Chef'})`}
                                      {order.status === 'Completed' && 'Served & Completed'}
                                      {order.status === 'Cancelled' && 'Cancelled'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))
                      )}
                    </div>
                  </div>
                </div>

                {/* CHEF ACCOUNTS MANAGEMENT */}
                <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
                    <div>
                      <div className="flex items-center gap-2">
                        <ChefHat className="w-5 h-5 text-amber-500" />
                        <h4 className="font-display font-bold text-stone-900 text-base">
                          Authorized Kitchen Chef Accounts
                        </h4>
                      </div>
                      <p className="text-xs text-stone-500 mt-0.5">
                        Manage chefs who can access the Kitchen Display System (KDS) at /chef/login.
                      </p>
                    </div>

                    <button
                      onClick={openCreateChefPage}
                      className="py-2 px-3.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-xl flex items-center gap-1.5 shadow-xs cursor-pointer self-start sm:self-auto"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add New Chef</span>
                    </button>
                  </div>

                  {/* Mobile Chef Cards View (md:hidden) - One view without horizontal scrolling */}
                  <div className="md:hidden space-y-3">
                    {chefs.length === 0 ? (
                      <div className="py-6 text-center text-stone-400 text-xs">
                        No chef accounts found.
                      </div>
                    ) : (
                      chefs.map((chef) => (
                        <div key={chef.id} className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2.5">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-700 flex items-center justify-center font-bold">
                                <ChefHat className="w-4 h-4" />
                              </div>
                              <div>
                                <span className="font-bold text-stone-900 text-xs block">{chef.name}</span>
                                <span className="capitalize font-semibold text-amber-800 text-[10px] bg-amber-50 px-1.5 py-0.2 rounded border border-amber-200">
                                  {chef.role.replace('_', ' ')}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {/* Availability Toggle */}
                              <button
                                type="button"
                                onClick={() => handleToggleChefAvailability(chef)}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors cursor-pointer flex items-center gap-1 ${
                                  chef.isAvailable !== false
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                    : 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                                }`}
                                title={chef.isAvailable !== false ? 'Click to set Unavailable' : 'Click to set Available'}
                              >
                                <span className={`w-1.5 h-1.5 rounded-full ${chef.isAvailable !== false ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                                <span>{chef.isAvailable !== false ? 'Available' : 'Unavailable'}</span>
                              </button>

                              <button
                                onClick={() => handleToggleChefStatus(chef)}
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                                  chef.isActive
                                    ? 'bg-stone-100 text-stone-700 border-stone-200 hover:bg-stone-200'
                                    : 'bg-stone-200 text-stone-500 border-stone-300 hover:bg-stone-300'
                                }`}
                                title="Toggle Login Access"
                              >
                                {chef.isActive ? 'Active' : 'Inactive'}
                              </button>
                            </div>
                          </div>

                          <div className="text-[11px] text-stone-600 bg-white p-2.5 rounded-xl border border-stone-150 space-y-1">
                            <div className="flex justify-between">
                              <span className="text-stone-400">Username:</span>
                              <span className="font-mono font-bold text-stone-800">{chef.username}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-stone-400">Email:</span>
                              <span className="text-stone-700">{chef.email}</span>
                            </div>
                            {chef.phone && (
                              <div className="flex justify-between">
                                <span className="text-stone-400">Phone:</span>
                                <span className="font-mono text-stone-700">{chef.phone}</span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-end gap-2 pt-1 border-t border-stone-200/60">
                            <button
                              onClick={() => openEditChefPage(chef)}
                              className="px-3 py-1.5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              onClick={() => handleDeleteChef(chef.id, chef.name)}
                              className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  {/* Desktop Table View (hidden md:block) */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase font-semibold">
                        <tr>
                          <th className="py-2.5 px-3">Chef</th>
                          <th className="py-2.5 px-3">Role</th>
                          <th className="py-2.5 px-3">Username & Email</th>
                          <th className="py-2.5 px-3">Phone</th>
                          <th className="py-2.5 px-3">Availability</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {chefs.length === 0 ? (
                          <tr>
                            <td colSpan={7} className="py-6 text-center text-stone-400">
                              No chef accounts found.
                            </td>
                          </tr>
                        ) : (
                          chefs.map((chef) => (
                            <tr key={chef.id} className="hover:bg-stone-50/70">
                              <td className="py-3 px-3">
                                <div className="flex items-center space-x-2.5">
                                  <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-700 flex items-center justify-center font-bold">
                                    <ChefHat className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <span className="font-bold text-stone-900 block">{chef.name}</span>
                                    {chef.specialization && (
                                      <span className="text-[10px] text-stone-400">{chef.specialization}</span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <span className="capitalize font-semibold text-stone-700 bg-stone-100 px-2 py-0.5 rounded-md text-[11px]">
                                  {chef.role.replace('_', ' ')}
                                </span>
                              </td>
                              <td className="py-3 px-3">
                                <span className="font-mono font-bold text-stone-800 block">{chef.username}</span>
                                <span className="text-stone-500 text-[11px]">{chef.email}</span>
                              </td>
                              <td className="py-3 px-3 text-stone-600 font-mono">
                                {chef.phone || '—'}
                              </td>
                              <td className="py-3 px-3">
                                <button
                                  type="button"
                                  onClick={() => handleToggleChefAvailability(chef)}
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors cursor-pointer flex items-center gap-1.5 ${
                                    chef.isAvailable !== false
                                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 shadow-2xs'
                                      : 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                                  }`}
                                  title={chef.isAvailable !== false ? 'Click to make Unavailable' : 'Click to make Available'}
                                >
                                  <span className={`w-1.5 h-1.5 rounded-full ${chef.isAvailable !== false ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                                  <span>{chef.isAvailable !== false ? 'Available' : 'Unavailable'}</span>
                                </button>
                              </td>
                              <td className="py-3 px-3">
                                <button
                                  onClick={() => handleToggleChefStatus(chef)}
                                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                                    chef.isActive
                                      ? 'bg-stone-100 text-stone-700 border-stone-200 hover:bg-stone-200'
                                      : 'bg-stone-200 text-stone-500 border-stone-300 hover:bg-stone-300'
                                  }`}
                                >
                                  {chef.isActive ? 'Active' : 'Inactive'}
                                </button>
                              </td>
                              <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                                <button
                                  onClick={() => openEditChefPage(chef)}
                                  className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                                  title="Edit chef"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteChef(chef.id, chef.name)}
                                  className="p-1.5 rounded-lg bg-stone-100 hover:bg-rose-100 text-stone-500 hover:text-rose-600 cursor-pointer"
                                  title="Delete chef"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* CHEF ACCOUNTS & KITCHEN TEAM MANAGEMENT TAB */}
            {activeTab === 'chefs' && (
              <div className="space-y-6">
                {chefSubView === 'create' || chefSubView === 'edit' ? (
                  /* DEDICATED NEW PAGE FOR CHEF CREATION / EDITING */
                  <div className="space-y-6 animate-in fade-in duration-200">
                    {/* Page Header with Back Button */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-stone-200 shadow-2xs">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setChefSubView('list');
                            setEditingChef(null);
                          }}
                          className="p-2.5 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors cursor-pointer flex items-center justify-center shrink-0"
                          title="Back to Chef Accounts list"
                        >
                          <ArrowLeft className="w-5 h-5 text-stone-800" />
                        </button>
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-700 flex items-center justify-center font-bold shrink-0">
                            <ChefHat className="w-6 h-6" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="font-display font-black text-xl text-stone-900">
                                {chefSubView === 'create' ? 'Create New Chef Account' : `Edit Chef: ${editingChef?.name || ''}`}
                              </h3>
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                Kitchen Display System (KDS)
                              </span>
                            </div>
                            <p className="text-xs text-stone-500 mt-0.5">
                              Authorized kitchen staff account, station assignment, credentials, and live order availability.
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        <button
                          type="button"
                          onClick={() => {
                            setChefSubView('list');
                            setEditingChef(null);
                          }}
                          className="px-4 py-2 rounded-xl border border-stone-200 text-stone-700 text-xs font-semibold hover:bg-stone-50 cursor-pointer transition-colors"
                        >
                          Back to Chefs List
                        </button>
                      </div>
                    </div>

                    {/* Dedicated Form Card */}
                    <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs p-6 sm:p-8">
                      <form onSubmit={handleSaveChef} className="space-y-6 max-w-3xl">
                        {/* Section 1: Basic Information */}
                        <div className="space-y-4">
                          <div className="border-b border-stone-100 pb-2">
                            <h4 className="font-display font-bold text-stone-900 text-sm uppercase tracking-wider">
                              1. Chef Profile & Station Specialization
                            </h4>
                            <p className="text-xs text-stone-400">Personal chef name and assigned kitchen station specialization.</p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                                Full Chef Name <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={editingChef?.name || ''}
                                onChange={(e) => setEditingChef({ ...editingChef!, name: e.target.value })}
                                placeholder="e.g. Chef Ravi Kumar"
                                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                                Station Specialization / Tagline
                              </label>
                              <input
                                type="text"
                                value={editingChef?.specialization || ''}
                                onChange={(e) => setEditingChef({ ...editingChef!, specialization: e.target.value })}
                                placeholder="e.g. Grill & Kottu Master / Wok & Rice Specialist"
                                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                                Kitchen Role
                              </label>
                              <select
                                value={editingChef?.role || 'line_chef'}
                                onChange={(e) => setEditingChef({ ...editingChef!, role: e.target.value as any })}
                                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                              >
                                <option value="head_chef">Head Chef (Lead Kitchen Station)</option>
                                <option value="line_chef">Line Chef (Wok & Hot Meals)</option>
                                <option value="pastry_chef">Pastry & Dessert Chef (Ice Cream / Sweets)</option>
                                <option value="chef">Kitchen Chef (General Station)</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                                Contact Phone Number
                              </label>
                              <input
                                type="tel"
                                value={editingChef?.phone || editingChef?.phoneNumber || ''}
                                onChange={(e) =>
                                  setEditingChef({
                                    ...editingChef!,
                                    phone: e.target.value,
                                    phoneNumber: e.target.value,
                                  })
                                }
                                placeholder="e.g. 0771234567"
                                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Section 2: Login Credentials */}
                        <div className="space-y-4 pt-2">
                          <div className="border-b border-stone-100 pb-2">
                            <h4 className="font-display font-bold text-stone-900 text-sm uppercase tracking-wider">
                              2. KDS Sign-In Credentials (/chef/login)
                            </h4>
                            <p className="text-xs text-stone-400">Used by the chef to authenticate into the kitchen display system.</p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                                Sign-in Username <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="text"
                                required
                                value={editingChef?.username || ''}
                                onChange={(e) => setEditingChef({ ...editingChef!, username: e.target.value.toLowerCase().trim() })}
                                placeholder="e.g. chef_ravi"
                                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                              />
                            </div>

                            <div>
                              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                                Sign-in Password / Passcode {chefSubView === 'create' && <span className="text-rose-500">*</span>}
                              </label>
                              <input
                                type="text"
                                required={chefSubView === 'create'}
                                value={editingChef?.password || ''}
                                onChange={(e) => setEditingChef({ ...editingChef!, password: e.target.value })}
                                placeholder={chefSubView === 'edit' ? '(Leave empty to keep current password)' : 'e.g. 0728044969 or chef123'}
                                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm font-mono text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                              />
                              <p className="text-[10px] text-stone-400 mt-1">Default passcode: 0728044969 (or set custom).</p>
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-stone-700 mb-1.5">
                              Staff Email Address
                            </label>
                            <input
                              type="email"
                              value={editingChef?.email || ''}
                              onChange={(e) => setEditingChef({ ...editingChef!, email: e.target.value })}
                              placeholder="e.g. ravi@foody.lk"
                              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-sm text-stone-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 transition-all"
                            />
                          </div>
                        </div>

                        {/* Section 3: Duty & Availability Status */}
                        <div className="space-y-4 pt-2">
                          <div className="border-b border-stone-100 pb-2">
                            <h4 className="font-display font-bold text-stone-900 text-sm uppercase tracking-wider">
                              3. Real-Time Order Readiness & Status
                            </h4>
                            <p className="text-xs text-stone-400">Admin control: change chef availability to accept orders or mark off duty.</p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            {/* Option 1: Available */}
                            <div
                              onClick={() =>
                                setEditingChef({
                                  ...editingChef!,
                                  isAvailable: true,
                                  availabilityStatus: 'available',
                                })
                              }
                              className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-3 ${
                                editingChef?.isAvailable !== false
                                  ? 'border-emerald-500 bg-emerald-50/60 text-emerald-950 shadow-xs'
                                  : 'border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300'
                              }`}
                            >
                              <div className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                                editingChef?.isAvailable !== false ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-stone-300'
                              }`}>
                                {editingChef?.isAvailable !== false && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </div>
                              <div>
                                <span className="font-bold text-sm block text-emerald-900">
                                  Available (On Duty)
                                </span>
                                <p className="text-xs text-stone-500 mt-0.5">
                                  Chef is ready and able to accept, claim, and prepare incoming kitchen orders immediately.
                                </p>
                              </div>
                            </div>

                            {/* Option 2: Unavailable */}
                            <div
                              onClick={() =>
                                setEditingChef({
                                  ...editingChef!,
                                  isAvailable: false,
                                  availabilityStatus: 'unavailable',
                                })
                              }
                              className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-3 ${
                                editingChef?.isAvailable === false
                                  ? 'border-rose-500 bg-rose-50/60 text-rose-950 shadow-xs'
                                  : 'border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300'
                              }`}
                            >
                              <div className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                                editingChef?.isAvailable === false ? 'border-rose-600 bg-rose-600 text-white' : 'border-stone-300'
                              }`}>
                                {editingChef?.isAvailable === false && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </div>
                              <div>
                                <span className="font-bold text-sm block text-rose-900">
                                  Unavailable (Off Duty / Break)
                                </span>
                                <p className="text-xs text-stone-500 mt-0.5">
                                  Chef is off duty or on break. Chef cannot claim new customer orders until set to Available.
                                </p>
                              </div>
                            </div>
                          </div>

                          {/* Account Login Active / Inactive */}
                          <div className="flex items-center gap-2 pt-2">
                            <input
                              id="chefAccountActive"
                              type="checkbox"
                              checked={editingChef?.isActive !== false}
                              onChange={(e) =>
                                setEditingChef({
                                  ...editingChef!,
                                  isActive: e.target.checked,
                                  accountStatus: e.target.checked ? 'active' : 'inactive',
                                })
                              }
                              className="w-4 h-4 text-amber-600 rounded border-stone-300 focus:ring-amber-500 cursor-pointer"
                            />
                            <label htmlFor="chefAccountActive" className="text-xs font-semibold text-stone-700 cursor-pointer select-none">
                              Account Active (Permit login access to Kitchen Display System)
                            </label>
                          </div>
                        </div>

                        {/* Submit Button Bar */}
                        <div className="pt-6 border-t border-stone-200 flex items-center justify-end gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setChefSubView('list');
                              setEditingChef(null);
                            }}
                            className="px-5 py-2.5 rounded-xl border border-stone-200 text-stone-700 text-xs sm:text-sm font-semibold hover:bg-stone-50 transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>

                          <button
                            type="submit"
                            disabled={chefFormSubmitting}
                            className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-98 text-stone-950 text-xs sm:text-sm font-bold flex items-center gap-2 shadow-md transition-all cursor-pointer disabled:opacity-50"
                          >
                            {chefFormSubmitting ? (
                              <>
                                <Loader2 className="w-4 h-4 animate-spin text-stone-950" />
                                <span>Saving Chef Details...</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-stone-950" />
                                <span>{chefSubView === 'create' ? 'Create Chef Account' : 'Save Changes'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                ) : (
                  /* CHEFS LIST PAGE */
                  <div className="space-y-6 animate-in fade-in duration-200">
                    {/* Header Banner */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-stone-900 to-stone-950 p-5 rounded-3xl text-white shadow-md border border-stone-800">
                      <div className="flex items-center space-x-3.5">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-500 text-stone-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/20">
                          <Users className="w-6 h-6 text-stone-950" />
                        </div>
                        <div>
                          <h3 className="font-display font-bold text-lg text-white">
                            Chef Accounts & Station Management
                          </h3>
                          <p className="text-xs text-stone-400">
                            Manage authorized kitchen staff, credentials, station assignments, and live availability for order readiness.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={openCreateChefPage}
                          className="py-2.5 px-4 bg-amber-500 hover:bg-amber-400 active:scale-95 text-stone-950 font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add New Chef</span>
                        </button>
                      </div>
                    </div>

                    {/* Chef Accounts Cards / Table */}
                    <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs p-5 space-y-4">
                      {/* Summary Metric Counters */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-150 text-center">
                          <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wider block">Total Chefs</span>
                          <span className="text-2xl font-black text-stone-900">{chefs.length}</span>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-150 text-center">
                          <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider block">Available Now</span>
                          <span className="text-2xl font-black text-emerald-800">
                            {chefs.filter((c) => c.isAvailable !== false).length}
                          </span>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-150 text-center">
                          <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider block">Active Accounts</span>
                          <span className="text-2xl font-black text-blue-800">
                            {chefs.filter((c) => c.isActive).length}
                          </span>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-150 text-center">
                          <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">In Kitchen</span>
                          <span className="text-2xl font-black text-amber-900">
                            {chefs.reduce((acc, c) => acc + (c.activeOrderCount || 0), 0)}
                          </span>
                        </div>
                      </div>

                      {/* Mobile Chef Cards View (md:hidden) */}
                      <div className="md:hidden space-y-3">
                        {chefs.length === 0 ? (
                          <div className="py-8 text-center text-stone-400 text-xs">
                            No chefs registered. Click "Add New Chef" to create the first account.
                          </div>
                        ) : (
                          chefs.map((chef) => (
                            <div key={chef.id} className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
                              <div className="flex items-start justify-between">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-800 flex items-center justify-center font-bold shrink-0">
                                    <ChefHat className="w-4 h-4" />
                                  </div>
                                  <div>
                                    <span className="font-bold text-stone-900 text-sm block">{chef.name}</span>
                                    {chef.specialization && (
                                      <span className="text-[10px] text-amber-800 block">{chef.specialization}</span>
                                    )}
                                    <span className="capitalize font-semibold text-stone-600 text-[10px] bg-white px-1.5 py-0.2 rounded border border-stone-200 inline-block mt-0.5">
                                      {chef.role.replace('_', ' ')}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex flex-col items-end gap-1.5">
                                  {/* Availability Toggle */}
                                  <button
                                    type="button"
                                    onClick={() => handleToggleChefAvailability(chef)}
                                    className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                                      chef.isAvailable !== false
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                        : 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                                    }`}
                                    title={chef.isAvailable !== false ? 'Click to make Unavailable' : 'Click to make Available'}
                                  >
                                    <span className={`w-2 h-2 rounded-full ${chef.isAvailable !== false ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                                    <span>{chef.isAvailable !== false ? 'Available' : 'Unavailable'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleToggleChefStatus(chef)}
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                                      chef.isActive
                                        ? 'bg-stone-100 text-stone-600 border-stone-200 hover:bg-stone-200'
                                        : 'bg-stone-200 text-stone-500 border-stone-300 hover:bg-stone-300'
                                    }`}
                                    title="Toggle login access"
                                  >
                                    {chef.isActive ? 'Active' : 'Inactive'}
                                  </button>
                                </div>
                              </div>

                              <div className="text-[11px] text-stone-600 bg-white p-3 rounded-xl border border-stone-150 space-y-1.5">
                                <div className="flex justify-between">
                                  <span className="text-stone-400">Username:</span>
                                  <span className="font-mono font-bold text-stone-800">{chef.username}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-stone-400">Email:</span>
                                  <span className="text-stone-700 truncate max-w-[200px]">{chef.email}</span>
                                </div>
                                {chef.phone && (
                                  <div className="flex justify-between">
                                    <span className="text-stone-400">Phone:</span>
                                    <span className="font-mono text-stone-700">{chef.phone}</span>
                                  </div>
                                )}
                                <div className="flex justify-between pt-1 border-t border-stone-100 items-center">
                                  <span className="text-stone-400">Active Orders:</span>
                                  <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                                    (chef.activeOrderCount || 0) > 0 ? 'bg-amber-100 text-amber-900' : 'bg-stone-100 text-stone-600'
                                  }`}>
                                    {chef.activeOrderCount || 0} currently assigned
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center justify-end gap-1.5 pt-1 border-t border-stone-200/60 flex-wrap">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setResetPasswordChef(chef);
                                    setNewPasswordInput('');
                                  }}
                                  className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                  title="Reset chef station password"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                  <span>Reset Password</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditChefPage(chef)}
                                  className="px-2.5 py-1.5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteChef(chef.id, chef.name)}
                                  className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Delete</span>
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>

                      {/* Desktop Table View (hidden md:block) */}
                      <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase font-semibold">
                            <tr>
                              <th className="py-2.5 px-3">Chef & Station</th>
                              <th className="py-2.5 px-3">Role</th>
                              <th className="py-2.5 px-3">Username & Email</th>
                              <th className="py-2.5 px-3">Phone</th>
                              <th className="py-2.5 px-3">Active Orders</th>
                              <th className="py-2.5 px-3">Availability</th>
                              <th className="py-2.5 px-3">Login Status</th>
                              <th className="py-2.5 px-3 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100">
                            {chefs.length === 0 ? (
                              <tr>
                                <td colSpan={8} className="py-6 text-center text-stone-400">
                                  No chef accounts found.
                                </td>
                              </tr>
                            ) : (
                              chefs.map((chef) => (
                                <tr key={chef.id} className="hover:bg-stone-50/70">
                                  <td className="py-3 px-3">
                                    <div className="flex items-center space-x-2.5">
                                      <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-700 flex items-center justify-center font-bold shrink-0">
                                        <ChefHat className="w-4 h-4" />
                                      </div>
                                      <div>
                                        <span className="font-bold text-stone-900 block">{chef.name}</span>
                                        {chef.specialization && (
                                          <span className="text-[10px] text-stone-400 block">{chef.specialization}</span>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3 px-3">
                                    <span className="capitalize font-semibold text-stone-700 bg-stone-100 px-2 py-0.5 rounded-md text-[11px]">
                                      {chef.role.replace('_', ' ')}
                                    </span>
                                  </td>
                                  <td className="py-3 px-3">
                                    <span className="font-mono font-bold text-stone-800 block">{chef.username}</span>
                                    <span className="text-stone-500 text-[11px]">{chef.email}</span>
                                  </td>
                                  <td className="py-3 px-3 text-stone-600 font-mono">
                                    {chef.phone || '—'}
                                  </td>
                                  <td className="py-3 px-3">
                                    <span className={`px-2 py-0.5 rounded-full font-bold text-[11px] ${
                                      (chef.activeOrderCount || 0) > 0 ? 'bg-amber-100 text-amber-900 font-black' : 'bg-stone-100 text-stone-500'
                                    }`}>
                                      {chef.activeOrderCount || 0} active
                                    </span>
                                  </td>
                                  <td className="py-3 px-3">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleChefAvailability(chef)}
                                      className={`px-3 py-1 rounded-full text-[10px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs ${
                                        chef.isAvailable !== false
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                                          : 'bg-rose-50 text-rose-800 border-rose-300 hover:bg-rose-100'
                                      }`}
                                      title={chef.isAvailable !== false ? 'Click to make Unavailable' : 'Click to make Available'}
                                    >
                                      <span className={`w-1.5 h-1.5 rounded-full ${chef.isAvailable !== false ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'}`} />
                                      <span>{chef.isAvailable !== false ? 'Available' : 'Unavailable'}</span>
                                    </button>
                                  </td>
                                  <td className="py-3 px-3">
                                    <button
                                      type="button"
                                      onClick={() => handleToggleChefStatus(chef)}
                                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                                        chef.isActive
                                          ? 'bg-stone-100 text-stone-700 border-stone-200 hover:bg-stone-200'
                                          : 'bg-stone-200 text-stone-500 border-stone-300 hover:bg-stone-300'
                                      }`}
                                      title="Toggle login access"
                                    >
                                      {chef.isActive ? 'Active' : 'Inactive'}
                                    </button>
                                  </td>
                                  <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setResetPasswordChef(chef);
                                        setNewPasswordInput('');
                                      }}
                                      className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 cursor-pointer inline-flex items-center gap-1 text-[11px] font-semibold"
                                      title="Reset password"
                                    >
                                      <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                                      <span>Reset PIN</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openEditChefPage(chef)}
                                      className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                                      title="Edit chef"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteChef(chef.id, chef.name)}
                                      className="p-1.5 rounded-lg bg-stone-100 hover:bg-rose-100 text-stone-500 hover:text-rose-600 cursor-pointer"
                                      title="Delete chef"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* WAITERS & FLOOR SERVICE TAB */}
            {activeTab === 'waiters' && (
              <div className="space-y-6 animate-in fade-in duration-200">
                {waiterSubView === 'create' || waiterSubView === 'edit' ? (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-stone-200 shadow-2xs">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setWaiterSubView('list');
                            setEditingWaiter(null);
                          }}
                          className="p-2.5 rounded-2xl bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors cursor-pointer flex items-center justify-center shrink-0"
                          title="Back to Waiters list"
                        >
                          <ArrowLeft className="w-5 h-5 text-stone-800" />
                        </button>
                        <div>
                          <h3 className="font-display font-black text-xl text-stone-900">
                            {waiterSubView === 'create' ? 'Register New Waiter' : `Edit Waiter: ${editingWaiter?.name || ''}`}
                          </h3>
                          <p className="text-xs text-stone-500 mt-0.5">
                            Configure floor staff credentials, phone contact, and shift status.
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs p-6 sm:p-8 max-w-2xl">
                      <form onSubmit={handleSaveWaiter} className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1">
                            Waiter Full Name *
                          </label>
                          <input
                            type="text"
                            value={waiterFormName}
                            onChange={(e) => setWaiterFormName(e.target.value)}
                            placeholder="e.g. Kasun Perera"
                            required
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm font-semibold focus:outline-hidden focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1">
                            Username / Login ID *
                          </label>
                          <input
                            type="text"
                            value={waiterFormUsername}
                            onChange={(e) => setWaiterFormUsername(e.target.value)}
                            placeholder="e.g. waiter1"
                            disabled={Boolean(editingWaiter)}
                            required
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm font-semibold focus:outline-hidden focus:border-amber-500 disabled:bg-stone-100"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1">
                            PIN / Password {editingWaiter ? '(Leave blank to keep unchanged)' : '*'}
                          </label>
                          <input
                            type="password"
                            value={waiterFormPassword}
                            onChange={(e) => setWaiterFormPassword(e.target.value)}
                            placeholder={editingWaiter ? 'Leave blank to keep current' : 'Default: waiter123'}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm font-semibold focus:outline-hidden focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1">
                            Phone Number
                          </label>
                          <input
                            type="text"
                            value={waiterFormPhone}
                            onChange={(e) => setWaiterFormPhone(e.target.value)}
                            placeholder="e.g. 0771122334"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm font-semibold focus:outline-hidden focus:border-amber-500"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold uppercase tracking-wider text-stone-600 mb-1">
                            Status
                          </label>
                          <select
                            value={waiterFormStatus}
                            onChange={(e) => setWaiterFormStatus(e.target.value as any)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm font-semibold focus:outline-hidden focus:border-amber-500 bg-white"
                          >
                            <option value="available">Available (On Floor)</option>
                            <option value="busy">Busy (Serving Tables)</option>
                            <option value="offline">Offline</option>
                          </select>
                        </div>

                        <div className="flex items-center gap-3 pt-3">
                          <button
                            type="submit"
                            className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 font-bold text-xs text-stone-950 shadow-xs cursor-pointer transition-colors"
                          >
                            {editingWaiter ? 'Save Changes' : 'Create Waiter Account'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setWaiterSubView('list');
                              setEditingWaiter(null);
                            }}
                            className="px-5 py-2.5 rounded-xl border border-stone-300 font-semibold text-xs text-stone-600 hover:bg-stone-50 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-3xl border border-stone-200 shadow-2xs">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-700 flex items-center justify-center font-bold shrink-0">
                          <UserCheck className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-display font-black text-xl text-stone-900">
                              Waiters & Floor Service
                            </h3>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              Floor Staff
                            </span>
                          </div>
                          <p className="text-xs text-stone-500 mt-0.5">
                            Manage dining floor staff, table assignments, and track order serving tasks.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={handleOpenCreateWaiter}
                          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs flex items-center gap-2 shadow-xs cursor-pointer transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Add New Waiter</span>
                        </button>
                      </div>
                    </div>

                    {/* Stats */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Total Waiters</p>
                        <p className="text-2xl font-display font-black text-stone-900 mt-1">{waiters.length}</p>
                      </div>
                      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Available on Floor</p>
                        <p className="text-2xl font-display font-black text-emerald-600 mt-1">
                          {waiters.filter((w) => w.status === 'available').length}
                        </p>
                      </div>
                      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Active Tasks</p>
                        <p className="text-2xl font-display font-black text-amber-600 mt-1">
                          {waiters.reduce((s, w) => s + (w.activeTasksCount || 0), 0)}
                        </p>
                      </div>
                      <div className="bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Total Served</p>
                        <p className="text-2xl font-display font-black text-purple-600 mt-1">
                          {waiters.reduce((s, w) => s + (w.servedOrdersCount || 0), 0)}
                        </p>
                      </div>
                    </div>

                    {/* Table View */}
                    <div className="bg-white rounded-3xl border border-stone-200 shadow-2xs overflow-hidden">
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="bg-stone-50 border-b border-stone-200 text-stone-500 uppercase font-semibold">
                            <tr>
                              <th className="py-3 px-4">Waiter Name</th>
                              <th className="py-3 px-4">Username</th>
                              <th className="py-3 px-4">Phone</th>
                              <th className="py-3 px-4">Shift Status</th>
                              <th className="py-3 px-4">Active Tasks</th>
                              <th className="py-3 px-4">Orders Served</th>
                              <th className="py-3 px-4 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-stone-100">
                            {waiters.length === 0 ? (
                              <tr>
                                <td colSpan={7} className="py-8 text-center text-stone-400">
                                  No waiter accounts found. Click "Add New Waiter" to create one.
                                </td>
                              </tr>
                            ) : (
                              waiters.map((w) => (
                                <tr key={w.id} className="hover:bg-stone-50 transition-colors">
                                  <td className="py-3 px-4 font-bold text-stone-900">{w.name}</td>
                                  <td className="py-3 px-4 font-mono text-stone-600">@{w.username}</td>
                                  <td className="py-3 px-4 font-mono text-stone-600">{w.phone || '—'}</td>
                                  <td className="py-3 px-4">
                                    <span
                                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                        w.status === 'available'
                                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                          : w.status === 'busy'
                                          ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                          : 'bg-stone-100 text-stone-600 border border-stone-300'
                                      }`}
                                    >
                                      {w.status || 'offline'}
                                    </span>
                                  </td>
                                  <td className="py-3 px-4 font-bold text-stone-800">
                                    {w.activeTasksCount || 0} active
                                  </td>
                                  <td className="py-3 px-4 font-bold text-purple-700">
                                    {w.servedOrdersCount || 0} served
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    <div className="flex items-center justify-end gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleOpenEditWaiter(w)}
                                        className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 cursor-pointer"
                                        title="Edit Waiter"
                                      >
                                        <Edit2 className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteWaiter(w.id, w.name)}
                                        className="p-1.5 rounded-lg bg-stone-100 hover:bg-rose-100 text-stone-500 hover:text-rose-600 cursor-pointer"
                                        title="Delete Waiter"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3. FOOD MENU MANAGEMENT TAB */}
            {activeTab === 'food' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-stone-200 shadow-2xs">
                  <div className="relative flex-1 max-w-md">
                    <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchFilter}
                      onChange={(e) => setSearchFilter(e.target.value)}
                      placeholder="Search food items..."
                      className="w-full pl-9 pr-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:outline-none focus:ring-1 focus:ring-amber-500"
                    />
                  </div>

                  <button
                    onClick={() => {
                      setEditingFood({
                        name: '',
                        price: 950,
                        categoryId: categories[0]?.id || 'cat-lunch',
                        description: '',
                        image: '',
                        isAvailable: true,
                      });
                      setIsFoodModalOpen(true);
                    }}
                    className="py-2.5 px-4 rounded-xl bg-amber-500 text-stone-950 font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 hover:bg-amber-400 transition-colors shadow-xs cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add New Dish</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredFood.map((food) => (
                    <div
                      key={food.id}
                      className="p-4 bg-white rounded-2xl border border-stone-200 shadow-2xs flex flex-col justify-between hover:border-amber-200 transition-colors"
                    >
                      <div className="flex gap-3">
                        <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 border border-stone-100">
                          <FoodVisual
                            imageKeyOrUrl={food.image}
                            name={food.name}
                            className="w-full h-full"
                            size="sm"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <span className="text-[10px] font-bold text-amber-600 uppercase tracking-wider block">
                            {food.categoryName}
                          </span>
                          <h4 className="font-bold text-sm text-stone-900 truncate">{food.name}</h4>
                          <p className="text-xs text-stone-500 line-clamp-2 mt-0.5 leading-relaxed">
                            {food.description}
                          </p>
                          <div className="mt-1 flex items-baseline gap-1">
                            <span className="text-xs text-stone-400">Rs.</span>
                            <span className="font-bold text-stone-900 tabular-nums">
                              {food.price.toLocaleString('en-US')}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
                        <button
                          type="button"
                          onClick={() => handleToggleFoodAvailability(food)}
                          className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                            food.isAvailable
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          {food.isAvailable ? 'Available' : 'Unavailable'}
                        </button>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => {
                              setActiveTab('customizations');
                            }}
                            className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800"
                            title="Configure Customizations"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingFood(food);
                              setIsFoodModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700"
                            title="Edit Dish"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteFood(food.id, food.name)}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-rose-100 text-stone-700 hover:text-rose-600"
                            title="Delete Dish"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3B. MENU CUSTOMIZATION MANAGER TAB */}
            {activeTab === 'customizations' && (
              <MenuCustomizationManager
                foodItems={foodItems}
                onFoodItemUpdated={(updated) => {
                  setFoodItems((prev) =>
                    prev.map((f) => (f.id === updated.id ? updated : f))
                  );
                }}
                showFeedback={showFeedback}
              />
            )}

            {/* 4. CATEGORIES TAB */}
            {activeTab === 'categories' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between bg-white p-4 rounded-2xl border border-stone-200">
                  <div>
                    <h3 className="font-bold text-sm text-stone-900">Food Menu Categories</h3>
                    <p className="text-xs text-stone-500">Organize Breakfast, Lunch, Dinner, Ice Cream</p>
                  </div>
                  <button
                    onClick={() => {
                      setEditingCategory({
                        name: '',
                        description: '',
                        displayOrder: categories.length + 1,
                        isActive: true,
                      });
                      setIsCategoryModalOpen(true);
                    }}
                    className="py-2 px-3.5 rounded-xl bg-amber-500 text-stone-950 font-bold text-xs sm:text-sm flex items-center gap-1 hover:bg-amber-400"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Category</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {categories.map((cat) => {
                    const itemCount = foodItems.filter((f) => f.categoryId === cat.id).length;
                    return (
                      <div
                        key={cat.id}
                        className="p-4 bg-white rounded-2xl border border-stone-200 shadow-2xs flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">
                              ORDER {cat.displayOrder}
                            </span>
                            <span className="text-xs font-semibold text-amber-600">{itemCount} items</span>
                          </div>
                          <h4 className="font-display font-bold text-base text-stone-900 mt-1">
                            {cat.name}
                          </h4>
                          <p className="text-xs text-stone-500 mt-1 line-clamp-2">
                            {cat.description || 'No description provided'}
                          </p>
                        </div>

                        <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setEditingCategory(cat);
                              setIsCategoryModalOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteCategory(cat.id, cat.name)}
                            className="p-1.5 rounded-lg bg-stone-100 hover:bg-rose-100 text-stone-700 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 5. TABLES & QR MANAGEMENT TAB */}
            {activeTab === 'tables' && (
              <div className="space-y-6">
                {/* Add new table form */}
                <form
                  onSubmit={handleCreateTable}
                  className="bg-white p-4 rounded-2xl border border-stone-200 flex flex-wrap items-end gap-3"
                >
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      New Table Number
                    </label>
                    <input
                      type="text"
                      required
                      value={newTableNum}
                      onChange={(e) => setNewTableNum(e.target.value)}
                      placeholder="e.g. 11 or 12"
                      className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 w-32"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Seating Capacity
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={newTableCapacity}
                      onChange={(e) => setNewTableCapacity(e.target.value)}
                      className="px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 w-28"
                    />
                  </div>
                  <button
                    type="submit"
                    className="py-2 px-4 rounded-xl bg-amber-500 text-stone-950 font-bold text-xs flex items-center gap-1.5 hover:bg-amber-400 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Table & Generate QR</span>
                  </button>
                </form>

                {/* Static QR + Dynamic Session Link Note */}
                <div className="px-4 py-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  Printed table QR codes stay permanently fixed on each table. Every customer scan automatically issues a fresh single-use ordering link that expires after the order is placed.
                </div>

                {/* Table Cards Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {tables.map((table) => {
                    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://foody.lk';
                    const targetUrl = `${origin}/?table=${table.tableNumber}&token=${table.token}`;

                    return (
                      <div
                        key={table.id}
                        className="p-5 bg-white rounded-3xl border border-stone-200 shadow-2xs flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-display font-black text-xl text-stone-900">
                            Table {table.tableNumber}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[11px] font-bold">
                            {table.capacity} Seats
                          </span>
                        </div>

                        <div className="p-3 bg-stone-50 rounded-2xl border border-stone-100 flex flex-col items-center my-2">
                          <QRCodeThumbnail value={targetUrl} />
                          <span className="mt-2 text-[10px] font-mono text-stone-400 truncate max-w-xs block">
                            Token: {table.token}
                          </span>
                        </div>

                        <div className="mt-3 pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
                          <a
                            href={targetUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-amber-600 hover:text-amber-700 font-bold flex items-center gap-1"
                          >
                            <span>Test Scan</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>

                          <button
                            onClick={() => handleDeleteTable(table.id, table.tableName)}
                            className="text-stone-400 hover:text-rose-600 p-1"
                            title="Delete Table"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 6. RESTAURANT SETTINGS TAB */}
            {activeTab === 'settings' && (
              <form onSubmit={handleSaveSettings} className="max-w-2xl bg-white p-6 rounded-3xl border border-stone-200 shadow-2xs space-y-4">
                <div className="border-b border-stone-100 pb-3">
                  <h3 className="font-display font-bold text-lg text-stone-900">
                    Restaurant Settings
                  </h3>
                  <p className="text-xs text-stone-500">
                    Configure WhatsApp dispatch number, business info & currency
                  </p>
                </div>

                {settingsSuccess && (
                  <div className="p-3 rounded-xl bg-emerald-50 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                    <CheckCircle className="w-4 h-4" />
                    <span>Restaurant settings successfully updated!</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Restaurant Name
                    </label>
                    <input
                      type="text"
                      value={settingsForm.restaurantName || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, restaurantName: e.target.value })}
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Tagline
                    </label>
                    <input
                      type="text"
                      value={settingsForm.tagline || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      WhatsApp Local Format
                    </label>
                    <input
                      type="text"
                      value={settingsForm.whatsappNumber || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })}
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      WhatsApp International Format (Required for Link)
                    </label>
                    <input
                      type="text"
                      value={settingsForm.whatsappInternational || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, whatsappInternational: e.target.value })}
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Currency Symbol
                    </label>
                    <input
                      type="text"
                      value={settingsForm.currency || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, currency: e.target.value })}
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Currency Code
                    </label>
                    <input
                      type="text"
                      value={settingsForm.currencyCode || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, currencyCode: e.target.value })}
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Contact Address
                  </label>
                  <input
                    type="text"
                    value={settingsForm.contactAddress || ''}
                    onChange={(e) => setSettingsForm({ ...settingsForm, contactAddress: e.target.value })}
                    className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Contact Phone (Call)
                    </label>
                    <input
                      type="text"
                      value={settingsForm.contactPhone || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, contactPhone: e.target.value })}
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                      placeholder="+94 72 804 4969"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Opening Hours
                    </label>
                    <input
                      type="text"
                      value={settingsForm.openingHours || ''}
                      onChange={(e) => setSettingsForm({ ...settingsForm, openingHours: e.target.value })}
                      className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-stone-100 space-y-3">
                  <div>
                    <h4 className="font-bold text-xs text-stone-900">Social Media & Customer Review Links</h4>
                    <p className="text-[11px] text-stone-500">
                      Shown to customers after finishing their meal so reviews go straight to Facebook, Instagram & Google.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1">
                        Facebook Page / Review URL
                      </label>
                      <input
                        type="url"
                        value={settingsForm.facebookUrl || ''}
                        onChange={(e) => setSettingsForm({ ...settingsForm, facebookUrl: e.target.value })}
                        placeholder="https://www.facebook.com/yourpage/reviews"
                        className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1">
                        Instagram Profile URL
                      </label>
                      <input
                        type="url"
                        value={settingsForm.instagramUrl || ''}
                        onChange={(e) => setSettingsForm({ ...settingsForm, instagramUrl: e.target.value })}
                        placeholder="https://www.instagram.com/yourhandle"
                        className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-stone-700 mb-1">
                        Google Review Link
                      </label>
                      <input
                        type="url"
                        value={settingsForm.googleReviewUrl || ''}
                        onChange={(e) => setSettingsForm({ ...settingsForm, googleReviewUrl: e.target.value })}
                        placeholder="https://g.page/r/.../review"
                        className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="py-2.5 px-5 rounded-xl bg-amber-500 text-stone-950 font-bold text-xs sm:text-sm hover:bg-amber-400 cursor-pointer"
                  >
                    Save Restaurant Settings
                  </button>
                </div>
              </form>
            )}

          </div>

        </main>
      </div>

      {/* MODAL: Edit/Add Food Item */}
      {isFoodModalOpen && editingFood && (
        <div className="fixed inset-0 z-60 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveFood}
            className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-stone-200 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <h3 className="font-display font-bold text-base text-stone-900">
                {editingFood.id ? 'Edit Dish' : 'Add New Dish'}
              </h3>
              <button
                type="button"
                onClick={() => setIsFoodModalOpen(false)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Dish Name</label>
              <input
                type="text"
                required
                value={editingFood.name || ''}
                onChange={(e) => setEditingFood({ ...editingFood, name: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                placeholder="e.g. Chicken Kottu Roti"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Price (LKR)</label>
                <input
                  type="number"
                  required
                  min="0"
                  value={editingFood.price || 0}
                  onChange={(e) => setEditingFood({ ...editingFood, price: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">Category</label>
                <select
                  value={editingFood.categoryId || categories[0]?.id}
                  onChange={(e) => setEditingFood({ ...editingFood, categoryId: e.target.value })}
                  className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={editingFood.description || ''}
                onChange={(e) => setEditingFood({ ...editingFood, description: e.target.value })}
                className="w-full px-3 py-2 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900"
                placeholder="Fresh ingredients, spices, accompaniments..."
              />
            </div>

            {/* Product Image Upload & Preview Section */}
            <div className="space-y-2 pt-1 border-t border-stone-100">
              <label className="block text-xs font-bold text-stone-700">
                Product Image (Upload Photo or Select Preset)
              </label>

              {/* Hidden file input for camera/gallery */}
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                onChange={handleImageFileChange}
                className="hidden"
              />

              {/* Live Preview & Upload Action Area */}
              <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
                {editingFood.image ? (
                  <div className="flex items-center gap-3">
                    <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 border border-stone-200 bg-white shadow-2xs">
                      <FoodVisual
                        imageKeyOrUrl={editingFood.image}
                        name={editingFood.name || 'Dish Preview'}
                        categoryName={categories.find((c) => c.id === editingFood.categoryId)?.name}
                        className="w-full h-full"
                        size="sm"
                      />
                    </div>

                    <div className="flex-1 space-y-1.5 min-w-0">
                      <span className="text-[11px] font-semibold text-stone-600 block truncate">
                        {editingFood.image.startsWith('data:')
                          ? 'Custom Uploaded Photo'
                          : editingFood.image.startsWith('http') || editingFood.image.startsWith('/')
                          ? 'External Image URL'
                          : `Preset: ${editingFood.image}`}
                      </span>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="py-1 px-2.5 rounded-lg bg-amber-500 text-stone-950 text-xs font-bold flex items-center gap-1.5 hover:bg-amber-400 cursor-pointer shadow-2xs"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>Change Photo</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingFood({ ...editingFood, image: '' })}
                          className="py-1 px-2.5 rounded-lg bg-white border border-stone-200 text-stone-600 hover:text-rose-600 hover:border-rose-200 text-xs font-semibold cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-5 px-4 rounded-xl border-2 border-dashed border-amber-300 hover:border-amber-400 bg-amber-50/50 hover:bg-amber-50 flex flex-col items-center justify-center gap-1.5 text-center transition-colors cursor-pointer group"
                  >
                    <div className="w-10 h-10 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform">
                      <Upload className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-bold text-stone-900 mt-1">
                      Upload Dish Photo from Device
                    </span>
                    <span className="text-[11px] text-stone-500">
                      Select photo from gallery or take a new picture
                    </span>
                  </button>
                )}

                {/* Preset Fast Picker */}
                <div className="pt-2 border-t border-stone-200/70">
                  <span className="text-[11px] font-semibold text-stone-500 block mb-1.5">
                    Or select a Sri Lankan dish graphic preset:
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                    {[
                      { key: 'chicken_fried_rice', label: '🍚 Fried Rice' },
                      { key: 'chicken_kottu', label: '🥘 Chicken Kottu' },
                      { key: 'cheese_kottu', label: '🧀 Cheese Kottu' },
                      { key: 'egg_hoppers', label: '🍳 Egg Hoppers' },
                      { key: 'string_hoppers', label: '🍜 String Hoppers' },
                      { key: 'dum_biriyani', label: '🍗 Dum Biriyani' },
                      { key: 'seafood_rice', label: '🦐 Seafood Rice' },
                      { key: 'rice_and_curry', label: '🍛 Rice & Curry' },
                      { key: 'parotta_curry', label: '🫓 Parotta' },
                      { key: 'chicken_devilled', label: '🌶️ Devilled Chicken' },
                      { key: 'veg_kottu', label: '🥗 Veg Kottu' },
                      { key: 'ceylon_tea', label: '☕ Ceylon Tea' },
                      { key: 'vanilla_ice_cream', label: '🍨 Vanilla Ice Cream' },
                      { key: 'royal_falooda', label: '🍧 Royal Falooda' },
                      { key: 'chocolate_sundae', label: '🍫 Sundae' },
                      { key: 'watalappan', label: '🍮 Watalappan' },
                    ].map((preset) => (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => setEditingFood({ ...editingFood, image: preset.key })}
                        className={`px-2 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                          editingFood.image === preset.key
                            ? 'bg-amber-500 text-stone-950 font-bold shadow-2xs'
                            : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-100'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Direct Image URL input */}
                <div className="pt-2 border-t border-stone-200/70">
                  <span className="text-[10px] font-semibold text-stone-400 block mb-1">
                    Or paste image URL (Optional):
                  </span>
                  <input
                    type="text"
                    value={editingFood.image || ''}
                    onChange={(e) => setEditingFood({ ...editingFood, image: e.target.value })}
                    placeholder="https://... or preset key"
                    className="w-full px-2.5 py-1.5 bg-white border border-stone-200 rounded-lg text-xs text-stone-800 font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-semibold text-stone-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingFood.isAvailable !== false}
                  onChange={(e) => setEditingFood({ ...editingFood, isAvailable: e.target.checked })}
                  className="w-4 h-4 text-amber-600 rounded"
                />
                <span>Available for Ordering</span>
              </label>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsFoodModalOpen(false)}
                className="flex-1 py-2 px-3 rounded-xl border border-stone-200 text-xs font-semibold text-stone-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 px-3 rounded-xl bg-amber-500 text-stone-950 font-bold text-xs hover:bg-amber-400"
              >
                Save Dish
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: View Order Details */}
      {selectedOrder && (
        <div className="fixed inset-0 z-60 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white rounded-3xl p-6 shadow-2xl border border-stone-200 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <div>
                <h3 className="font-display font-bold text-lg text-stone-900">
                  Order Details · {selectedOrder.id}
                </h3>
                <span className="text-xs text-amber-600 font-semibold">{selectedOrder.tableNumber}</span>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="text-stone-400 hover:text-stone-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                <span className="text-stone-400 text-[10px] uppercase font-bold block">Customer</span>
                <span className="font-bold text-stone-900">{selectedOrder.customerName}</span>
                <span className="text-stone-500 block">{selectedOrder.customerPhone}</span>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
                <span className="text-stone-400 text-[10px] uppercase font-bold block">Status & Chef</span>
                <span className={`font-bold ${selectedOrder.status === 'Cancelled' ? 'text-rose-600' : 'text-amber-700'}`}>
                  {selectedOrder.status}
                </span>
                <span className="text-stone-500 text-[11px] block mt-0.5">
                  Chef: {selectedOrder.assignedChefName || 'Not yet assigned'}
                </span>
                <span className="text-stone-400 text-[10px] block">
                  {new Date(selectedOrder.createdAt).toLocaleTimeString()}
                </span>
              </div>
            </div>

            {selectedOrder.status === 'Cancelled' && selectedOrder.cancellationReason && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900">
                <span className="font-bold block text-[10px] uppercase text-rose-600 mb-0.5">
                  Decline / Cancellation Reason
                  {selectedOrder.declinedByWaiterName ? ` (${selectedOrder.declinedByWaiterName})` : ''}
                </span>
                <p className="font-semibold">"{selectedOrder.cancellationReason}"</p>
              </div>
            )}

            {selectedOrder.feedback && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-stone-900 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[10px] uppercase text-amber-800">
                    Customer Feedback
                  </span>
                  <span className="font-bold text-amber-700">
                    {selectedOrder.feedback.rating} / 5 Stars
                  </span>
                </div>
                {selectedOrder.feedback.tags && selectedOrder.feedback.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {selectedOrder.feedback.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md bg-white border border-amber-200 text-[10px] font-semibold text-amber-900"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {selectedOrder.feedback.comment && (
                  <p className="text-stone-700 italic">"{selectedOrder.feedback.comment}"</p>
                )}
              </div>
            )}

            {/* Dishes */}
            <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 text-xs space-y-2">
              <span className="text-stone-400 text-[10px] uppercase font-bold block">
                Ordered Dishes & Customizations
              </span>
              <div className="space-y-2 divide-y divide-stone-200/60">
                {selectedOrder.items.map((it, idx) => (
                  <div key={idx} className={idx > 0 ? 'pt-2' : ''}>
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-bold text-stone-900">{it.name}</span>
                      <span className="font-mono font-bold text-amber-700">
                        ×{it.quantity} (Rs. {it.price.toLocaleString()})
                      </span>
                    </div>

                    {it.selectedCustomizations && it.selectedCustomizations.length > 0 && (
                      <div className="mt-1 pl-2 space-y-0.5 text-[11px] text-stone-600 bg-white p-2 rounded-xl border border-stone-200">
                        {it.selectedCustomizations.map((g, gi) => (
                          <div key={gi} className="flex flex-wrap items-center gap-1">
                            <span className="text-stone-400 font-semibold">{g.groupName}:</span>
                            {g.selectedOptions.map((o, oi) => (
                              <span key={oi} className="inline-flex items-center gap-1 font-medium text-stone-800">
                                {o.name}
                                {o.priceDelta > 0 && (
                                  <span className="text-emerald-700 font-mono text-[10px]">(+Rs.{o.priceDelta})</span>
                                )}
                                {oi < g.selectedOptions.length - 1 && <span className="text-stone-300">,</span>}
                              </span>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}

                    {it.specialInstructions && (
                      <div className="mt-1 pl-2 text-[11px] text-amber-900 bg-amber-50/80 p-1.5 rounded-lg border border-amber-200/80 italic">
                        <span className="font-bold text-amber-800 not-italic">Chef Note: </span>
                        "{it.specialInstructions}"
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {selectedOrder.orderNotes && (
                <p className="text-[11px] text-amber-800 italic pt-2 mt-1 border-t border-stone-200">
                  Customer Request: "{selectedOrder.orderNotes}"
                </p>
              )}
            </div>

            {/* Kitchen Notes */}
            {selectedOrder.kitchenNotes && selectedOrder.kitchenNotes.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1.5">
                <span className="text-amber-800 text-[10px] uppercase font-bold flex items-center gap-1">
                  <MessageSquare className="w-3 h-3" /> Kitchen Notes ({selectedOrder.kitchenNotes.length})
                </span>
                <div className="space-y-1">
                  {selectedOrder.kitchenNotes.map((kn) => (
                    <div key={kn.id} className="text-stone-800 text-[11px] bg-white p-2 rounded-lg border border-amber-200">
                      <div className="flex justify-between text-[10px] text-stone-500 mb-0.5">
                        <span className="font-bold text-amber-800">{kn.chefName}</span>
                        <span>{new Date(kn.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                      </div>
                      <p>{kn.note}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Order Status Milestones History */}
            {selectedOrder.statusHistory && selectedOrder.statusHistory.length > 0 && (
              <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs space-y-1.5">
                <span className="text-stone-500 text-[10px] uppercase font-bold block">Status Timeline</span>
                <div className="space-y-1">
                  {selectedOrder.statusHistory.map((sh, idx) => (
                    <div key={idx} className="flex items-center justify-between text-[11px] text-stone-600">
                      <span>
                        <strong className="text-stone-800 font-bold">{sh.newStatus}</strong> by {sh.changedByName} ({sh.userRole})
                      </span>
                      <span className="font-mono text-stone-400 text-[10px]">
                        {new Date(sh.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <span className="text-xs font-bold text-stone-700 block mb-1">WhatsApp Message Preview:</span>
              <pre className="p-3 bg-stone-900 text-amber-200 font-mono text-[11px] rounded-xl whitespace-pre-wrap select-all max-h-32 overflow-y-auto">
                {selectedOrder.whatsappMessage}
              </pre>
            </div>

            <div className="flex items-center justify-between pt-2 gap-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(selectedOrder.whatsappMessage);
                    showFeedback('WhatsApp message copied to clipboard');
                  }}
                  className="py-2 px-3 rounded-xl bg-stone-100 text-stone-800 text-xs font-bold hover:bg-stone-200 cursor-pointer"
                >
                  Copy Message
                </button>
                <button
                  onClick={() => handleConfirmKitchenOrder(selectedOrder.id)}
                  className="py-2 px-3 rounded-xl bg-purple-100 text-purple-900 text-xs font-bold hover:bg-purple-200 cursor-pointer flex items-center gap-1"
                >
                  <ChefHat className="w-3.5 h-3.5 text-purple-700" />
                  <span>Send to Kitchen KDS</span>
                </button>
              </div>

              <button
                onClick={() => setSelectedOrder(null)}
                className="py-2 px-4 rounded-xl bg-amber-500 text-stone-950 text-xs font-bold hover:bg-amber-400 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit Chef Account */}
      {isChefModalOpen && editingChef && (
        <div className="fixed inset-0 z-60 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-700 flex items-center justify-center font-bold">
                  <ChefHat className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-stone-900">
                    {editingChef.id ? 'Edit Chef Account' : 'Add New Kitchen Chef'}
                  </h3>
                  <p className="text-xs text-stone-400">Kitchen Display System Access</p>
                </div>
              </div>
              <button
                onClick={() => setIsChefModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveChef} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editingChef.name || ''}
                  onChange={(e) => setEditingChef({ ...editingChef, name: e.target.value })}
                  placeholder="e.g. Chef Kumar"
                  className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:bg-white focus:outline-hidden focus:border-amber-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    value={editingChef.username || ''}
                    onChange={(e) => setEditingChef({ ...editingChef, username: e.target.value })}
                    placeholder="e.g. chef1"
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:bg-white focus:outline-hidden focus:border-amber-500 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                    Role
                  </label>
                  <select
                    value={editingChef.role || 'line_chef'}
                    onChange={(e) => setEditingChef({ ...editingChef, role: e.target.value as any })}
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:bg-white focus:outline-hidden focus:border-amber-500 font-semibold"
                  >
                    <option value="head_chef">Head Chef</option>
                    <option value="line_chef">Line Chef</option>
                    <option value="pastry_chef">Pastry Chef</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={editingChef.email || ''}
                  onChange={(e) => setEditingChef({ ...editingChef, email: e.target.value })}
                  placeholder="e.g. kumar@foody.lk"
                  className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:bg-white focus:outline-hidden focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                  Phone (Optional)
                </label>
                <input
                  type="tel"
                  value={editingChef.phone || ''}
                  onChange={(e) => setEditingChef({ ...editingChef, phone: e.target.value })}
                  placeholder="0771234567"
                  className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:bg-white focus:outline-hidden focus:border-amber-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                  Station Password
                </label>
                <input
                  type="password"
                  value={editingChef.password || ''}
                  onChange={(e) => setEditingChef({ ...editingChef, password: e.target.value })}
                  placeholder={editingChef.id ? 'Leave blank to keep current' : 'Default: 0728044969'}
                  className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:bg-white focus:outline-hidden focus:border-amber-500"
                />
                <span className="text-[10px] text-stone-400 mt-0.5 block">
                  Default station PIN is 0728044969.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsChefModalOpen(false)}
                  className="py-2 px-3.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={chefFormSubmitting}
                  className="py-2 px-5 bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {chefFormSubmitting ? 'Saving...' : 'Save Chef Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Delete Test Orders Confirmation */}
      {isDeleteTestOrdersModalOpen && (
        <div className="fixed inset-0 z-60 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-stone-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center font-bold">
                  <ShieldAlert className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-stone-900">
                    Clean Up 3 Test Orders
                  </h3>
                  <p className="text-xs text-stone-400">Confirmation Required</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDeleteTestOrdersModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-stone-50 p-3 rounded-2xl border border-stone-200 space-y-2">
              <span className="text-xs font-bold text-stone-700 block">Orders to be permanently deleted:</span>
              <div className="space-y-1.5">
                {testOrders.map((o) => (
                  <div key={o.id} className="flex justify-between items-center text-xs p-2 bg-white rounded-xl border border-stone-150">
                    <div>
                      <span className="font-mono font-bold text-stone-900 mr-2">#{o.id}</span>
                      <span className="text-stone-600">{o.tableNumber}</span>
                    </div>
                    <span className="font-bold text-amber-700">Rs. {o.totalAmount}</span>
                  </div>
                ))}
              </div>
            </div>

            <p className="text-xs text-rose-700 leading-relaxed font-medium">
              Are you sure? This will delete only these 3 demo seed orders from the database. Real customer orders will not be touched.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setIsDeleteTestOrdersModalOpen(false)}
                className="py-2 px-3.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingTestOrders}
                onClick={handleDeleteTestOrders}
                className="py-2 px-4 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
              >
                {deletingTestOrders ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                <span>{deletingTestOrders ? 'Deleting...' : 'Confirm Delete 3 Orders'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Reset Chef Password */}
      {resetPasswordChef && (
        <div className="fixed inset-0 z-60 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 shadow-2xl border border-stone-200 space-y-4 animate-in fade-in zoom-in-95">
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <div className="flex items-center space-x-2.5">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-700 flex items-center justify-center font-bold">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-stone-900">
                    Reset Station Password
                  </h3>
                  <p className="text-xs text-stone-400">Chef: {resetPasswordChef.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setResetPasswordChef(null)}
                className="text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleResetChefPassword} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                  New Station PIN / Password
                </label>
                <input
                  type="text"
                  required
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  placeholder="e.g. 0728044969"
                  className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs text-stone-900 focus:bg-white focus:outline-hidden focus:border-amber-500 font-mono"
                />
                <span className="text-[10px] text-stone-400 mt-1 block">
                  This will revoke any currently active login sessions for this chef.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setResetPasswordChef(null)}
                  className="py-2 px-3.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newPasswordInput.trim()}
                  className="py-2 px-4 bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold rounded-xl shadow-xs cursor-pointer disabled:opacity-50"
                >
                  Update Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Preview Official Final Bill */}
      {previewingBillOrder && (
        <div className="fixed inset-0 z-60 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95">
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-stone-200 bg-stone-50/70 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center font-bold">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display font-black text-base sm:text-lg text-stone-900">
                    Official Final Bill #{previewingBillOrder.id}
                  </h3>
                  <p className="text-xs text-stone-500">
                    Table {previewingBillOrder.tableNumber} · Customer: {previewingBillOrder.customerName} ({previewingBillOrder.customerPhone})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewingBillOrder(null)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Bill Monospace Paper Viewer */}
            <div className="p-4 sm:p-5 overflow-y-auto flex-1 bg-stone-100">
              <div className="bg-white rounded-2xl p-5 shadow-xs border border-stone-200/90 font-mono text-xs sm:text-sm text-stone-900 whitespace-pre leading-relaxed select-text overflow-x-auto">
                {previewingBillOrder.finalBillText || generateFinalBillText(previewingBillOrder, settings || undefined)}
              </div>
            </div>

            {/* Modal Actions */}
            <div className="p-4 sm:p-5 border-t border-stone-200 bg-stone-50/90 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => handlePrintFinalBill(previewingBillOrder)}
                  className="flex-1 sm:flex-initial py-2.5 px-3.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadFinalBill(previewingBillOrder)}
                  className="flex-1 sm:flex-initial py-2.5 px-3.5 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Download</span>
                </button>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={() => setPreviewingBillOrder(null)}
                  className="py-2.5 px-4 text-xs font-semibold text-stone-500 hover:text-stone-800"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => handleSendWhatsAppBill(previewingBillOrder)}
                  disabled={sendingBillId === previewingBillOrder.id}
                  className="flex-1 sm:flex-initial py-2.5 px-5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Send via WhatsApp</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Serve Completed & Send WhatsApp Bill Dialog */}
      {serveCompletedOrder && (
        <div className="fixed inset-0 z-60 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in zoom-in-95">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden">
            {/* Header banner */}
            <div className="p-5 bg-gradient-to-tr from-emerald-600 to-teal-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/20 flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h3 className="font-display font-black text-lg text-white">Order Served Successfully!</h3>
                  <p className="text-xs text-emerald-100">Order #{serveCompletedOrder.id} · Table {serveCompletedOrder.tableNumber}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setServeCompletedOrder(null)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content Body */}
            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-2xl bg-stone-50 border border-stone-200 space-y-2 text-xs">
                <div className="flex justify-between items-center text-stone-600">
                  <span>Customer:</span>
                  <span className="font-bold text-stone-900">{serveCompletedOrder.customerName}</span>
                </div>
                <div className="flex justify-between items-center text-stone-600">
                  <span>Mobile Phone:</span>
                  <span className="font-mono font-bold text-stone-900">{serveCompletedOrder.customerPhone}</span>
                </div>
                <div className="flex justify-between items-center text-stone-600">
                  <span>Table Number:</span>
                  <span className="font-bold text-amber-700">{serveCompletedOrder.tableNumber}</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-stone-200 text-stone-900 font-bold text-sm">
                  <span>Total Payable:</span>
                  <span className="font-mono text-amber-600 text-base">Rs. {serveCompletedOrder.totalAmount.toLocaleString('en-US')}</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2.5">
                <MessageSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  Official final bill has been generated with all customization charges included. Click below to deliver directly to the customer's WhatsApp.
                </span>
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => handleSendWhatsAppBill(serveCompletedOrder)}
                  disabled={sendingBillId === serveCompletedOrder.id}
                  className="w-full py-3.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm rounded-xl shadow-md flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Send Final Bill via WhatsApp (One Click)</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewingBillOrder(serveCompletedOrder);
                      setServeCompletedOrder(null);
                    }}
                    className="py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview Bill</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrintFinalBill(serveCompletedOrder)}
                    className="py-2.5 px-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>Print Bill</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setServeCompletedOrder(null)}
                  className="w-full py-2 text-center text-xs font-semibold text-stone-400 hover:text-stone-600"
                >
                  Dismiss / Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PAYMENT MODAL (Record Cash, Card, Online, Bank Transfer) */}
      <PaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        order={paymentModalOrder}
        onPaymentSuccess={(updatedOrder, receipt) => {
          setOrders((prev) => prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)));
          if (receipt) {
            setReceiptsList((prev) => [receipt, ...prev]);
          }
          fetchStats().then(setStats).catch(() => {});
          showFeedback(`Order #${updatedOrder.id} marked as PAID! Official receipt stored.`, 'success');
        }}
      />

      {/* REFUND MODAL (Full or Partial Refund with Financial Audit Reason) */}
      <RefundModal
        isOpen={isRefundModalOpen}
        onClose={() => setIsRefundModalOpen(false)}
        order={refundModalOrder}
        onRefundSuccess={(updatedOrder) => {
          setOrders((prev) => prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)));
          fetchRefunds().then(setRefundsList).catch(() => {});
          fetchReceipts().then(setReceiptsList).catch(() => {});
          fetchStats().then(setStats).catch(() => {});
          showFeedback(`Refund recorded for Order #${updatedOrder.id}!`, 'success');
        }}
      />

      {/* STORED OFFICIAL RECEIPT MODAL (Itemized, Printable & Downloadable) */}
      <ReceiptModal
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
        receipt={receiptModalReceipt}
      />

      {/* ADD RESERVATION MODAL (Admin Walk-In / Phone Booking) */}
      {isAddReservationModalOpen && (
        <div className="fixed inset-0 z-60 bg-stone-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in zoom-in-95">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-stone-200 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-800 flex items-center justify-center font-bold">
                  <Calendar className="w-5 h-5 text-sky-600" />
                </div>
                <div>
                  <h3 className="font-display font-bold text-base text-stone-900">Add Table Reservation</h3>
                  <p className="text-xs text-stone-500">Record phone booking or walk-in reservation</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddReservationModalOpen(false)}
                className="text-stone-400 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateReservationSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Customer Name *</label>
                  <input
                    type="text"
                    required
                    value={newResForm.customerName}
                    onChange={(e) => setNewResForm({ ...newResForm, customerName: e.target.value })}
                    placeholder="e.g. Priyantha Silva"
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 focus:bg-white focus:outline-hidden focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={newResForm.customerPhone}
                    onChange={(e) => setNewResForm({ ...newResForm, customerPhone: e.target.value })}
                    placeholder="e.g. 0771234567"
                    className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 focus:bg-white focus:outline-hidden focus:border-amber-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={newResForm.reservationDate}
                    onChange={(e) => setNewResForm({ ...newResForm, reservationDate: e.target.value })}
                    className="w-full p-2 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Time</label>
                  <input
                    type="time"
                    required
                    value={newResForm.reservationTime}
                    onChange={(e) => setNewResForm({ ...newResForm, reservationTime: e.target.value })}
                    className="w-full p-2 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Guests</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={newResForm.guestCount}
                    onChange={(e) => setNewResForm({ ...newResForm, guestCount: Number(e.target.value) })}
                    className="w-full p-2 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 font-mono text-[11px]"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Assign Table</label>
                <select
                  value={newResForm.tableNumber}
                  onChange={(e) => {
                    const sel = tables.find((t) => `Table ${t.tableNumber}` === e.target.value || t.tableNumber === e.target.value);
                    setNewResForm({
                      ...newResForm,
                      tableNumber: e.target.value,
                      tableId: sel?.id || '',
                    });
                  }}
                  className="w-full p-2.5 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 font-bold"
                >
                  {tables.map((t) => (
                    <option key={t.id} value={`Table ${t.tableNumber}`}>
                      Table {t.tableNumber} (Capacity: {t.capacity} guests)
                    </option>
                  ))}
                  <option value="VIP Area">VIP Lounge / Family Room</option>
                  <option value="Outdoor Terrace">Outdoor Garden Terrace</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-stone-700 mb-1">Special Requests (Optional)</label>
                <textarea
                  rows={2}
                  value={newResForm.specialRequests}
                  onChange={(e) => setNewResForm({ ...newResForm, specialRequests: e.target.value })}
                  placeholder="e.g. Birthday anniversary, high chair needed, window table"
                  className="w-full p-2 bg-stone-50 border border-stone-200 rounded-xl text-stone-900 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setIsAddReservationModalOpen(false)}
                  className="py-2 px-3 text-stone-500 font-semibold text-xs hover:text-stone-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="py-2.5 px-5 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-xl shadow-xs cursor-pointer"
                >
                  Confirm Reservation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

// Mini QR thumbnail helper
const QRCodeThumbnail: React.FC<{ value: string }> = ({ value }) => {
  const [dataUrl, setDataUrl] = useState('');
  useEffect(() => {
    QRCode.toDataURL(value, { width: 140, margin: 1 })
      .then(setDataUrl)
      .catch(() => {});
  }, [value]);

  if (!dataUrl) return <div className="w-24 h-24 bg-stone-200 animate-pulse rounded-lg" />;
  return <img src={dataUrl} alt="Table QR" className="w-28 h-28 object-contain" />;
};
