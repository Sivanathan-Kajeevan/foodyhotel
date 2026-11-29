import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  Flame,
  ChefHat,
  UtensilsCrossed,
  Sparkles,
  X,
  Phone,
  RefreshCw,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  XCircle,
  Star,
  ExternalLink,
  Copy,
  Check,
  Share2,
  Send,
} from 'lucide-react';
import { Order, OrderStatus, RestaurantSettings } from '../types/foody';
import { fetchOrderTrack, submitOrderFeedback } from '../api/client';
import { realtimeManager } from '../services/realtime';

interface OrderTrackingModalProps {
  isOpen: boolean;
  onClose: () => void;
  trackingTokenOrId: string | null;
  initialOrder?: Order | null;
  currency?: string;
  settings?: RestaurantSettings;
  onOrderCompleted?: () => void;
  onOrderUpdated?: (order: Order) => void;
}

const FEEDBACK_TAGS = [
  'Fresh & Hot',
  'Delicious Taste',
  'Fast Service',
  'Friendly Staff',
  'Great Value',
];

export const OrderTrackingModal: React.FC<OrderTrackingModalProps> = ({
  isOpen,
  onClose,
  trackingTokenOrId,
  initialOrder,
  currency = 'Rs.',
  settings,
  onOrderUpdated,
}) => {
  const [order, setOrder] = useState<Order | null>(initialOrder || null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Post-meal customer feedback state
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [comment, setComment] = useState<string>('');
  const [submittingFeedback, setSubmittingFeedback] = useState<boolean>(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);
  const [copiedPlatform, setCopiedPlatform] = useState<string | null>(null);

  // Sync with initialOrder prop or reset when closed/switched
  useEffect(() => {
    if (initialOrder) {
      setOrder(initialOrder);
    } else if (!isOpen) {
      setOrder(null);
    }
  }, [initialOrder, isOpen, trackingTokenOrId]);

  // Load latest order status
  const loadOrder = async (silent = false) => {
    if (!trackingTokenOrId) return;
    try {
      if (!silent) {
        setLoading(true);
      }
      setError(null);
      const data = await fetchOrderTrack(trackingTokenOrId);
      setOrder(data);
      onOrderUpdated?.(data);
    } catch (err: any) {
      if (!silent) {
        setError(err.message || 'Unable to load order tracking details.');
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (isOpen && trackingTokenOrId) {
      loadOrder(Boolean(order));
    }
  }, [isOpen, trackingTokenOrId]);

  // Subscribe to real-time events for this order
  useEffect(() => {
    if (!isOpen || !trackingTokenOrId) return;

    const handleStatusUpdate = (data: { order?: Order }) => {
      if (
        data?.order &&
        (data.order.id === trackingTokenOrId ||
          data.order.trackingToken === trackingTokenOrId ||
          (order && data.order.id === order.id))
      ) {
        setOrder(data.order);
        onOrderUpdated?.(data.order);
      }
    };

    const unsubStatus = realtimeManager.subscribe('order_status_updated', handleStatusUpdate);
    const unsubConfirmed = realtimeManager.subscribe('order_confirmed_to_kitchen', handleStatusUpdate);
    const unsubDeclined = realtimeManager.subscribe('order_declined_by_waiter', handleStatusUpdate);
    const unsubAccepted = realtimeManager.subscribe('kitchen_order_accepted', handleStatusUpdate);
    const unsubReady = realtimeManager.subscribe('kitchen_order_ready', handleStatusUpdate);
    const unsubServed = realtimeManager.subscribe('order_served', handleStatusUpdate);
    const unsubPayment = realtimeManager.subscribe('payment_updated', handleStatusUpdate);
    const unsubFeedback = realtimeManager.subscribe('feedback_submitted', handleStatusUpdate);
    const unsubOrdersSynced = realtimeManager.subscribe('orders_updated', () => {
      loadOrder(true);
    });

    // Keep polling active until cancelled or settled (so paid dine-in transitions are always caught immediately)
    const timer = setInterval(() => {
      const stillNeedsUpdates =
        order?.status !== 'Cancelled' &&
        (order?.status !== 'Completed' || (order?.orderType === 'Dine In' && order?.paymentStatus !== 'paid'));
      if (stillNeedsUpdates) {
        loadOrder(true);
      }
    }, 4000);

    return () => {
      unsubStatus();
      unsubConfirmed();
      unsubDeclined();
      unsubAccepted();
      unsubReady();
      unsubServed();
      unsubPayment();
      unsubFeedback();
      unsubOrdersSynced();
      clearInterval(timer);
    };
  }, [isOpen, trackingTokenOrId, order?.id, order?.status, order?.paymentStatus, order?.orderType]);

  const toggleFeedbackTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setFeedbackError(null);
    setSubmittingFeedback(true);
    try {
      const targetKey = order.trackingToken || order.id;
      const updated = await submitOrderFeedback(targetKey, {
        rating,
        comment: comment.trim(),
        tags: selectedTags,
      });
      setOrder(updated);
      onOrderUpdated?.(updated);
    } catch (err: any) {
      setFeedbackError(err.message || 'Could not submit feedback. Please try again.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const buildReviewShareText = () => {
    if (!order) return '';
    const activeRating = order.feedback?.rating ?? rating;
    const activeComment = order.feedback?.comment ?? comment.trim();
    const activeTags = order.feedback?.tags ?? selectedTags;
    const brand = settings?.restaurantName || 'FOODY';
    const parts = [
      `Rated ${activeRating}/5 stars at ${brand}!`,
      activeTags.length > 0 ? activeTags.join(', ') : '',
      activeComment || 'Fresh food and wonderful dining experience.',
    ].filter(Boolean);
    return parts.join(' — ');
  };

  const handleCopyReviewForSocial = (platform: string) => {
    const text = buildReviewShareText();
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedPlatform(platform);
    setTimeout(() => {
      setCopiedPlatform((cur) => (cur === platform ? null : cur));
    }, 2800);
  };

  if (!isOpen) return null;

  // 4-step customer-friendly progress tracker:
  // Accept Order -> Preparing -> Ready -> Enjoy Meals
  const getStepState = (targetStep: 'Accepted' | 'Preparing' | 'Ready' | 'Completed') => {
    if (!order) return 'upcoming';
    const status = order.status;

    if (status === 'Cancelled') {
      return 'cancelled';
    }

    if (status === 'New') {
      return targetStep === 'Accepted' ? 'current' : 'upcoming';
    }
    if (status === 'Accepted') {
      if (targetStep === 'Accepted') return 'completed';
      if (targetStep === 'Preparing') return 'current';
      return 'upcoming';
    }
    if (status === 'Preparing') {
      if (targetStep === 'Accepted') return 'completed';
      if (targetStep === 'Preparing') return 'current';
      return 'upcoming';
    }
    if (status === 'Ready') {
      if (targetStep === 'Accepted' || targetStep === 'Preparing') return 'completed';
      if (targetStep === 'Ready') return 'current';
      return 'upcoming';
    }
    if (status === 'Completed') {
      return 'completed';
    }
    return 'upcoming';
  };

  const steps = [
    {
      id: 'Accepted',
      title: order?.status === 'Cancelled' ? 'Order Declined' : 'Accept Order',
      desc:
        order?.status === 'Cancelled'
          ? order.cancellationReason
            ? `Declined: "${order.cancellationReason}"`
            : 'Order was declined before kitchen preparation'
          : order?.status === 'New'
          ? order.orderType === 'Takeaway'
            ? 'Takeaway order sent directly to kitchen'
            : order.kitchenConfirmed
            ? 'Confirmed by waiter — chef accepting shortly'
            : 'Waiting for waiter to confirm your order'
          : order?.assignedChefName
          ? `Accepted by ${order.assignedChefName}`
          : 'Order confirmed & accepted',
      icon: order?.status === 'Cancelled' ? XCircle : ChefHat,
      time: order?.declinedAt || order?.acceptedAt || order?.acceptedTime || order?.kitchenConfirmedAt || order?.createdAt,
    },
    {
      id: 'Preparing',
      title: 'Preparing',
      desc:
        order?.status === 'Accepted'
          ? 'Queued in kitchen — starting on the stove shortly'
          : 'Chef is freshly preparing your food',
      icon: Flame,
      time: order?.preparingAt || order?.preparationStartTime,
    },
    {
      id: 'Ready',
      title: 'Ready',
      desc: 'Freshly plated & ready for serving',
      icon: Sparkles,
      time: order?.readyAt || order?.readyTime,
    },
    {
      id: 'Completed',
      title: 'Enjoy Meals',
      desc: 'Served to you. Enjoy your meal!',
      icon: CheckCircle2,
      time: order?.completedAt || order?.servedAt || order?.completedTime,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-stone-950/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="min-h-full w-full flex items-center justify-center p-2.5 sm:p-4 py-4 sm:py-6"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className="bg-white rounded-2xl sm:rounded-3xl max-w-lg w-full border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] sm:max-h-[92vh] my-auto"
          onClick={(e) => e.stopPropagation()}
        >
        {/* Header */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-stone-900 via-stone-800 to-stone-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-2xl bg-amber-500 text-stone-950 flex items-center justify-center font-black">
              <UtensilsCrossed className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-amber-400 font-extrabold text-sm sm:text-base">
                  {order ? `#${order.id}` : 'Order Tracking'}
                </span>
                {order && (
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-stone-800 border border-stone-700 text-stone-300">
                    {order.tableNumber}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-stone-400 mt-0.5">
                FOODY Live Kitchen Progress
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => loadOrder(false)}
              disabled={loading}
              className="p-2 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-stone-300 hover:text-white cursor-pointer transition-colors"
              title="Refresh live status"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-stone-800/80 hover:bg-stone-700 text-stone-300 hover:text-white cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6 flex-1">
          {error ? (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              <p className="font-bold">{error}</p>
              <button
                onClick={() => loadOrder(false)}
                className="mt-2 px-3 py-1 bg-rose-600 text-white rounded-lg font-bold text-[11px]"
              >
                Retry
              </button>
            </div>
          ) : !order ? (
            <div className="py-12 text-center text-stone-400 space-y-2">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-amber-500" />
              <p className="text-xs">Fetching live kitchen status...</p>
            </div>
          ) : (
            <>
              {/* Status Banner */}
              <div
                className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
                  order.status === 'Completed'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                    : order.status === 'Ready'
                    ? 'bg-emerald-500/10 border-emerald-400 text-emerald-900 animate-pulse'
                    : order.status === 'Preparing'
                    ? 'bg-amber-500/10 border-amber-300 text-amber-950'
                    : order.status === 'Accepted'
                    ? 'bg-purple-500/10 border-purple-300 text-purple-950'
                    : order.status === 'Cancelled'
                    ? 'bg-rose-50 border-rose-200 text-rose-900'
                    : 'bg-blue-500/10 border-blue-300 text-blue-950'
                }`}
              >
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider opacity-70 block">
                    Current Order Status
                  </span>
                  <h3 className="text-base sm:text-lg font-black mt-0.5">
                    {order.status === 'New' &&
                      (order.orderType === 'Takeaway'
                        ? 'Takeaway Order — Sent Directly to Kitchen'
                        : order.kitchenConfirmed
                        ? 'Accept Order — Sending to Kitchen'
                        : 'Accept Order — Waiting Confirmation')}
                    {order.status === 'Accepted' && `Order Accepted by ${order.assignedChefName || 'Chef'}`}
                    {order.status === 'Preparing' && 'Preparing Your Meal'}
                    {order.status === 'Ready' && 'Food is Ready!'}
                    {order.status === 'Completed' && 'Enjoy Your Meals!'}
                    {order.status === 'Cancelled' &&
                      (order.declinedByWaiterName ? 'Order Declined by Waiter' : 'Order Declined / Cancelled')}
                  </h3>
                  {order.cancellationReason && (
                    <p className="text-xs text-rose-800 font-semibold mt-1 bg-white/80 border border-rose-200 px-2.5 py-1.5 rounded-xl">
                      Reason: "{order.cancellationReason}"
                      {order.declinedByWaiterName ? ` — ${order.declinedByWaiterName}` : ''}
                    </p>
                  )}
                </div>

                <span className="w-10 h-10 rounded-2xl bg-white border border-stone-200 shadow-2xs flex items-center justify-center shrink-0">
                  {order.status === 'Completed' && <CheckCircle2 className="w-5 h-5 text-emerald-600" />}
                  {order.status === 'Ready' && <Sparkles className="w-5 h-5 text-emerald-600" />}
                  {order.status === 'Preparing' && <Flame className="w-5 h-5 text-amber-600 animate-bounce" />}
                  {order.status === 'Accepted' && <ChefHat className="w-5 h-5 text-purple-600" />}
                  {order.status === 'New' && <Clock className="w-5 h-5 text-blue-600" />}
                  {order.status === 'Cancelled' && <XCircle className="w-5 h-5 text-rose-600" />}
                </span>
              </div>

              {/* Step Progress Tracker */}
              <div className="space-y-4">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-stone-400">
                  Preparation Progress
                </h4>

                <div className="relative pl-6 space-y-6 before:content-[''] before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
                  {steps.map((step) => {
                    const state = getStepState(step.id as any);
                    const Icon = step.icon;
                    return (
                      <div key={step.id} className="relative flex items-start gap-3 text-xs">
                        {/* Circle badge */}
                        <div
                          className={`absolute -left-6 w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] transition-all ${
                            state === 'completed'
                              ? 'bg-emerald-500 text-white ring-4 ring-emerald-100'
                              : state === 'current'
                              ? 'bg-amber-500 text-stone-950 ring-4 ring-amber-100 animate-pulse'
                              : state === 'cancelled'
                              ? 'bg-rose-500 text-white ring-4 ring-rose-100'
                              : 'bg-stone-200 text-stone-400'
                          }`}
                        >
                          {state === 'completed' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : state === 'cancelled' ? (
                            <XCircle className="w-3.5 h-3.5" />
                          ) : (
                            <span className="w-1.5 h-1.5 rounded-full bg-current" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span
                              className={`font-bold ${
                                state === 'current'
                                  ? 'text-stone-950 font-black'
                                  : state === 'completed'
                                  ? 'text-stone-800'
                                  : 'text-stone-400'
                              }`}
                            >
                              {step.title}
                            </span>
                            {step.time && (
                              <span className="text-[10px] font-mono text-stone-400">
                                {new Date(step.time).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-[11px] mt-0.5 ${
                              state === 'current'
                                ? 'text-amber-800 font-medium'
                                : state === 'completed'
                                ? 'text-stone-500'
                                : 'text-stone-400'
                            }`}
                          >
                            {step.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Completed Notice & Post-Meal Feedback + Social Reviews (FB / IG / Google) */}
              {order.status === 'Completed' && (
                <div className="space-y-3">
                  <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-emerald-800 text-sm">
                        <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        <span>Order Served & Completed — Enjoy Your Meal!</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          order.paymentStatus === 'paid'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-100 text-amber-900 border border-amber-300'
                        }`}
                      >
                        {order.paymentStatus === 'paid' ? 'Paid' : 'Awaiting Payment'}
                      </span>
                    </div>
                    <p className="text-emerald-700 leading-relaxed text-[11px]">
                      {order.orderType === 'Dine In' && order.paymentStatus !== 'paid'
                        ? 'No need to refresh this page — rate your meal below and share on Facebook, Instagram, or Google. Your session will reset automatically after payment.'
                        : 'Thank you for dining with us! Your official itemized bill is ready below.'}
                    </p>
                  </div>

                  {/* Customer Feedback & Social Share Card */}
                  <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-display font-bold text-sm text-stone-900 flex items-center gap-1.5">
                          <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
                          <span>How Was Your Meal? Share Feedback</span>
                        </h4>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          Leave a quick rating and share your review on Facebook, Instagram, or Google.
                        </p>
                      </div>
                      {order.feedback && (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                          Submitted
                        </span>
                      )}
                    </div>

                    {order.feedback ? (
                      <div className="p-3 rounded-xl bg-white border border-amber-200 space-y-2 text-xs">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-4 h-4 ${
                                star <= (order.feedback?.rating || 0)
                                  ? 'text-amber-500 fill-amber-500'
                                  : 'text-stone-300'
                              }`}
                            />
                          ))}
                          <span className="ml-1.5 font-bold text-stone-800">
                            {order.feedback.rating} / 5
                          </span>
                        </div>
                        {order.feedback.tags && order.feedback.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {order.feedback.tags.map((t) => (
                              <span
                                key={t}
                                className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[10px] font-semibold"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                        {order.feedback.comment && (
                          <p className="text-stone-700 italic text-xs">"{order.feedback.comment}"</p>
                        )}
                      </div>
                    ) : (
                      <form onSubmit={handleFeedbackSubmit} className="space-y-3">
                        {feedbackError && (
                          <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px]">
                            {feedbackError}
                          </div>
                        )}

                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => {
                            const active = (hoverRating || rating) >= star;
                            return (
                              <button
                                key={star}
                                type="button"
                                onMouseEnter={() => setHoverRating(star)}
                                onMouseLeave={() => setHoverRating(0)}
                                onClick={() => setRating(star)}
                                aria-label={`Rate ${star} stars`}
                                className="p-1 rounded-lg hover:scale-110 transition-transform cursor-pointer"
                              >
                                <Star
                                  className={`w-6 h-6 transition-colors ${
                                    active
                                      ? 'text-amber-500 fill-amber-500'
                                      : 'text-stone-300'
                                  }`}
                                />
                              </button>
                            );
                          })}
                          <span className="ml-2 text-xs font-bold text-stone-700">
                            {rating === 5
                              ? 'Excellent!'
                              : rating === 4
                              ? 'Great'
                              : rating === 3
                              ? 'Good'
                              : rating === 2
                              ? 'Fair'
                              : 'Needs Improvement'}
                          </span>
                        </div>

                        <div className="flex flex-wrap gap-1.5">
                          {FEEDBACK_TAGS.map((tag) => {
                            const isSelected = selectedTags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => toggleFeedbackTag(tag)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                                  isSelected
                                    ? 'bg-amber-500 text-stone-950 border-amber-500'
                                    : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-50'
                                }`}
                              >
                                {tag}
                              </button>
                            );
                          })}
                        </div>

                        <textarea
                          rows={2}
                          value={comment}
                          onChange={(e) => setComment(e.target.value)}
                          placeholder="Tell us what you loved or any suggestions (optional)..."
                          className="w-full px-3 py-2 rounded-xl bg-white border border-stone-200 text-xs text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-amber-500"
                        />

                        <button
                          type="submit"
                          disabled={submittingFeedback}
                          className="w-full py-2 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{submittingFeedback ? 'Saving Feedback...' : 'Submit Feedback'}</span>
                        </button>
                      </form>
                    )}

                    {/* Direct Links to Facebook, Instagram, and Google Reviews */}
                    <div className="pt-2 border-t border-amber-200/80 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-stone-600">
                        <span className="font-bold flex items-center gap-1 text-stone-800">
                          <Share2 className="w-3.5 h-3.5 text-amber-700" />
                          <span>Post Review on:</span>
                        </span>
                        {copiedPlatform ? (
                          <span className="text-emerald-700 font-bold flex items-center gap-1">
                            <Check className="w-3 h-3" />
                            Copied review text for {copiedPlatform}!
                          </span>
                        ) : (
                          <span className="text-[10px] text-stone-500">Tap to copy review & open</span>
                        )}
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <a
                          href={settings?.facebookUrl || 'https://www.facebook.com'}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleCopyReviewForSocial('Facebook')}
                          className="py-2 px-2.5 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
                        >
                          <span>Facebook</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>

                        <a
                          href={settings?.instagramUrl || 'https://www.instagram.com'}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleCopyReviewForSocial('Instagram')}
                          className="py-2 px-2.5 rounded-xl bg-gradient-to-r from-[#833AB4] via-[#E1306C] to-[#F77737] hover:opacity-95 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-opacity"
                        >
                          <span>Instagram</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>

                        <a
                          href={
                            settings?.googleReviewUrl ||
                            `https://www.google.com/search?q=${encodeURIComponent(
                              `${settings?.restaurantName || 'FOODY'} Restaurant reviews`
                            )}`
                          }
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => handleCopyReviewForSocial('Google')}
                          className="py-2 px-2.5 rounded-xl bg-stone-900 hover:bg-stone-800 text-amber-300 font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs transition-colors"
                        >
                          <span>Google</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleCopyReviewForSocial('Clipboard')}
                        className="w-full py-1.5 px-3 rounded-lg bg-white hover:bg-stone-50 border border-stone-200 text-stone-600 text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {copiedPlatform === 'Clipboard' ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span className="text-emerald-700">Review text copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy review text</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Order Items & Customizations Summary */}
              <div className="bg-stone-50 rounded-2xl border border-stone-200 p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                  <span className="text-xs font-bold text-stone-800 uppercase tracking-wider text-[11px]">Itemized Bill Details</span>
                  <span className="text-xs font-mono font-bold text-amber-800">
                    Total: {currency} {order.totalAmount.toLocaleString('en-US')}
                  </span>
                </div>

                <div className="space-y-2.5 divide-y divide-stone-200/60">
                  {order.items.map((it, idx) => {
                    const unitPrice = it.unitPrice || it.price;
                    const lineTotal = it.lineTotal || it.subtotal;
                    return (
                      <div key={idx} className={idx > 0 ? 'pt-2.5' : ''}>
                        <div className="flex justify-between items-start text-xs">
                          <div>
                            <span className="font-bold text-stone-900">
                              {it.name}
                            </span>
                            <span className="text-stone-500 font-mono ml-2">× {it.quantity}</span>
                          </div>
                          <span className="font-mono font-bold text-stone-900">
                            {currency} {lineTotal.toLocaleString('en-US')}
                          </span>
                        </div>

                        {/* Customization Details & Unit breakdown */}
                        <div className="mt-1 bg-white rounded-lg p-2 border border-stone-200/70 text-[10.5px] space-y-0.5">
                          <div className="flex justify-between text-stone-500">
                            <span>Base: {currency} {it.price.toLocaleString('en-US')}</span>
                            <span>Unit: {currency} {unitPrice.toLocaleString('en-US')}</span>
                          </div>

                          {it.selectedCustomizations && it.selectedCustomizations.length > 0 && (
                            <div className="pt-1 border-t border-stone-100 space-y-0.5">
                              {it.selectedCustomizations.map((g, gi) => (
                                <div key={gi} className="text-stone-700">
                                  <span className="font-semibold text-stone-800">{g.groupName}: </span>
                                  {g.selectedOptions.map((o) => (
                                    <span key={o.optionId} className="mr-1.5">
                                      {o.name}
                                      {o.priceDelta > 0 && (
                                        <span className="text-amber-700 font-semibold ml-0.5 font-mono">
                                          (+{currency} {o.priceDelta})
                                        </span>
                                      )}
                                    </span>
                                  ))}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {it.specialInstructions && (
                          <p className="text-[10px] text-amber-800 italic mt-1 bg-amber-50/70 p-1 rounded">
                            Note: "{it.specialInstructions}"
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Subtotal & Final Summary */}
                <div className="pt-2.5 border-t border-stone-200 space-y-1 text-xs text-stone-600">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-mono">{currency} {order.totalAmount.toLocaleString('en-US')}</span>
                  </div>
                  <div className="flex justify-between text-stone-500 text-[11px]">
                    <span>Taxes & Service</span>
                    <span className="font-mono">{currency} 0</span>
                  </div>
                  <div className="flex justify-between font-bold text-stone-900 pt-1 border-t border-stone-200 text-sm">
                    <span>Final Total</span>
                    <span className="font-mono text-amber-700">{currency} {order.totalAmount.toLocaleString('en-US')}</span>
                  </div>
                </div>

                {order.orderNotes && (
                  <div className="pt-2 border-t border-stone-200 text-[11px] text-stone-600">
                    <span className="font-bold text-stone-700">Customer Note: </span>
                    <span className="italic">"{order.orderNotes}"</span>
                  </div>
                )}
              </div>

              {/* Table & Security Notice */}
              <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-300 text-stone-700 text-[11px] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Table: <strong>{order.tableNumber}</strong> · Customer: <strong>{order.customerName}</strong> ({order.customerPhone})
                </span>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-stone-200 bg-stone-50 flex items-center justify-between">
          <span className="text-[11px] text-stone-500 font-mono">
            {order ? `Token: ${order.trackingToken?.slice(0, 10)}...` : ''}
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs cursor-pointer transition-colors"
          >
            Close & Back to Menu
          </button>
        </div>
      </div>
    </div>
  </div>
  );
};
