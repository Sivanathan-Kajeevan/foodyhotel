import React from 'react';
import { ShoppingBag, UtensilsCrossed } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { RestaurantSettings } from '../types/foody';

interface HeaderProps {
  onNavigateHome: () => void;
  onOpenAdmin?: () => void;
  isAdminLoggedIn?: boolean;
  settings?: RestaurantSettings;
  onOpenReservations?: () => void;
  onOpenCustomerPortal?: () => void;
  onOpenTableSelector?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onNavigateHome,
  settings,
  onOpenReservations,
  onOpenCustomerPortal,
  onOpenTableSelector,
}) => {
  const { cartCount, cartBumpTick, setIsCartOpen, setIsCheckoutOpen, tableNumber, isTableLocked } = useCart();
  const [isCartBumping, setIsCartBumping] = React.useState(false);

  React.useEffect(() => {
    if (cartBumpTick === 0) return;
    setIsCartBumping(false);
    const raf = requestAnimationFrame(() => {
      setIsCartBumping(true);
    });
    const timer = setTimeout(() => setIsCartBumping(false), 550);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [cartBumpTick]);

  const brandName = settings?.restaurantName || 'FOODY';
  const tagline = settings?.tagline || 'Fresh & Delicious';
  const logo = settings?.logoUrl || '/assets/restaurant/image_4d0e4080.png';

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-stone-200 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-3 sm:gap-6">
          
          {/* Zone 1: Brand Wordmark with Official Logo */}
          <button
            onClick={onNavigateHome}
            className="flex items-center gap-2.5 text-left group focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded-lg p-1 shrink-0"
            aria-label={`${brandName} Home`}
          >
            <img
              src={logo}
              alt={`${brandName} Logo`}
              className="w-10 h-10 object-contain drop-shadow-xs transition-transform duration-200 group-hover:scale-105"
            />
            <div className="flex flex-col">
              <span className="font-display text-2xl font-black tracking-tight text-amber-500 group-hover:text-amber-600 transition-colors leading-none truncate max-w-[150px] xs:max-w-xs">
                {brandName}
              </span>
              <span className="text-[10px] font-medium tracking-wider uppercase text-stone-500 leading-tight truncate max-w-[150px] xs:max-w-xs">
                {tagline}
              </span>
            </div>
          </button>

          {/* Zone 2: Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-stone-600">
            <button
              onClick={onNavigateHome}
              className="hover:text-amber-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Full Menu
            </button>
            <a
              href="#specials"
              className="hover:text-amber-600 transition-colors whitespace-nowrap shrink-0"
            >
              Today's Specials
            </a>
            {onOpenReservations && (
              <button
                onClick={onOpenReservations}
                className="hover:text-amber-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer text-amber-700 font-bold"
              >
                Reserve Table
              </button>
            )}
            {onOpenCustomerPortal && (
              <button
                onClick={onOpenCustomerPortal}
                className="hover:text-amber-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                My Orders & Loyalty
              </button>
            )}
          </nav>

          {/* Zone 3: Actions (Reserve + Portal + Table Indicator + Cart Trigger) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {/* Quick Reserve Table Button (Tablet only; on mobile it is placed on the search bar) */}
            {onOpenReservations && (
              <button
                onClick={onOpenReservations}
                className="hidden sm:flex lg:hidden items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold hover:bg-amber-100 transition-colors cursor-pointer"
                title="Reserve a Table"
              >
                <span>Book Table</span>
              </button>
            )}

            {/* Quick Customer Portal Button (Desktop & Tablet; on mobile it is placed on the search bar) */}
            {onOpenCustomerPortal && (
              <button
                onClick={onOpenCustomerPortal}
                className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-200 text-stone-800 text-xs font-bold transition-colors cursor-pointer"
                title="Customer Portal: Orders, Paid/Unpaid Bills, Receipts & Loyalty"
              >
                <span>My Orders</span>
              </button>
            )}
            
            {/* Table / Takeaway Indicator Badge */}
            {isTableLocked ? (
              <div
                className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold select-none shadow-2xs"
                title={`Table ${tableNumber} (QR Verified)`}
              >
                <UtensilsCrossed className="w-3.5 h-3.5 text-amber-600" />
                <span className="whitespace-nowrap font-bold">T-{tableNumber}</span>
                <span className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 ml-0.5" title="QR Verified" />
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenTableSelector}
                className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-bold select-none transition-all cursor-pointer shadow-2xs"
                title="Online website orders are Takeaway only. Table orders require QR scan."
              >
                <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
                <span className="whitespace-nowrap">Takeaway</span>
                <span className="hidden sm:inline-block text-[10px] bg-emerald-100 text-emerald-800 px-1 py-0.2 rounded font-medium">
                  Pickup
                </span>
              </button>
            )}

            {/* Shopping Cart / Checkout Button - Icon only with badge */}
            <button
              onClick={() => (cartCount > 0 ? setIsCheckoutOpen(true) : setIsCartOpen(true))}
              className={`relative flex items-center justify-center p-2 sm:p-2.5 rounded-xl bg-amber-500 text-stone-950 font-bold hover:bg-amber-400 active:scale-95 transition-all shadow-sm focus:outline-none focus:ring-2 focus:ring-amber-500 cursor-pointer ${
                isCartBumping ? 'animate-cart-feedback ring-2 ring-amber-300' : ''
              }`}
              aria-label={`Open checkout with ${cartCount} items`}
            >
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 text-stone-950 shrink-0" />
              {cartCount > 0 && (
                <span className="min-w-[18px] sm:min-w-[20px] h-4.5 sm:h-5 px-1 bg-stone-900 text-amber-400 text-[10px] sm:text-xs font-black rounded-full flex items-center justify-center shadow-xs">
                  {cartCount}
                </span>
              )}
            </button>
          </div>

        </div>
      </div>
    </header>
  );
};
