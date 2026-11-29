import React from 'react';
import { X, Trash2, Plus, Minus, ArrowRight, ShoppingBag, UtensilsCrossed, Edit2, Sparkles, MessageSquare } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { FoodVisual } from './FoodVisual';
import { RestaurantSettings } from '../types/foody';

interface CartDrawerProps {
  settings?: RestaurantSettings;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ settings }) => {
  const {
    items,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeFromCart,
    clearCart,
    cartTotal,
    cartCount,
    tableNumber,
    isTableLocked,
    setIsCheckoutOpen,
    openFoodDetails,
  } = useCart();

  const currency = settings?.currency || 'Rs.';
  const whatsappNumber = settings?.whatsappInternational || settings?.whatsappNumber || '+94 72 804 4969';

  if (!isCartOpen) return null;

  const handleProceedToCheckout = () => {
    setIsCartOpen(false);
    setIsCheckoutOpen(true);
  };

  const handleEditItem = (item: any) => {
    setIsCartOpen(false);
    openFoodDetails(item.foodItem, item);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-stone-900/50 backdrop-blur-xs transition-opacity"
        onClick={() => setIsCartOpen(false)}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-6 sm:pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col">
          
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-stone-200 flex items-center justify-between bg-stone-50/70">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-stone-900">Your Food Cart</h2>
                <div className="flex items-center gap-1.5 text-xs text-stone-500">
                  {isTableLocked ? (
                    <UtensilsCrossed className="w-3 h-3 text-amber-500" />
                  ) : (
                    <ShoppingBag className="w-3 h-3 text-emerald-600" />
                  )}
                  <span>
                    {isTableLocked
                      ? `Dine In: Table ${tableNumber}`
                      : 'Takeaway / Pickup'}
                  </span>
                  <span>·</span>
                  <span>{cartCount} {cartCount === 1 ? 'item' : 'items'}</span>
                </div>
              </div>
            </div>

            <button
              onClick={() => setIsCartOpen(false)}
              className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
              aria-label="Close cart"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Item List */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 divide-y divide-stone-100">
            {items.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-stone-400">
                <div className="w-16 h-16 rounded-full bg-stone-100 flex items-center justify-center text-stone-300 mb-3">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <h3 className="font-display text-base font-bold text-stone-700">Your cart is empty</h3>
                <p className="mt-1 text-xs text-stone-500 max-w-xs">
                  Browse our breakfast, lunch, dinner, and ice cream menus to add delicious dishes to your order.
                </p>
                <button
                  onClick={() => setIsCartOpen(false)}
                  className="mt-5 px-5 py-2.5 rounded-xl bg-amber-500 text-stone-950 text-xs font-bold hover:bg-amber-400 transition-all cursor-pointer"
                >
                  Browse Menu
                </button>
              </div>
            ) : (
              items.map((cartItem) => {
                const { cartItemId, foodItem, quantity, selectedCustomizations, specialInstructions, unitPrice, itemSubtotal } = cartItem;
                const pricePerItem = unitPrice || foodItem.price;
                const subtotal = itemSubtotal || pricePerItem * quantity;

                return (
                  <div key={cartItemId} className="py-4 space-y-2.5">
                    <div className="flex gap-3 sm:gap-4 items-start">
                      {/* Thumbnail */}
                      <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 border border-stone-200 bg-stone-100">
                        <FoodVisual
                          imageKeyOrUrl={foodItem.image}
                          name={foodItem.name}
                          className="w-full h-full object-cover"
                          size="sm"
                        />
                      </div>

                      {/* Details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-sm font-bold text-stone-900 truncate">
                            {foodItem.name}
                          </h4>
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleEditItem(cartItem)}
                              className="text-stone-400 hover:text-amber-600 p-1 rounded-lg hover:bg-amber-50 transition-colors"
                              title="Edit item customization"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => removeFromCart(cartItemId)}
                              className="text-stone-400 hover:text-rose-500 p-1 rounded-lg hover:bg-rose-50 transition-colors"
                              title="Remove item"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Detailed Customization & Price Breakdown */}
                        <div className="mt-2 bg-stone-50 rounded-lg p-2 border border-stone-200/70 text-[11px] space-y-1">
                          <div className="flex justify-between text-stone-600">
                            <span>Base Price:</span>
                            <span className="font-mono">{currency} {foodItem.price.toLocaleString('en-US')}</span>
                          </div>

                          {selectedCustomizations && selectedCustomizations.length > 0 && (
                            <div className="space-y-0.5 pt-1 border-t border-stone-200/50">
                              {selectedCustomizations.map((grp) => (
                                <div key={grp.groupId} className="space-y-0.5">
                                  {grp.selectedOptions.map((opt) => (
                                    <div key={opt.optionId} className="flex justify-between items-center text-stone-700">
                                      <span className="truncate pr-2">
                                        • {opt.name}
                                        {opt.priceDelta === 0 && <span className="text-stone-400 text-[10px] ml-1">(Free)</span>}
                                      </span>
                                      {opt.priceDelta > 0 ? (
                                        <span className="font-mono text-amber-700 font-semibold shrink-0">
                                          +{currency} {opt.priceDelta.toLocaleString('en-US')}
                                        </span>
                                      ) : (
                                        <span className="font-mono text-stone-400 text-[10px] shrink-0">Free</span>
                                      )}
                                    </div>
                                  ))}
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex justify-between pt-1 border-t border-stone-200 font-semibold text-stone-900">
                            <span>Unit Price:</span>
                            <span className="font-mono text-amber-800">{currency} {pricePerItem.toLocaleString('en-US')}</span>
                          </div>
                        </div>

                        {/* Special Instructions Note */}
                        {specialInstructions && (
                          <p className="mt-1 text-[11px] text-amber-800 italic bg-amber-50/70 border border-amber-200/60 p-1.5 rounded-lg flex items-center gap-1">
                            <MessageSquare className="w-3 h-3 text-amber-600 shrink-0" />
                            <span className="truncate">"{specialInstructions}"</span>
                          </p>
                        )}

                        {/* Price Row & Stepper */}
                        <div className="flex items-center justify-between mt-2 pt-1 border-t border-stone-100">
                          {/* Stepper */}
                          <div className="flex items-center bg-stone-100 rounded-lg p-0.5 border border-stone-200">
                            <button
                              type="button"
                              onClick={() => updateQuantity(cartItemId, quantity - 1)}
                              className="w-6 h-6 flex items-center justify-center rounded-md bg-white text-stone-700 hover:bg-stone-50 active:scale-95 shadow-2xs transition-all cursor-pointer"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-7 text-center text-xs font-bold text-stone-800 tabular-nums">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(cartItemId, quantity + 1)}
                              className="w-6 h-6 flex items-center justify-center rounded-md bg-white text-stone-700 hover:bg-stone-50 active:scale-95 shadow-2xs transition-all cursor-pointer"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="text-right">
                            <span className="text-xs text-stone-500 block text-[10px]">
                              {quantity} × {currency} {pricePerItem.toLocaleString('en-US')}
                            </span>
                            <span className="text-sm font-black text-stone-900 tabular-nums">
                              Line Total: {currency} {subtotal.toLocaleString('en-US')}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer & Checkout Action */}
          {items.length > 0 && (
            <div className="p-4 sm:p-5 border-t border-stone-200 bg-stone-50/70 space-y-3">
              <div className="space-y-1.5 text-xs text-stone-600">
                <div className="flex items-center justify-between">
                  <span>Order Subtotal</span>
                  <span className="font-semibold text-stone-800 tabular-nums font-mono">
                    {currency} {cartTotal.toLocaleString('en-US')}
                  </span>
                </div>
                <div className="flex items-center justify-between text-stone-500">
                  <span>Taxes (0%)</span>
                  <span className="tabular-nums font-mono">{currency} 0</span>
                </div>
                <div className="flex items-center justify-between text-stone-500">
                  <span>Service Charge (0%)</span>
                  <span className="tabular-nums font-mono">{currency} 0</span>
                </div>
              </div>

              <div className="flex items-baseline justify-between pt-2 border-t border-stone-200">
                <div>
                  <span className="font-display text-base font-bold text-stone-900">Final Total</span>
                  <p className="text-[10px] text-stone-400">All paid extras included</p>
                </div>
                <div className="text-right">
                  <span className="text-xs font-semibold text-stone-500 mr-1">{currency}</span>
                  <span className="font-display text-2xl font-black text-amber-600 tabular-nums">
                    {cartTotal.toLocaleString('en-US')}
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={handleProceedToCheckout}
                  className="w-full py-3.5 px-4 rounded-xl bg-amber-500 text-stone-950 font-bold text-sm sm:text-base flex items-center justify-center gap-2 hover:bg-amber-400 active:scale-98 shadow-md transition-all cursor-pointer"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center justify-between text-[11px] text-stone-400 pt-1">
                <span className="flex items-center gap-1 text-emerald-700 font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
                  Direct Kitchen Dispatch • Real-time Tracking
                </span>
                <button
                  onClick={clearCart}
                  className="text-stone-400 hover:text-rose-600 underline cursor-pointer"
                >
                  Clear cart
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
