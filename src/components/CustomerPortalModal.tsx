import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Award,
  Receipt as ReceiptIcon,
  ShoppingBag,
  Calendar,
  CheckCircle2,
  Clock,
  RotateCcw,
  Sparkles,
  Search,
  Loader2,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  TrendingUp,
} from 'lucide-react';
import { Order, Receipt, TableReservation, LoyaltyAccount } from '../types/foody';
import { fetchCustomerPortal } from '../api/client';
import { ReceiptModal } from './ReceiptModal';
import { RefundModal } from './RefundModal';
import { realtimeManager } from '../services/realtime';

interface CustomerPortalModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPhone?: string;
  onTrackOrder?: (orderId: string) => void;
}

export const CustomerPortalModal: React.FC<CustomerPortalModalProps> = ({
  isOpen,
  onClose,
  initialPhone = '',
  onTrackOrder,
}) => {
  const [phoneInput, setPhoneInput] = useState(initialPhone || '');
  const [lookedUpPhone, setLookedUpPhone] = useState('');
  const [activeTab, setActiveTab] = useState<'orders' | 'loyalty' | 'reservations'>('orders');
  const [orderFilter, setOrderFilter] = useState<'all' | 'paid' | 'unpaid'>('all');

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [loyalty, setLoyalty] = useState<LoyaltyAccount | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [reservations, setReservations] = useState<TableReservation[]>([]);

  // Receipt & Refund modal states
  const [selectedReceipt, setSelectedReceipt] = useState<Receipt | null>(null);
  const [isReceiptOpen, setIsReceiptOpen] = useState(false);
  const [selectedRefundOrder, setSelectedRefundOrder] = useState<Order | null>(null);
  const [isRefundOpen, setIsRefundOpen] = useState(false);

  const loadProfile = async (phoneToLoad: string, silent = false) => {
    const cleaned = phoneToLoad.trim();
    if (!cleaned) return;
    if (cleaned.replace(/[^0-9]/g, '').length < 7) {
      if (!silent) {
        setErrorMessage('Please enter a valid mobile phone number (at least 7 digits).');
      }
      return;
    }
    if (!silent) {
      setLoading(true);
      setErrorMessage(null);
    }
    try {
      const data = await fetchCustomerPortal(cleaned);
      setLookedUpPhone(cleaned);
      setCustomerName(data.customerName || 'Valued Guest');
      setLoyalty(data.loyalty);
      setOrders(data.orders || []);
      setReceipts(data.receipts || []);
      setReservations(data.reservations || []);
    } catch (err: any) {
      if (!silent) {
        setErrorMessage(err.message || 'Could not load account details');
        setLoyalty(null);
        setOrders([]);
        setReceipts([]);
        setReservations([]);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  const handleClearLookup = () => {
    setPhoneInput('');
    setLookedUpPhone('');
    setCustomerName('');
    setLoyalty(null);
    setOrders([]);
    setReceipts([]);
    setReservations([]);
    setErrorMessage(null);
  };

  useEffect(() => {
    if (isOpen) {
      if (initialPhone && initialPhone.trim()) {
        setPhoneInput(initialPhone.trim());
        loadProfile(initialPhone.trim());
      } else {
        handleClearLookup();
      }
    }
  }, [isOpen, initialPhone]);

  // Real-time refresh when customer profile is open for a looked-up phone
  useEffect(() => {
    if (!isOpen || !lookedUpPhone) return;
    const unsub = realtimeManager.subscribe((event) => {
      if (
        event.type === 'order_created' ||
        event.type === 'order_status_updated' ||
        event.type === 'order_confirmed_to_kitchen' ||
        event.type === 'kitchen_order_accepted' ||
        event.type === 'kitchen_order_ready' ||
        event.type === 'order_served' ||
        event.type === 'payment_updated' ||
        event.type === 'receipt_created' ||
        event.type === 'refund_processed' ||
        event.type === 'reservation_created' ||
        event.type === 'reservation_updated' ||
        event.type === 'orders_updated'
      ) {
        loadProfile(lookedUpPhone, true);
      }
    });
    return () => unsub();
  }, [isOpen, lookedUpPhone]);

  if (!isOpen) return null;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadProfile(phoneInput);
  };

  const handleOpenReceiptForOrder = (order: Order) => {
    const existing = receipts.find((r) => r.orderId === order.id);
    if (existing) {
      setSelectedReceipt(existing);
      setIsReceiptOpen(true);
    } else {
      // Build dynamic receipt
      const dynamicReceipt: Receipt = {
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
        restaurantName: 'FOODY RESTAURANT',
        restaurantAddress: 'Main Street, Colombo, Sri Lanka',
        restaurantPhone: '+94 72 804 4969',
        currency: 'Rs.',
        createdAt: order.paidAt || order.createdAt,
      };
      setSelectedReceipt(dynamicReceipt);
      setIsReceiptOpen(true);
    }
  };

  const filteredOrders = orders.filter((o) => {
    if (orderFilter === 'all') return true;
    if (orderFilter === 'paid') return o.paymentStatus === 'paid' || o.paymentStatus === 'partially_refunded' || o.paymentStatus === 'refunded';
    if (orderFilter === 'unpaid') return o.paymentStatus === 'unpaid' || !o.paymentStatus;
    return true;
  });

  return (
    <>
      <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
        <div
          className="relative bg-white w-full max-w-3xl rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-stone-150 bg-stone-900 text-white shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center font-bold">
                <User className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-black text-lg text-white leading-tight">
                  Customer Portal & Loyalty Account
                </h3>
                <p className="text-xs text-stone-400">
                  Track orders, view paid/unpaid bills, download receipts, & redeem loyalty points
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-stone-800 text-stone-400 hover:text-white transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Phone Lookup Strip */}
          <div className="px-6 py-3 bg-stone-100 border-b border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 w-full sm:w-auto flex-1">
              <span className="text-xs font-bold text-stone-600 whitespace-nowrap">Your Mobile:</span>
              <div className="relative flex-1 sm:max-w-xs">
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="Enter your phone (e.g. 0771234567)"
                  className="w-full pl-3 pr-8 py-1.5 rounded-xl border border-stone-300 text-xs font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-500 bg-white"
                />
                {phoneInput && (
                  <button
                    type="button"
                    onClick={handleClearLookup}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                    title="Clear phone number"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                disabled={loading || !phoneInput.trim()}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-stone-950 text-xs font-bold cursor-pointer transition-colors shrink-0 shadow-2xs flex items-center gap-1.5"
              >
                {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>{loading ? 'Checking...' : 'Check Points'}</span>
              </button>
            </form>

            {loyalty && (
              <div className="text-xs text-stone-500 text-right">
                Welcome back, <strong className="text-stone-900">{customerName}</strong>
              </div>
            )}
          </div>

          {/* Main Content Body */}
          <div className="overflow-y-auto p-6 space-y-6 flex-1 bg-stone-50/50">
            {errorMessage && (
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Empty / Privacy Gate before phone number is entered */}
            {!loyalty && !loading ? (
              <div className="bg-white rounded-3xl border border-stone-200 p-8 sm:p-10 text-center max-w-md mx-auto shadow-xs space-y-3 my-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600 mx-auto">
                  <Award className="w-7 h-7" />
                </div>
                <h4 className="font-display font-black text-lg text-stone-900">
                  Enter Your Phone Number
                </h4>
                <p className="text-xs text-stone-500 leading-relaxed">
                  For your privacy, loyalty points, order history, and receipts are only shown after you enter your mobile number above and click <strong>Check Points</strong>.
                </p>
              </div>
            ) : (
              <>
                {/* Loyalty Points Banner */}
                {loyalty && (
                  <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-amber-600 via-amber-500 to-amber-600 p-6 text-stone-950 shadow-md">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Award className="w-5 h-5 text-stone-950" />
                          <span className="text-xs font-black uppercase tracking-wider text-amber-950">
                            FOODY VIP Club • {loyalty.tier} Member
                          </span>
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-display font-black text-4xl text-stone-950">
                            {loyalty.pointsBalance.toLocaleString()}
                          </span>
                          <span className="text-sm font-bold text-amber-950">Loyalty Points Available</span>
                        </div>
                        <p className="text-xs text-amber-950 font-medium">
                          Equivalent to <strong className="font-black text-stone-950">Rs. {loyalty.pointsBalance.toLocaleString()}</strong> in checkout discounts (1 pt = Rs. 1 discount)
                        </p>
                      </div>

                      <div className="bg-stone-950/90 text-amber-300 rounded-2xl p-4 text-xs font-mono shrink-0 space-y-1 sm:text-right border border-amber-400/30">
                        <div className="text-[10px] text-stone-400 uppercase tracking-wider">Lifetime Points</div>
                        <div className="text-lg font-bold text-white">{loyalty.lifetimePoints.toLocaleString()} pts</div>
                        <div className="text-[10px] text-amber-400 font-bold">1 Pt Earned / Rs. 100 Paid</div>
                      </div>
                    </div>
                  </div>
                )}

            {/* Navigation Tabs (Orders, Loyalty History, Reservations) */}
            <div className="flex items-center gap-2 border-b border-stone-200 pb-2">
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'orders'
                    ? 'bg-amber-500 text-stone-950 shadow-xs'
                    : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>My Orders ({orders.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('reservations')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'reservations'
                    ? 'bg-amber-500 text-stone-950 shadow-xs'
                    : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Table Reservations ({reservations.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('loyalty')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'loyalty'
                    ? 'bg-amber-500 text-stone-950 shadow-xs'
                    : 'bg-white text-stone-600 hover:bg-stone-100 border border-stone-200'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Points History</span>
              </button>
            </div>

            {/* Tab 1: Orders with Paid/Unpaid Badges & Receipts */}
            {activeTab === 'orders' && (
              <div className="space-y-4">
                {/* Paid/Unpaid Filter Pills */}
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-stone-500 uppercase tracking-wider">
                    Order History & Invoices
                  </span>
                  <div className="flex items-center gap-1 bg-stone-200/70 p-1 rounded-xl text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setOrderFilter('all')}
                      className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                        orderFilter === 'all' ? 'bg-white text-stone-900 shadow-2xs' : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      All ({orders.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderFilter('paid')}
                      className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                        orderFilter === 'paid' ? 'bg-emerald-600 text-white shadow-2xs' : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Paid ({orders.filter((o) => o.paymentStatus === 'paid' || o.paymentStatus === 'partially_refunded' || o.paymentStatus === 'refunded').length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setOrderFilter('unpaid')}
                      className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                        orderFilter === 'unpaid' ? 'bg-amber-600 text-white shadow-2xs' : 'text-stone-600 hover:text-stone-900'
                      }`}
                    >
                      Unpaid ({orders.filter((o) => o.paymentStatus === 'unpaid' || !o.paymentStatus).length})
                    </button>
                  </div>
                </div>

                {filteredOrders.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-3xl border border-stone-200 p-6 space-y-2">
                    <ShoppingBag className="w-8 h-8 text-stone-400 mx-auto" />
                    <p className="text-sm font-bold text-stone-700">No orders found for this filter</p>
                    <p className="text-xs text-stone-400">
                      When you place an order at any table, it will appear here with instant live tracking and itemized receipts.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredOrders.map((order) => {
                      const isPaid = order.paymentStatus === 'paid';
                      const isRefunded = order.paymentStatus === 'refunded';
                      const isPartiallyRefunded = order.paymentStatus === 'partially_refunded';

                      return (
                        <div
                          key={order.id}
                          className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3 hover:border-amber-300 transition-all"
                        >
                          {/* Order Top Bar: ID, Table, Status, Payment Status */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-stone-100 pb-3">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono font-black text-sm text-stone-950">#{order.id}</span>
                              <span className="text-xs font-bold text-stone-600 bg-stone-100 px-2 py-0.5 rounded-md">
                                {order.tableNumber}
                              </span>
                              <span className="text-xs text-stone-400">
                                {new Date(order.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>
                            </div>

                            {/* Dual Badges: Kitchen Status & Payment Status */}
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {/* Kitchen Status */}
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                                  order.status === 'Completed'
                                    ? 'bg-stone-100 text-stone-700 border-stone-200'
                                    : order.status === 'Ready'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                                    : order.status === 'Preparing'
                                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                                    : 'bg-blue-50 text-blue-700 border-blue-300'
                                }`}
                              >
                                {order.status}
                              </span>

                              {/* Commercial Payment Status */}
                              {isRefunded ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
                                  <RotateCcw className="w-3 h-3" /> Refunded
                                </span>
                              ) : isPartiallyRefunded ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                                  <RotateCcw className="w-3 h-3" /> Partially Refunded
                                </span>
                              ) : isPaid ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" /> PAID
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                                  <Clock className="w-3 h-3 text-amber-600" /> UNPAID
                                </span>
                              )}

                              {/* Earned or Pending Loyalty Points per Order */}
                              {isPaid ? (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-50 text-amber-900 border border-amber-300 flex items-center gap-1">
                                  <Award className="w-3 h-3 text-amber-600" /> +{order.loyaltyPointsEarned || Math.max(1, Math.floor((order.paidAmount || order.totalAmount) / 100))} pts Earned
                                </span>
                              ) : (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-medium uppercase tracking-wider bg-stone-100 text-stone-600 border border-stone-200 flex items-center gap-1">
                                  <Award className="w-3 h-3 text-stone-400" /> +{order.loyaltyPointsEarned || Math.max(1, Math.floor(order.totalAmount / 100))} pts on Payment
                                </span>
                              )}

                              {/* Redeemed Loyalty Points Discount */}
                              {((order.redeemedLoyaltyPoints && order.redeemedLoyaltyPoints > 0) || (order.discount && order.discount > 0)) && (
                                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-50 text-purple-800 border border-purple-200 flex items-center gap-1">
                                  <Sparkles className="w-3 h-3 text-purple-600" /> -{order.redeemedLoyaltyPoints || order.discount} pts (Rs. {(order.discount || order.redeemedLoyaltyPoints)?.toLocaleString()} off)
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Items summary */}
                          <div className="space-y-1.5 text-xs text-stone-700">
                            {order.items.map((item, iIdx) => (
                              <div key={iIdx} className="flex justify-between items-baseline">
                                <div className="space-x-1.5">
                                  <span className="font-bold text-stone-900">{item.name}</span>
                                  <span className="text-stone-400">×{item.quantity}</span>
                                </div>
                                <span className="font-mono font-medium text-stone-900">
                                  Rs. {(item.lineTotal || item.subtotal || item.price * item.quantity).toLocaleString()}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* Order Bottom Actions Bar */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-stone-100 text-xs">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-baseline gap-2">
                                <span className="text-stone-500">Total:</span>
                                <span className="font-display font-black text-base text-stone-950">
                                  Rs. {order.totalAmount.toLocaleString()}
                                </span>
                                {order.paymentMethod && isPaid && (
                                  <span className="text-[11px] text-stone-400 uppercase">
                                    ({order.paymentMethod})
                                  </span>
                                )}
                              </div>
                              {order.discount && order.discount > 0 ? (
                                <div className="flex items-center gap-2 text-[11px]">
                                  <span className="text-stone-400">
                                    Subtotal: Rs. {(order.subtotal || order.totalAmount + order.discount).toLocaleString()}
                                  </span>
                                  <span className="text-emerald-700 font-bold">
                                    Loyalty Discount: -Rs. {order.discount.toLocaleString()}
                                  </span>
                                </div>
                              ) : null}
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              {/* Official Receipt Button */}
                              <button
                                type="button"
                                onClick={() => handleOpenReceiptForOrder(order)}
                                className="px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <ReceiptIcon className="w-3.5 h-3.5 text-stone-700" />
                                <span>Official Receipt</span>
                              </button>

                              {/* Request Refund button if eligible */}
                              {isPaid && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedRefundOrder(order);
                                    setIsRefundOpen(true);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Refund Option</span>
                                </button>
                              )}

                              {/* Live Track Order button */}
                              {onTrackOrder && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onTrackOrder(order.trackingToken || order.id);
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs flex items-center gap-1 cursor-pointer transition-colors shadow-2xs"
                                >
                                  <span>Live Track</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Tab 2: Reservations */}
            {activeTab === 'reservations' && (
              <div className="space-y-4">
                <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">
                  My Table Bookings & Preorders
                </span>

                {reservations.length === 0 ? (
                  <div className="text-center py-12 bg-white rounded-3xl border border-stone-200 p-6 space-y-2">
                    <Calendar className="w-8 h-8 text-stone-400 mx-auto" />
                    <p className="text-sm font-bold text-stone-700">No table reservations found</p>
                    <p className="text-xs text-stone-400">
                      Reserve a dining table in advance with your favorite foods ready upon arrival.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {reservations.map((res) => (
                      <div
                        key={res.id}
                        className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 shadow-xs space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-amber-700 text-sm">#{res.id}</span>
                            <span className="font-bold text-stone-900 text-sm">{res.tableNumber}</span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                              res.status === 'confirmed'
                                ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                : res.status === 'seated'
                                ? 'bg-blue-50 text-blue-800 border-blue-300'
                                : res.status === 'cancelled'
                                ? 'bg-rose-50 text-rose-800 border-rose-300'
                                : 'bg-amber-50 text-amber-800 border-amber-300'
                            }`}
                          >
                            {res.status}
                          </span>
                        </div>

                        <div className="text-xs text-stone-600 space-y-1">
                          <div className="flex justify-between">
                            <span>Date & Time:</span>
                            <span className="font-bold text-stone-900">{res.reservationDate} at {res.reservationTime}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Party Size:</span>
                            <span className="font-bold text-stone-900">{res.guestCount} Guests</span>
                          </div>
                          {res.specialRequests && (
                            <div className="pt-1 text-stone-500 italic">
                              "{res.specialRequests}"
                            </div>
                          )}
                        </div>

                        {res.preorderItems && res.preorderItems.length > 0 && (
                          <div className="bg-stone-50 p-3 rounded-xl border border-stone-200 text-xs space-y-1">
                            <div className="font-bold text-stone-800 text-[11px] uppercase tracking-wider">
                              Preordered Dishes ({res.preorderItems.length}):
                            </div>
                            {res.preorderItems.map((pi, idx) => (
                              <div key={idx} className="flex justify-between text-stone-600">
                                <span>{pi.name} × {pi.quantity}</span>
                                <span>Rs. {pi.subtotal.toLocaleString()}</span>
                              </div>
                            ))}
                            <div className="flex justify-between font-bold text-stone-950 pt-1 border-t border-stone-200">
                              <span>Preorder Total:</span>
                              <span>Rs. {(res.preorderSubtotal || 0).toLocaleString()}</span>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Points History */}
            {activeTab === 'loyalty' && loyalty && (
              <div className="space-y-4">
                <span className="text-xs font-bold text-stone-500 uppercase tracking-wider block">
                  Points Activity & Reward Ledger
                </span>

                {loyalty.transactions.length === 0 ? (
                  <div className="text-center py-10 bg-white rounded-3xl border border-stone-200 p-6 space-y-2">
                    <Award className="w-8 h-8 text-amber-500 mx-auto" />
                    <p className="text-sm font-bold text-stone-700">No points transactions recorded yet</p>
                    <p className="text-xs text-stone-400">
                      Points are automatically earned upon completing paid dine-in or takeaway orders.
                    </p>
                  </div>
                ) : (
                  <div className="bg-white rounded-2xl border border-stone-200 divide-y divide-stone-100 overflow-hidden text-xs">
                    {loyalty.transactions.map((tx) => (
                      <div key={tx.id} className="p-3.5 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-stone-900">{tx.description}</p>
                          <p className="text-[11px] text-stone-400 font-mono">
                            {new Date(tx.timestamp).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                        <div
                          className={`font-display font-black text-sm ${
                            tx.points >= 0 ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {tx.points >= 0 ? `+${tx.points}` : `${tx.points}`} pts
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Embedded Modals for Receipts and Refunds */}
      <ReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        receipt={selectedReceipt}
      />

      <RefundModal
        isOpen={isRefundOpen}
        onClose={() => setIsRefundOpen(false)}
        order={selectedRefundOrder}
        onRefundSuccess={(updated) => {
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
          loadProfile(phoneInput);
        }}
      />
    </>
  );
};
