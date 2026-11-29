import React, { useState } from 'react';
import { Plus, Minus, ShoppingBag, Check, Clock, ZoomIn, Sparkles, SlidersHorizontal } from 'lucide-react';
import { FoodItem } from '../types/foody';
import { FoodVisual } from './FoodVisual';
import { useCart } from '../context/CartContext';

interface FoodCardProps {
  foodItem: FoodItem;
  onImageClick?: (foodItem: FoodItem) => void;
  currency?: string;
}

export const FoodCard: React.FC<FoodCardProps> = React.memo(({ foodItem, onImageClick, currency = 'Rs.' }) => {
  const { addToCart, items, openFoodDetails } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [addedAnimation, setAddedAnimation] = useState(false);

  // Check if any customized variants of this item are in cart
  const cartVariants = items.filter((item) => item.foodItem.id === foodItem.id);
  const totalInCart = cartVariants.reduce((sum, item) => sum + item.quantity, 0);

  const hasCustomizations = Boolean(
    foodItem.customizationGroups && foodItem.customizationGroups.length > 0
  );

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    setQuantity((prev) => Math.min(50, prev + 1));
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    setQuantity((prev) => Math.max(1, prev - 1));
  };

  // Click card action
  const handleOpenCustomization = () => {
    if (!foodItem.isAvailable) return;
    openFoodDetails(foodItem);
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!foodItem.isAvailable) return;

    if (hasCustomizations) {
      openFoodDetails(foodItem);
      return;
    }

    addToCart(foodItem, quantity);
    setAddedAnimation(true);
    setTimeout(() => setAddedAnimation(false), 900);
  };

  const handleLightboxClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onImageClick) {
      onImageClick(foodItem);
    }
  };

  return (
    <div
      onClick={handleOpenCustomization}
      className={`group bg-white rounded-2xl sm:rounded-3xl border transition-all duration-200 overflow-hidden p-2.5 sm:p-3.5 shadow-2xs hover:shadow-md flex flex-row gap-2.5 sm:gap-4 items-stretch cursor-pointer select-none ${
        foodItem.isAvailable
          ? 'border-stone-200/90 hover:border-amber-400'
          : 'border-stone-200/60 opacity-75 bg-stone-50/50 cursor-not-allowed'
      }`}
    >
      {/* Left Column: Food Visual Image with Badges */}
      <div
        className="relative w-24 xs:w-28 sm:w-44 shrink-0 rounded-xl sm:rounded-2xl overflow-hidden bg-stone-100 flex flex-col justify-between self-stretch cursor-pointer group/img"
      >
        <FoodVisual
          imageKeyOrUrl={foodItem.image}
          name={foodItem.name}
          categoryName={foodItem.categoryName}
          className="w-full h-full min-h-[120px] sm:min-h-[155px] group-hover/img:scale-105 transition-transform duration-300"
        />

        {/* Unavailable Overlay */}
        {!foodItem.isAvailable ? (
          <div className="absolute inset-0 bg-stone-900/65 backdrop-blur-[1px] flex items-center justify-center p-2 text-center z-10">
            <span className="px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md sm:rounded-lg bg-stone-900 text-stone-100 text-[9px] sm:text-xs font-bold tracking-wide uppercase shadow-sm">
              Unavailable
            </span>
          </div>
        ) : (
          <>
            {/* Top Badges: Black Pill & Special Pill */}
            <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 flex flex-wrap gap-1 pointer-events-none z-10">
              {foodItem.badge ? (
                <span className="px-1.5 py-0.5 rounded-full bg-stone-900/95 text-white text-[8.5px] sm:text-[10.5px] font-semibold tracking-wide shadow-xs">
                  {foodItem.badge}
                </span>
              ) : foodItem.name.toLowerCase().includes('devilled') || foodItem.name.toLowerCase().includes('kottu') ? (
                <span className="px-1.5 py-0.5 rounded-full bg-stone-900/95 text-white text-[8.5px] sm:text-[10.5px] font-semibold tracking-wide shadow-xs">
                  Spicy
                </span>
              ) : null}

              {foodItem.isSpecial && (
                <span className="px-1.5 py-0.5 rounded-full bg-amber-400 text-stone-950 text-[8.5px] sm:text-[10.5px] font-bold tracking-wide shadow-xs">
                  Special
                </span>
              )}
            </div>

            {/* Preparation Time Pill */}
            <div className="absolute bottom-1 left-1.5 sm:bottom-1.5 sm:left-2 flex items-center gap-0.5 sm:gap-1 px-1.5 py-0.5 rounded-full bg-stone-900/80 backdrop-blur-xs text-white text-[8.5px] sm:text-[10px] font-medium z-10 shadow-xs">
              <Clock className="w-2.5 h-2.5 text-amber-400 shrink-0" />
              <span>{foodItem.preparationTimeMinutes || 15}m</span>
            </div>

            {/* Lightbox zoom icon trigger */}
            {onImageClick && (
              <button
                type="button"
                onClick={handleLightboxClick}
                className="absolute top-1.5 right-1.5 p-1 rounded-full bg-stone-900/70 hover:bg-stone-900 text-white z-10 opacity-70 hover:opacity-100 transition-opacity"
                title="View full image"
              >
                <ZoomIn className="w-3 h-3 text-amber-300" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Right Column: Title, Description, Price, Stepper & Add/Customize Button */}
      <div className="flex flex-col flex-1 min-w-0 justify-between py-0.5">
        <div>
          {/* Food Name */}
          <h3 className="font-display text-[13.5px] xs:text-[14.5px] sm:text-base font-bold text-stone-900 leading-snug line-clamp-1 sm:line-clamp-2 group-hover:text-amber-600 transition-colors">
            {foodItem.name}
          </h3>

          {/* Description */}
          <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-stone-500 line-clamp-2 sm:line-clamp-3 leading-relaxed">
            {foodItem.description}
          </p>

          {/* Customizable Badge Indicator */}
          {hasCustomizations && foodItem.isAvailable && (
            <div className="mt-1 flex items-center gap-1 text-[10px] font-bold text-amber-700">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Customizable</span>
            </div>
          )}
        </div>

        <div>
          {/* Price Row: "Price" on left, "Rs. X,XXX" on right */}
          <div className="flex items-baseline justify-between mt-1.5 mb-1.5 sm:mt-2 sm:mb-2">
            <span className="text-[10px] sm:text-xs text-stone-400 font-medium">
              {hasCustomizations ? 'From' : 'Price'}
            </span>
            <div className="flex items-baseline gap-1">
              <span className="text-[10.5px] sm:text-xs font-semibold text-stone-500">{currency}</span>
              <span className="text-sm xs:text-base sm:text-lg font-black text-stone-900 tabular-nums">
                {foodItem.price.toLocaleString('en-US')}
              </span>
            </div>
          </div>

          {/* Controls: Stepper & Add/Customize Button */}
          {foodItem.isAvailable ? (
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Add / Customize Button */}
              <button
                type="button"
                onClick={handleAddToCart}
                className={`flex-1 min-w-0 py-1.5 sm:py-2 px-2 sm:px-3 rounded-lg sm:rounded-xl text-[11px] xs:text-xs sm:text-sm font-bold flex items-center justify-center gap-1 sm:gap-1.5 transition-all shadow-xs active:scale-95 cursor-pointer whitespace-nowrap ${
                  addedAnimation
                    ? 'bg-emerald-600 text-white'
                    : hasCustomizations
                    ? 'bg-amber-500 text-stone-950 hover:bg-amber-400'
                    : 'bg-amber-500 text-stone-950 hover:bg-amber-400 active:bg-amber-600'
                }`}
              >
                {addedAnimation ? (
                  <>
                    <Check className="w-3 h-3 sm:w-4 sm:h-4 shrink-0" />
                    <span>Added!</span>
                  </>
                ) : hasCustomizations ? (
                  <>
                    <SlidersHorizontal className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-stone-950 shrink-0" />
                    <span>Customize & Add</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-3 h-3 sm:w-4 sm:h-4 text-stone-950 shrink-0" />
                    <span>Add to Cart</span>
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="w-full py-1.5 sm:py-2 px-2 rounded-lg sm:rounded-xl bg-stone-100 text-stone-400 text-center text-[11px] sm:text-xs font-semibold cursor-not-allowed">
              Currently Unavailable
            </div>
          )}

          {/* In-cart indicator */}
          {totalInCart > 0 && foodItem.isAvailable && (
            <p className="mt-1 text-[9.5px] sm:text-[10px] text-amber-700 font-semibold text-right">
              {totalInCart} in cart
            </p>
          )}
        </div>
      </div>
    </div>
  );
});
