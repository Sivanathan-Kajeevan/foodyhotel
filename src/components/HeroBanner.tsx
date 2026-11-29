import React from 'react';
import { Search, Sparkles, Utensils, UtensilsCrossed, MessageSquare, QrCode, X, ShoppingBag, Calendar, User } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { Category, RestaurantSettings } from '../types/foody';

interface HeroBannerProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  categories: Category[];
  selectedCategory: string;
  onSelectCategory: (id: string) => void;
  settings?: RestaurantSettings;
  onOpenTableSelector?: () => void;
  onOpenReservations?: () => void;
  onOpenCustomerPortal?: () => void;
}

export const HeroBanner: React.FC<HeroBannerProps> = ({
  searchQuery,
  onSearchChange,
  categories,
  selectedCategory,
  onSelectCategory,
  settings,
  onOpenTableSelector,
  onOpenReservations,
  onOpenCustomerPortal,
}) => {
  const { tableNumber, isTableLocked } = useCart();
  const brandName = settings?.restaurantName || 'FOODY';
  const tagline = settings?.tagline || 'Fresh Food, Delicious Moments.';
  const whatsappDisplay = settings?.whatsappInternational || settings?.whatsappNumber || '+94 72 804 4969';

  const cleanTableNumber = tableNumber
    ? tableNumber.replace(/[^0-9]/g, '').replace(/^0+/, '') || tableNumber.replace(/[^0-9]/g, '') || tableNumber
    : '';

  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-amber-500/10 via-amber-500/5 to-transparent pt-6 pb-4 sm:pt-10 sm:pb-8 border-b border-stone-200/70">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Main Hero Header */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          
          <div className="max-w-2xl">
            {/* Table / Takeaway Badge Callout - Orange Box */}
            {isTableLocked ? (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 text-stone-950 shadow-xs text-xs font-black mb-3 select-none">
                <UtensilsCrossed className="w-3.5 h-3.5" />
                <span>Table <strong className="font-display font-black text-sm">{cleanTableNumber}</strong></span>
                <span className="opacity-40">·</span>
                <span className="text-[11px] font-bold">QR Verified</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenTableSelector}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-xs text-xs font-black mb-3 select-none cursor-pointer transition-all"
                title="Online website orders are Takeaway only. Table orders require QR scan."
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>Takeaway Pickup</span>
              </button>
            )}

            <h1 className="font-display text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-stone-900 text-balance leading-tight">
              Welcome to <span className="text-amber-500">{brandName}!</span>
            </h1>
            <p className="mt-2 text-base sm:text-lg text-stone-600 font-medium">
              {tagline}
            </p>
            <p className="mt-1 text-xs sm:text-sm text-stone-500 max-w-xl">
              {isTableLocked
                ? `Ordering directly for Table ${cleanTableNumber}. Select your favorite Sri Lankan meals & desserts, review your cart, and track your kitchen preparation live.`
                : `Ordering online for fresh Takeaway / Parcel Pickup. Select your favorite Sri Lankan meals & desserts, review your cart, and collect at our counter when ready.`}
            </p>
          </div>

          {/* Quick Info Box */}
          <div className="w-full md:w-auto flex flex-row md:flex-col gap-3 p-4 bg-white rounded-2xl border border-stone-200 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <MessageSquare className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-stone-500 font-medium">WhatsApp Billing</p>
                <p className="text-xs font-bold text-stone-900">{whatsappDisplay}</p>
              </div>
            </div>
            <div className="hidden sm:block h-px bg-stone-100" />
            {isTableLocked ? (
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shrink-0 font-black shadow-xs">
                  <span className="text-base font-display font-black">{cleanTableNumber}</span>
                </div>
                <div>
                  <p className="text-xs text-stone-500 font-medium">Dine-In Table</p>
                  <p className="text-xs font-black text-stone-900">{cleanTableNumber}</p>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenTableSelector}
                className="flex items-center gap-3 text-left hover:bg-stone-50 p-1 -m-1 rounded-xl transition-colors cursor-pointer"
                title="Online website orders are Takeaway only. Table orders require QR scan."
              >
                <div className="w-9 h-9 rounded-xl bg-amber-500 text-stone-950 flex items-center justify-center shrink-0 shadow-xs font-black">
                  <ShoppingBag className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs text-stone-500 font-medium">Order Type</p>
                  <p className="text-xs font-black text-stone-900">Takeaway Pickup</p>
                </div>
              </button>
            )}
          </div>

        </div>

        {/* Live Search Bar & Mobile Action Buttons */}
        <div className="mt-5 sm:mt-8 max-w-2xl space-y-2 sm:space-y-0">
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search chicken kottu, egg hoppers, fried rice, falooda..."
              className="w-full pl-12 pr-10 py-3 sm:py-3.5 bg-white rounded-2xl border border-stone-200 shadow-xs text-sm sm:text-base text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent transition-all"
            />
            {searchQuery && (
              <button
                onClick={() => onSearchChange('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-600 rounded-lg cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* In mobile view only: Book Table & My Orders buttons directly on that search bar */}
          <div className="flex sm:hidden items-center gap-2 pt-0.5">
            {onOpenReservations && (
              <button
                type="button"
                onClick={onOpenReservations}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold shadow-2xs active:scale-98 transition-all cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                <span>Book Table</span>
              </button>
            )}
            {onOpenCustomerPortal && (
              <button
                type="button"
                onClick={onOpenCustomerPortal}
                className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white hover:bg-stone-50 border border-stone-200 text-stone-800 text-xs font-bold shadow-2xs active:scale-98 transition-all cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-stone-600" />
                <span>My Orders</span>
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Bar - wraps cleanly on mobile so all are visible in one view */}
        <div className="mt-6 flex flex-wrap items-center gap-1.5 sm:gap-2 pb-1" id="categories">
          <button
            onClick={() => onSelectCategory('all')}
            className={`px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl text-xs sm:text-sm font-bold transition-all whitespace-nowrap cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-amber-500 text-stone-950 shadow-xs'
                : 'bg-white text-stone-600 hover:text-stone-900 border border-stone-200'
            }`}
          >
            All Dishes
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => onSelectCategory(cat.id)}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-amber-500 text-stone-950 shadow-xs'
                  : 'bg-white text-stone-600 hover:text-stone-900 border border-stone-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

      </div>
    </div>
  );
};
