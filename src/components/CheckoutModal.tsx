import React, { useState, useEffect } from 'react';
import {
  X,
  Lock,
  CheckCircle2,
  AlertCircle,
  ShoppingBag,
  Send,
  ArrowLeft,
  UtensilsCrossed,
  Sparkles,
  Award,
  Banknote,
  CreditCard,
  Building,
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { createOrder, fetchCustomerPortal } from '../api/client';
import { Order, RestaurantSettings, RestaurantTable, LoyaltyAccount, PaymentMethod } from '../types/foody';

interface CheckoutModalProps {
  onOrderSuccess: (order: Order, trackingToken?: string) => void;
  onCustomerPhoneEntered?: (phone: string) => void;
  settings?: RestaurantSettings;
  tables?: RestaurantTable[];
}

export const CheckoutModal: React.FC<CheckoutModalProps> = ({
  onOrderSuccess,
  onCustomerPhoneEntered,
  settings,
  tables = [],
}) => {
  const {
    items,
    isCheckoutOpen,
    setIsCheckoutOpen,
    tableNumber,
    tableToken,
    tableSessionToken,
    isTableLocked,
    consumeTableSession,
    cartTotal,
    clearCart,
  } = useCart();

  const brandName = settings?.restaurantName || 'FOODY';
  const currency = settings?.currency || 'Rs.';
  const whatsappNumber = settings?.whatsappInternational || settings?.whatsappNumber || '+94 72 804 4969';
  const currencyCode = settings?.currencyCode || 'LKR';

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [isConfirmed, setIsConfirmed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Loyalty rewards state
  const [loyaltyAccount, setLoyaltyAccount] = useState<LoyaltyAccount | null>(null);
  const [loyaltyLoading, setLoyaltyLoading] = useState(false);
  const [applyLoyaltyDiscount, setApplyLoyaltyDiscount] = useState(false);
  const [redeemPointsInput, setRedeemPointsInput] = useState<number>(0);

  // Validate Sri Lankan phone number format
  // Sri Lankan numbers: 07XXXXXXXX (10 digits) or +947XXXXXXXX (12 chars) or 7XXXXXXXX (9 digits)
  const validatePhone = (phone: string): boolean => {
    const cleaned = phone.replace(/[\s\-]/g, '');
    const slRegex = /^(?:0|\+?94)?[1-9]\d{8}$/;
    return slRegex.test(cleaned);
  };

  // Privacy: Do NOT pre-fill another customer's phone number or loyalty points on open.
  // Loyalty points are only looked up after the customer enters their own mobile number.

  // Lookup loyalty profile when phone is entered
  useEffect(() => {
    const trimmed = customerPhone.trim();
    if (!trimmed || trimmed.length < 9) {
      setLoyaltyAccount(null);
      setApplyLoyaltyDiscount(false);
      return;
    }

    let isMounted = true;
    setLoyaltyLoading(true);

    const timer = setTimeout(() => {
      if (validatePhone(trimmed)) {
        try {
          sessionStorage.setItem('foody_my_order_phone', trimmed);
        } catch {}
        onCustomerPhoneEntered?.(trimmed);
      }
      fetchCustomerPortal(trimmed)
        .then((data) => {
          if (isMounted && data?.loyalty) {
            setLoyaltyAccount(data.loyalty);
            // Default redeem points to max usable up to cart total
            const maxUsable = Math.min(data.loyalty.pointsBalance || 0, cartTotal);
            setRedeemPointsInput(maxUsable);
          }
        })
        .catch(() => {
          if (isMounted) {
            setLoyaltyAccount(null);
          }
        })
        .finally(() => {
          if (isMounted) setLoyaltyLoading(false);
        });
    }, 400);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [customerPhone, cartTotal]);

  // Calculations for loyalty discount: 1 point = Rs. 1 discount
  const availablePoints = loyaltyAccount?.pointsBalance || 0;
  const maxRedeemablePoints = Math.min(availablePoints, cartTotal);
  const effectiveRedeemedPoints = applyLoyaltyDiscount
    ? Math.max(0, Math.min(redeemPointsInput, maxRedeemablePoints))
    : 0;
  const loyaltyDiscount = effectiveRedeemedPoints;
  const finalPayableTotal = Math.max(0, cartTotal - loyaltyDiscount);
  const pointsToEarn = Math.max(1, Math.floor(finalPayableTotal / 100));

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedName = customerName.trim();
    const trimmedPhone = customerPhone.trim();

    if (!trimmedName) {
      setErrorMsg('Please enter your Customer Name.');
      return;
    }
    if (!trimmedPhone) {
      setErrorMsg('Please enter your Mobile Phone Number.');
      return;
    }
    if (!validatePhone(trimmedPhone)) {
      setErrorMsg('Please enter a valid mobile number (e.g. 0771234567 or +94728044969).');
      return;
    }
    if (!isConfirmed) {
      setErrorMsg('Please confirm that your order details are correct.');
      return;
    }
    if (items.length === 0) {
      setErrorMsg('Your cart is empty. Please select food items before placing an order.');
      return;
    }

    setIsSubmitting(true);

    const isTakeaway = !isTableLocked || tableNumber.toLowerCase().includes('takeaway');

    try {
      const formattedTable = isTakeaway
        ? 'Takeaway / Pickup'
        : `Table ${tableNumber.replace(/[^0-9]/g, '').padStart(2, '0')}`;

      const orderPayload = {
        customerName: trimmedName,
        customerPhone: trimmedPhone,
        tableNumber: formattedTable,
        tableToken: isTableLocked ? tableToken : '',
        sessionToken: !isTakeaway && isTableLocked ? tableSessionToken : undefined,
        clientCalculatedTotal: finalPayableTotal,
        redeemedLoyaltyPoints: effectiveRedeemedPoints,
        discount: loyaltyDiscount,
        paymentMethod: paymentMethod,
        items: items.map((i) => ({
          foodId: i.foodItem.id,
          quantity: i.quantity,
          selectedCustomizations: i.selectedCustomizations,
          specialInstructions: i.specialInstructions,
        })),
        orderNotes: orderNotes.trim() || undefined,
      };

      const result = await createOrder(orderPayload);

      // Remember customer's entered phone number so My Orders opens directly with their order list
      try {
        sessionStorage.setItem('foody_my_order_phone', trimmedPhone);
      } catch {}
      onCustomerPhoneEntered?.(trimmedPhone);

      // Keep the table QR session active until the guest's order is paid (no refresh required between ordering and payment)
      clearCart();
      setCustomerName('');
      setCustomerPhone('');
      setOrderNotes('');
      setIsConfirmed(false);
      setLoyaltyAccount(null);
      setApplyLoyaltyDiscount(false);
      setIsCheckoutOpen(false);

      // Trigger direct live tracking flow
      const token = (result as any).trackingToken || result.order.trackingToken;
      onOrderSuccess(result.order, token);
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (
        !isTakeaway &&
        (msg.toLowerCase().includes('already been used') ||
          msg.toLowerCase().includes('scan the qr'))
      ) {
        consumeTableSession();
      }
      setErrorMsg(msg || 'Failed to submit order. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Safe early return placed after all hooks
  if (!isCheckoutOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-stone-900/60 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsCheckoutOpen(false);
      }}
    >
      <div
        className="min-h-full w-full flex items-start sm:items-center justify-center p-2.5 sm:p-4 py-4 sm:py-8"
        onClick={(e) => {
          if (e.target === e.currentTarget) setIsCheckoutOpen(false);
        }}
      >
        <div
          className="relative w-full max-w-xl bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-stone-200 overflow-hidden my-auto flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header - Sticky so Table / Close is always accessible on mobile */}
          <div className="sticky top-0 z-20 px-4 py-3.5 sm:px-6 sm:py-4 border-b border-stone-200/90 flex items-center justify-between bg-white/95 backdrop-blur-md">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-base sm:text-xl font-bold text-stone-900">
                  Checkout & Bill Review
                </h2>
                <p className="text-[11px] sm:text-xs text-stone-500 line-clamp-1">
                  Direct kitchen dispatch ·{' '}
                  {isTableLocked
                    ? `Table ${tableNumber} (Dine In)`
                    : 'Takeaway / Counter Pickup'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsCheckoutOpen(false)}
              className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors shrink-0 cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content & Form */}
          <form onSubmit={handlePlaceOrder} className="p-4 sm:p-6 space-y-4 sm:space-y-5">
          
          {errorMsg && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Dining Option: QR Table for scanners, Takeaway Only for web visitors */}
          {isTableLocked ? (
            <div className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-500/10 border border-amber-200 text-stone-900">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center font-bold">
                  <UtensilsCrossed className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase text-amber-800 tracking-wider">
                    QR Verified Dining Table
                  </span>
                  <p className="font-display text-base font-black text-stone-900">
                    Table {tableNumber} (Dine In)
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/80 border border-amber-200 text-[11px] font-medium text-stone-600">
                <Lock className="w-3 h-3 text-amber-600" />
                <span>QR Verified</span>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-stone-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold shadow-xs">
                    <ShoppingBag className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[11px] font-semibold uppercase text-emerald-800 tracking-wider">
                      Online Order Type
                    </span>
                    <p className="font-display text-base font-black text-stone-900">
                      Takeaway / Counter Pickup
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/90 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Takeaway Only</span>
                </div>
              </div>
              <p className="text-[11px] text-stone-600 leading-relaxed pt-1 border-t border-emerald-200/60">
                ℹ️ <strong>Dine-in table service</strong> is enabled by scanning the QR code on your dining table. Online website orders are prepared fresh for takeaway / counter pickup.
              </p>
            </div>
          )}

          {/* Customer Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="customerName" className="block text-xs font-bold text-stone-700 mb-1.5">
                Customer Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="customerName"
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Siva"
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all"
              />
            </div>

            <div>
              <label htmlFor="customerPhone" className="block text-xs font-bold text-stone-700 mb-1.5">
                Mobile Phone Number <span className="text-rose-500">*</span>
              </label>
              <input
                id="customerPhone"
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="e.g. 0771234567"
                className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all"
              />
              <p className="text-[10px] text-stone-400 mt-1">Used to send your final bill via WhatsApp after dining.</p>
            </div>
          </div>

          {/* Loyalty Rewards Card & Instant Discount Redemption */}
          {customerPhone.trim().length >= 9 && (
            <div className="p-3.5 sm:p-4 rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-500/10 via-amber-500/5 to-transparent space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center font-bold shadow-xs">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-stone-900">FOODY Loyalty Rewards</span>
                      {loyaltyAccount?.tier && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300">
                          {loyaltyAccount.tier} Member
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-600">
                      {loyaltyLoading
                        ? 'Checking loyalty rewards balance...'
                        : availablePoints > 0
                        ? `${availablePoints.toLocaleString()} points available (1 pt = ${currency} 1 discount)`
                        : `Earn 1 point per ${currency} 100 spent on paid orders!`}
                    </p>
                  </div>
                </div>

                {availablePoints > 0 && !loyaltyLoading && (
                  <span className="font-display font-black text-sm sm:text-base text-amber-700">
                    {availablePoints.toLocaleString()} pts
                  </span>
                )}
              </div>

              {availablePoints > 0 ? (
                <div className="pt-2 border-t border-amber-200/60 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={applyLoyaltyDiscount}
                        onChange={(e) => setApplyLoyaltyDiscount(e.target.checked)}
                        className="w-4 h-4 text-amber-600 rounded border-stone-300 focus:ring-amber-500 cursor-pointer"
                      />
                      <span className="text-xs font-bold text-stone-800">
                        Redeem points for instant discount
                      </span>
                    </label>
                    {applyLoyaltyDiscount && (
                      <span className="text-xs font-bold font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        -{currency} {effectiveRedeemedPoints.toLocaleString()} OFF
                      </span>
                    )}
                  </div>

                  {applyLoyaltyDiscount && (
                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs bg-white/80 p-2.5 rounded-xl border border-amber-200">
                      <span className="text-stone-600 shrink-0">Points to redeem:</span>
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="number"
                          min={1}
                          max={maxRedeemablePoints}
                          value={redeemPointsInput || ''}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            setRedeemPointsInput(isNaN(val) ? 0 : Math.min(maxRedeemablePoints, Math.max(0, val)));
                          }}
                          className="w-24 px-2 py-1 border border-stone-300 rounded-lg text-xs font-mono font-bold text-stone-900 text-center bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setRedeemPointsInput(maxRedeemablePoints)}
                          className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px] transition-colors cursor-pointer"
                        >
                          Use Max ({maxRedeemablePoints} pts)
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between pt-1 border-t border-amber-200/40 text-[11px] text-amber-800">
                  <span>✨ Order now & earn rewards</span>
                  <span className="font-bold font-mono">+{pointsToEarn} pts upon payment</span>
                </div>
              )}
            </div>
          )}

          {/* Optional Special Kitchen Instructions */}
          <div>
            <label htmlFor="orderNotes" className="block text-xs font-bold text-stone-700 mb-1.5">
              General Order Instructions (Optional)
            </label>
            <input
              id="orderNotes"
              type="text"
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              placeholder="e.g. Please bring water glasses, separate bills"
              className="w-full px-3.5 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-base sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all"
            />
          </div>

          {/* Itemized Order & Final Bill Breakdown */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-stone-800 pb-2 border-b border-stone-200">
              <span className="uppercase tracking-wider text-[11px] text-stone-500">Itemized Bill Breakdown</span>
              <span className="text-stone-500 text-[11px]">{items.length} {items.length === 1 ? 'Dish' : 'Dishes'}</span>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-3 pr-1 divide-y divide-stone-200/60">
              {items.map((cartItem, idx) => {
                const basePrice = cartItem.foodItem.price;
                const unitPrice = cartItem.unitPrice || basePrice;
                const lineTotal = cartItem.itemSubtotal || unitPrice * cartItem.quantity;

                return (
                  <div key={cartItem.cartItemId} className={`space-y-1.5 ${idx > 0 ? 'pt-3' : ''}`}>
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="text-xs font-bold text-stone-900">{cartItem.foodItem.name}</span>
                        <span className="text-stone-500 text-xs font-semibold ml-2">× {cartItem.quantity}</span>
                      </div>
                      <span className="text-xs font-bold font-mono text-stone-900">
                        {currency} {lineTotal.toLocaleString('en-US')}
                      </span>
                    </div>

                    <div className="bg-white rounded-lg p-2.5 border border-stone-200/80 text-[11px] space-y-1">
                      <div className="flex justify-between text-stone-600">
                        <span>Base Price:</span>
                        <span className="font-mono">{currency} {basePrice.toLocaleString('en-US')}</span>
                      </div>

                      {cartItem.selectedCustomizations && cartItem.selectedCustomizations.length > 0 && (
                        <div className="space-y-0.5 pt-1 border-t border-stone-100">
                          {cartItem.selectedCustomizations.map((grp) => (
                            <div key={grp.groupId} className="space-y-0.5">
                              {grp.selectedOptions.map((opt) => (
                                <div key={opt.optionId} className="flex justify-between text-stone-700">
                                  <span>+ {opt.name}</span>
                                  {opt.priceDelta > 0 ? (
                                    <span className="font-mono text-amber-700 font-semibold">
                                      +{currency} {opt.priceDelta.toLocaleString('en-US')}
                                    </span>
                                  ) : (
                                    <span className="font-mono text-stone-400">Free</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="flex justify-between pt-1 border-t border-stone-100 font-medium text-stone-800">
                        <span>Unit Price ({currency} {basePrice} + extras):</span>
                        <span className="font-mono text-amber-800 font-bold">{currency} {unitPrice.toLocaleString('en-US')}</span>
                      </div>

                      <div className="flex justify-between text-stone-600">
                        <span>Quantity:</span>
                        <span>{cartItem.quantity}</span>
                      </div>

                      <div className="flex justify-between pt-1 border-t border-stone-200 font-bold text-stone-900">
                        <span>Line Total:</span>
                        <span className="font-mono">{currency} {lineTotal.toLocaleString('en-US')}</span>
                      </div>
                    </div>

                    {cartItem.specialInstructions && (
                      <p className="text-[10.5px] text-amber-800 italic bg-amber-50/60 p-1 rounded border border-amber-200/40">
                        Note: "{cartItem.specialInstructions}"
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Subtotal, Taxes, Service Charges, Discounts, Final Total */}
            <div className="pt-3 border-t border-stone-200 space-y-1.5 text-xs text-stone-600">
              <div className="flex justify-between">
                <span>Order Subtotal</span>
                <span className="font-mono font-semibold text-stone-900">{currency} {cartTotal.toLocaleString('en-US')}</span>
              </div>
              <div className="flex justify-between text-stone-500">
                <span>Applicable Taxes</span>
                <span className="font-mono">{currency} 0</span>
              </div>
              <div className="flex justify-between text-stone-500">
                <span>Service Charges</span>
                <span className="font-mono">{currency} 0</span>
              </div>
              {loyaltyDiscount > 0 ? (
                <div className="flex justify-between text-emerald-700 font-bold bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                    Loyalty Discount ({effectiveRedeemedPoints} pts)
                  </span>
                  <span className="font-mono">-{currency} {loyaltyDiscount.toLocaleString('en-US')}</span>
                </div>
              ) : (
                <div className="flex justify-between text-stone-500">
                  <span>Discounts</span>
                  <span className="font-mono">{currency} 0</span>
                </div>
              )}

              <div className="pt-2 border-t border-stone-200 flex items-baseline justify-between">
                <div>
                  <span className="font-display text-base font-black text-stone-900">Final Payable Amount</span>
                  <p className="text-[10px] text-stone-400">All paid extras included · Guaranteed accurate</p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-semibold text-stone-500 mr-1">{currency}</span>
                  <span className="font-display text-2xl font-black text-amber-600 tabular-nums">
                    {finalPayableTotal.toLocaleString('en-US')}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-1.5 text-[11px] font-semibold text-amber-700 pt-1">
                <Award className="w-3.5 h-3.5" />
                <span>Earn +{pointsToEarn} loyalty points on bill settlement</span>
              </div>
            </div>
          </div>

          {/* Payment Method Selector (Cash, Card, Bank Transfer) */}
          <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between pb-1.5 border-b border-stone-200">
              <label className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
                <Banknote className="w-4 h-4 text-amber-600" />
                <span>Payment Method</span>
              </label>
              <span className="text-[11px] font-semibold text-stone-500">Choose how to pay</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {/* Cash Option */}
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  paymentMethod === 'cash'
                    ? 'bg-amber-500/10 border-amber-500 ring-2 ring-amber-400 text-stone-900 shadow-xs'
                    : 'bg-white border-stone-200 text-stone-600 hover:border-amber-300 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                    paymentMethod === 'cash' ? 'bg-amber-500 text-stone-950' : 'bg-stone-100 text-stone-600'
                  }`}>
                    <Banknote className="w-4 h-4" />
                  </div>
                  {paymentMethod === 'cash' && (
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                  )}
                </div>
                <div>
                  <p className="font-display font-black text-xs text-stone-900">Cash Payment</p>
                  <p className="text-[10.5px] text-stone-500 leading-tight mt-0.5">
                    Pay at counter or on food delivery
                  </p>
                </div>
              </button>

              {/* Card Option */}
              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'bg-amber-500/10 border-amber-500 ring-2 ring-amber-400 text-stone-900 shadow-xs'
                    : 'bg-white border-stone-200 text-stone-600 hover:border-amber-300 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                    paymentMethod === 'card' ? 'bg-blue-600 text-white' : 'bg-stone-100 text-stone-600'
                  }`}>
                    <CreditCard className="w-4 h-4" />
                  </div>
                  {paymentMethod === 'card' && (
                    <span className="w-2 h-2 rounded-full bg-blue-600" />
                  )}
                </div>
                <div>
                  <p className="font-display font-black text-xs text-stone-900">Credit / Debit Card</p>
                  <p className="text-[10.5px] text-stone-500 leading-tight mt-0.5">
                    POS machine at table or counter
                  </p>
                </div>
              </button>

              {/* Bank Transfer Option */}
              <button
                type="button"
                onClick={() => setPaymentMethod('bank_transfer')}
                className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all cursor-pointer ${
                  paymentMethod === 'bank_transfer'
                    ? 'bg-amber-500/10 border-amber-500 ring-2 ring-amber-400 text-stone-900 shadow-xs'
                    : 'bg-white border-stone-200 text-stone-600 hover:border-amber-300 hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold ${
                    paymentMethod === 'bank_transfer' ? 'bg-purple-600 text-white' : 'bg-stone-100 text-stone-600'
                  }`}>
                    <Building className="w-4 h-4" />
                  </div>
                  {paymentMethod === 'bank_transfer' && (
                    <span className="w-2 h-2 rounded-full bg-purple-600" />
                  )}
                </div>
                <div>
                  <p className="font-display font-black text-xs text-stone-900">Bank Transfer</p>
                  <p className="text-[10.5px] text-stone-500 leading-tight mt-0.5">
                    Online transfer / Deposit slip
                  </p>
                </div>
              </button>
            </div>

            {/* Bank Transfer Details Box when chosen */}
            {paymentMethod === 'bank_transfer' && (
              <div className="bg-white p-3.5 rounded-xl border border-purple-200 text-xs space-y-2 animate-in fade-in duration-150">
                <div className="flex items-center justify-between border-b border-purple-100 pb-1.5">
                  <span className="font-bold text-purple-950 flex items-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-purple-600" />
                    Restaurant Bank Account Details
                  </span>
                  <span className="text-[10px] bg-purple-100 text-purple-800 font-bold px-2 py-0.5 rounded-full">
                    Online / ATM
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-stone-700 text-[11px]">
                  <div>
                    <span className="text-stone-400 block text-[10px]">Bank:</span>
                    <span className="font-bold text-stone-900">Commercial Bank of Ceylon</span>
                  </div>
                  <div>
                    <span className="text-stone-400 block text-[10px]">Branch:</span>
                    <span className="font-bold text-stone-900">Colombo Main Branch</span>
                  </div>
                  <div>
                    <span className="text-stone-400 block text-[10px]">Account Name:</span>
                    <span className="font-bold text-stone-900">{brandName} Restaurant Pvt Ltd</span>
                  </div>
                  <div>
                    <span className="text-stone-400 block text-[10px]">Account Number:</span>
                    <span className="font-mono font-bold text-purple-900">1000 4829 5510</span>
                  </div>
                </div>
                <p className="text-[10.5px] text-stone-500 italic pt-1 border-t border-purple-100">
                  Tip: Please keep transfer receipt ready or send slip to WhatsApp <strong>{whatsappNumber}</strong>.
                </p>
              </div>
            )}
          </div>

          {/* Confirmation Checkbox */}
          <div className="flex items-start gap-3 p-3.5 rounded-2xl bg-stone-50 border border-stone-200">
            <input
              id="confirmDetails"
              type="checkbox"
              checked={isConfirmed}
              onChange={(e) => setIsConfirmed(e.target.checked)}
              className="mt-0.5 w-4 h-4 text-amber-600 rounded border-stone-300 focus:ring-amber-500 cursor-pointer"
            />
            <label htmlFor="confirmDetails" className="text-xs text-stone-700 leading-relaxed cursor-pointer select-none">
              <strong className="text-stone-900">
                {isTableLocked
                  ? `I confirm that my order details for Table ${tableNumber} (Dine In) are correct.`
                  : 'I confirm that my order details for Takeaway / Counter Pickup are correct.'}
              </strong>{' '}
              Paying via <strong>{paymentMethod === 'cash' ? 'Cash' : paymentMethod === 'card' ? 'Card' : 'Bank Transfer'}</strong>. Send my order to our waiter and {brandName} kitchen for confirmation and preparation.
            </label>
          </div>

          {/* Action Buttons */}
          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => setIsCheckoutOpen(false)}
              className="sm:w-1/3 py-3 px-4 rounded-xl border border-stone-200 text-stone-700 text-xs sm:text-sm font-semibold hover:bg-stone-50 transition-colors"
            >
              Back to Menu
            </button>

            <button
              type="submit"
              disabled={isSubmitting || !isConfirmed}
              className="sm:w-2/3 py-3.5 px-4 rounded-xl bg-amber-500 text-stone-950 text-sm sm:text-base font-bold flex items-center justify-center gap-2 hover:bg-amber-400 active:scale-98 disabled:opacity-50 disabled:cursor-not-allowed shadow-md transition-all cursor-pointer"
            >
              {isSubmitting ? (
                <span>Sending to Kitchen...</span>
              ) : (
                <>
                  <CheckCircle2 className="w-5 h-5 text-stone-950" />
                  <span>Place Order & Track Live</span>
                </>
              )}
            </button>
          </div>

          <p className="text-center text-[11px] text-stone-400 pb-2">
            Real-Time Direct Kitchen Dispatch · Need Help? WhatsApp: <strong>{whatsappNumber}</strong>
          </p>

        </form>

      </div>
    </div>
  </div>
  );
};
