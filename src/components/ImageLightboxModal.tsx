import React, { useEffect, useState } from 'react';
import { X, ZoomIn, ShoppingBag, Plus, Minus, Clock, Sparkles, Check } from 'lucide-react';
import { FoodItem } from '../types/foody';
import { FoodVisual } from './FoodVisual';
import { useCart } from '../context/CartContext';

interface ImageLightboxModalProps {
  foodItem: FoodItem | null;
  isOpen: boolean;
  onClose: () => void;
  currency?: string;
}

export const ImageLightboxModal: React.FC<ImageLightboxModalProps> = ({
  foodItem,
  isOpen,
  onClose,
  currency = 'Rs.',
}) => {
  const { addToCart } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [addedAnimation, setAddedAnimation] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);

  // Reset states whenever modal opens for a new food item
  useEffect(() => {
    if (isOpen) {
      setQuantity(1);
      setAddedAnimation(false);
      setIsZoomed(false);
    }
  }, [isOpen, foodItem?.id]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !foodItem) return null;

  const handleIncrement = () => {
    setQuantity((prev) => Math.min(50, prev + 1));
  };

  const handleDecrement = () => {
    setQuantity((prev) => Math.max(1, prev - 1));
  };

  const handleAddToCart = () => {
    if (!foodItem.isAvailable) return;
    addToCart(foodItem, quantity);
    setAddedAnimation(true);
    setTimeout(() => {
      setAddedAnimation(false);
      onClose();
    }, 800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-stone-950/85 backdrop-blur-md overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="lightbox-food-title"
    >
      <div
        className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-stone-200 overflow-hidden my-auto animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Floating Close Button */}
        <button
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-30 p-2 rounded-full bg-stone-900/80 hover:bg-stone-900 text-white backdrop-blur-md transition-all active:scale-90 shadow-md cursor-pointer"
          aria-label="Close enlarged photo"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Big Image Container */}
        <div
          className={`relative w-full bg-stone-950 flex items-center justify-center overflow-hidden cursor-zoom-in ${
            isZoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'
          }`}
          onClick={() => setIsZoomed(!isZoomed)}
          title="Click to zoom image"
        >
          <div
            className={`w-full transition-transform duration-300 ease-out flex items-center justify-center ${
              isZoomed ? 'scale-125' : 'scale-100'
            }`}
          >
            <FoodVisual
              imageKeyOrUrl={foodItem.image}
              name={foodItem.name}
              categoryName={foodItem.categoryName}
              className="w-full h-64 xs:h-72 sm:h-96 object-cover"
            />
          </div>

          {/* Badges in Top Left */}
          <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-1.5 z-20 pointer-events-none">
            {foodItem.badge && (
              <span className="px-2.5 py-1 rounded-full bg-stone-900/90 text-white text-xs font-semibold backdrop-blur-md shadow-sm">
                {foodItem.badge}
              </span>
            )}
            {foodItem.isSpecial && (
              <span className="px-2.5 py-1 rounded-full bg-amber-400 text-stone-950 text-xs font-bold backdrop-blur-md shadow-sm flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-stone-950" />
                <span>Today's Special</span>
              </span>
            )}
            <span className="px-2.5 py-1 rounded-full bg-stone-900/80 text-white text-xs font-medium backdrop-blur-md shadow-sm flex items-center gap-1">
              <Clock className="w-3 h-3 text-amber-400" />
              <span>{foodItem.preparationTimeMinutes || 15} mins prep</span>
            </span>
          </div>

          {/* Zoom hint badge at bottom */}
          <div className="absolute bottom-3 right-3 px-2 py-1 rounded-lg bg-stone-900/70 backdrop-blur-xs text-white/90 text-[10px] font-medium flex items-center gap-1 pointer-events-none">
            <ZoomIn className="w-3 h-3 text-amber-400" />
            <span>{isZoomed ? 'Click to reset' : 'Click to zoom'}</span>
          </div>
        </div>

        {/* Content Body: Title, Description, Price & Order Action */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600 block">
                {foodItem.categoryName}
              </span>
              <h2
                id="lightbox-food-title"
                className="font-display text-xl sm:text-2xl font-black text-stone-900 leading-snug mt-0.5"
              >
                {foodItem.name}
              </h2>
            </div>

            {/* Price display */}
            <div className="flex items-baseline gap-1.5 sm:text-right shrink-0">
              <span className="text-xs font-semibold text-stone-500">Price:</span>
              <span className="text-xl sm:text-2xl font-black text-stone-900 tabular-nums">
                {currency} {foodItem.price.toLocaleString('en-US')}
              </span>
            </div>
          </div>

          {/* Description */}
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            {foodItem.description}
          </p>

          {/* Action Row */}
          {foodItem.isAvailable ? (
            <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
              {/* Quantity Stepper */}
              <div className="flex items-center justify-between w-full sm:w-auto bg-stone-100 rounded-2xl p-1 border border-stone-200">
                <button
                  type="button"
                  onClick={handleDecrement}
                  disabled={quantity <= 1}
                  className="w-9 h-9 flex items-center justify-center rounded-xl text-stone-600 hover:text-stone-950 hover:bg-white active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-bold text-stone-900 tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  className="w-9 h-9 flex items-center justify-center rounded-xl text-stone-600 hover:text-stone-950 hover:bg-white active:scale-95 transition-all"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Add to Cart button */}
              <button
                type="button"
                onClick={handleAddToCart}
                className={`w-full flex-1 py-3 px-5 rounded-2xl font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-md active:scale-98 cursor-pointer ${
                  addedAnimation
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-500 text-stone-950 hover:bg-amber-400 active:bg-amber-600'
                }`}
              >
                {addedAnimation ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Added {quantity} to Cart!</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4 text-stone-950" />
                    <span>
                      Add {quantity > 1 ? `${quantity} items ` : ''}to Cart · Rs.{' '}
                      {(foodItem.price * quantity).toLocaleString('en-US')}
                    </span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="py-3 px-4 rounded-2xl bg-stone-100 text-stone-400 text-center text-xs font-semibold">
              Item currently unavailable
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
