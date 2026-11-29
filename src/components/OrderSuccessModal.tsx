import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  MessageSquare,
  Copy,
  Check,
  ExternalLink,
  X,
  ChefHat,
  Clock,
  Sparkles,
  Utensils,
  BellRing,
} from 'lucide-react';
import { Order, OrderStatus, RestaurantSettings } from '../types/foody';
import { realtimeManager } from '../services/realtime';

interface OrderSuccessModalProps {
  order: Order | null;
  whatsappUrl: string;
  whatsappMessage: string;
  onClose: () => void;
  onNewOrder: () => void;
  settings?: RestaurantSettings;
}

const STATUS_STEPS: Array<{ key: OrderStatus; label: string; icon: string }> = [
  { key: 'New', label: 'Received', icon: '📝' },
  { key: 'Accepted', label: 'Accepted', icon: '👍' },
  { key: 'Preparing', label: 'Cooking', icon: '👨‍🍳' },
  { key: 'Ready', label: 'Ready', icon: '🍽️' },
  { key: 'Completed', label: 'Served', icon: '✨' },
];

export const OrderSuccessModal: React.FC<OrderSuccessModalProps> = ({
  order: initialOrder,
  whatsappUrl,
  whatsappMessage,
  onClose,
  onNewOrder,
  settings,
}) => {
  const [copied, setCopied] = useState(false);
  const [currentOrder, setCurrentOrder] = useState<Order | null>(initialOrder);
  const whatsappDisplay = settings?.whatsappInternational || settings?.whatsappNumber || '+94 72 804 4969';

  useEffect(() => {
    setCurrentOrder(initialOrder);
  }, [initialOrder]);

  // Real-time synchronization for this order's status
  useEffect(() => {
    if (!currentOrder) return;

    const unsubscribe = realtimeManager.subscribe((event) => {
      if (event.type === 'order_status_updated' && event.data?.order) {
        if (event.data.order.id === currentOrder.id) {
          setCurrentOrder(event.data.order);
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [currentOrder?.id]);

  if (!currentOrder) return null;

  const handleCopyMessage = () => {
    navigator.clipboard.writeText(whatsappMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenWhatsApp = () => {
    window.location.href = whatsappUrl;
  };

  // Determine current step index
  const statusOrder: OrderStatus[] = ['New', 'Accepted', 'Preparing', 'Ready', 'Completed'];
  const currentStepIndex = statusOrder.indexOf(currentOrder.status);

  const getStatusBadge = (status: OrderStatus) => {
    switch (status) {
      case 'New':
        return {
          bg: 'bg-amber-100 text-amber-800 border-amber-300',
          dot: 'bg-amber-500 animate-pulse',
          title: 'Order Received by Kitchen',
          sub: 'Waiting for chef confirmation',
        };
      case 'Accepted':
        return {
          bg: 'bg-blue-100 text-blue-800 border-blue-300',
          dot: 'bg-blue-500 animate-pulse',
          title: 'Order Confirmed',
          sub: 'Kitchen has queued your order',
        };
      case 'Preparing':
        return {
          bg: 'bg-orange-100 text-orange-800 border-orange-300',
          dot: 'bg-orange-500 animate-pulse',
          title: 'Cooking in Progress 👨‍🍳',
          sub: 'Chef is freshly preparing your dishes',
        };
      case 'Ready':
        return {
          bg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
          dot: 'bg-emerald-500 animate-ping',
          title: 'Ready to Serve! 🍽️',
          sub: 'Dishes are being brought to your table',
        };
      case 'Completed':
        return {
          bg: 'bg-stone-100 text-stone-800 border-stone-300',
          dot: 'bg-stone-500',
          title: 'Order Completed',
          sub: 'Thank you for dining at FOODY!',
        };
      case 'Cancelled':
        return {
          bg: 'bg-rose-100 text-rose-800 border-rose-300',
          dot: 'bg-rose-500',
          title: 'Order Cancelled',
          sub: 'Please speak with restaurant staff',
        };
      default:
        return {
          bg: 'bg-stone-100 text-stone-800 border-stone-300',
          dot: 'bg-stone-400',
          title: status,
          sub: 'Status updated',
        };
    }
  };

  const badgeInfo = getStatusBadge(currentOrder.status);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-stone-900/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="min-h-full w-full flex items-start sm:items-center justify-center p-2.5 sm:p-4 py-4 sm:py-8"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className="relative w-full max-w-lg bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-stone-200 overflow-hidden my-auto"
          onClick={(e) => e.stopPropagation()}
        >
        
        {/* Top Celebration Header */}
        <div className="p-6 bg-gradient-to-br from-amber-500 via-amber-400 to-yellow-500 text-stone-950 text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-black/10 hover:bg-black/20 text-stone-900 transition-colors"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-14 h-14 mx-auto rounded-2xl bg-stone-950 text-amber-400 flex items-center justify-center shadow-lg mb-3">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <h2 className="font-display text-2xl font-black tracking-tight text-stone-950">
            Order Submitted!
          </h2>
          <p className="text-xs sm:text-sm font-semibold text-stone-900 mt-1">
            Order Reference: <span className="bg-stone-950 text-amber-400 px-2 py-0.5 rounded-md font-mono">{currentOrder.id}</span>
          </p>
        </div>

        {/* Body Content */}
        <div className="p-5 sm:p-6 space-y-4">
          
          {/* REAL-TIME ORDER TRACKER STEPPER */}
          <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping inline-block" />
                <span className="text-xs font-bold text-stone-900 uppercase tracking-wider">Live Real-Time Status</span>
              </div>
              <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${badgeInfo.bg} flex items-center gap-1`}>
                <span className={`w-1.5 h-1.5 rounded-full ${badgeInfo.dot}`} />
                {currentOrder.status}
              </span>
            </div>

            {/* Stepper Bars */}
            <div className="grid grid-cols-5 gap-1.5 pt-1">
              {STATUS_STEPS.map((step, idx) => {
                const isPassed = currentStepIndex >= idx;
                const isCurrent = currentStepIndex === idx;
                return (
                  <div key={step.key} className="text-center">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${
                        isPassed
                          ? 'bg-amber-500 shadow-xs'
                          : 'bg-stone-200'
                      } ${isCurrent ? 'ring-2 ring-amber-400 ring-offset-1' : ''}`}
                    />
                    <div className="text-[10px] mt-1.5 font-semibold text-stone-600 truncate">
                      <span className="block text-xs">{step.icon}</span>
                      <span className={isCurrent ? 'text-amber-700 font-bold' : ''}>{step.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="p-2.5 rounded-xl bg-white border border-stone-100 flex items-center gap-2.5 text-xs text-stone-700">
              <ChefHat className="w-4 h-4 text-amber-500 shrink-0" />
              <div>
                <p className="font-bold text-stone-900">{badgeInfo.title}</p>
                <p className="text-[11px] text-stone-500">{badgeInfo.sub}</p>
              </div>
            </div>
          </div>

          {/* Important WhatsApp Handoff Notice */}
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-2">
            <div className="flex items-center gap-2 font-bold text-sm text-emerald-900">
              <MessageSquare className="w-4 h-4 text-emerald-600" />
              <span>Step 2: Confirm on WhatsApp</span>
            </div>
            <p className="text-xs leading-relaxed text-emerald-800">
              Your order is recorded live in our restaurant system. Tap the button below to send your pre-filled order receipt to our staff at <strong>{whatsappDisplay}</strong>.
            </p>
          </div>

          {/* Key Order Metadata */}
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
              <span className="text-stone-400 block text-[10px] uppercase font-semibold">Customer</span>
              <span className="font-bold text-stone-900">{currentOrder.customerName}</span>
              <span className="text-stone-500 block text-[11px]">{currentOrder.customerPhone}</span>
            </div>

            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200">
              <span className="text-stone-400 block text-[10px] uppercase font-semibold">Dining Location</span>
              <span className="font-bold text-stone-900">{currentOrder.tableNumber}</span>
              <span className="text-amber-600 block text-[11px] font-medium">Dine In</span>
            </div>
          </div>

          {/* Formatted WhatsApp Message Preview */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-stone-700">WhatsApp Message Content</span>
              <button
                onClick={handleCopyMessage}
                className="flex items-center gap-1 text-[11px] font-semibold text-amber-600 hover:text-amber-700 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>

            <pre className="p-3.5 rounded-2xl bg-stone-900 text-amber-200 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-40 border border-stone-800 select-all whitespace-pre-wrap">
              {whatsappMessage}
            </pre>
          </div>

          {/* Total Amount */}
          <div className="flex items-baseline justify-between p-3.5 rounded-2xl bg-stone-100 border border-stone-200">
            <span className="text-xs font-bold text-stone-700">Total Order Amount</span>
            <div className="text-right">
              <span className="text-xs font-semibold text-stone-500 mr-1">Rs.</span>
              <span className="font-display text-xl font-black text-amber-600 tabular-nums">
                {currentOrder.totalAmount.toLocaleString('en-US')}
              </span>
            </div>
          </div>

          {/* Primary Action: Launch WhatsApp */}
          <button
            onClick={handleOpenWhatsApp}
            className="w-full py-3.5 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg hover:shadow-emerald-600/25 active:scale-98 transition-all cursor-pointer"
          >
            <MessageSquare className="w-5 h-5" />
            <span>Open WhatsApp (+94728044969)</span>
            <ExternalLink className="w-4 h-4" />
          </button>

          {/* Secondary Actions */}
          <div className="pt-2 flex gap-3">
            <button
              onClick={onNewOrder}
              className="flex-1 py-2.5 px-3 rounded-xl border border-stone-200 text-stone-700 text-xs font-semibold hover:bg-stone-50 transition-colors"
            >
              Order More Items
            </button>
            <button
              onClick={onClose}
              className="flex-1 py-2.5 px-3 rounded-xl bg-stone-100 text-stone-800 text-xs font-semibold hover:bg-stone-200 transition-colors"
            >
              Close & View Menu
            </button>
          </div>

        </div>

      </div>
    </div>
  </div>
  );
};
