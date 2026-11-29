import React from 'react';
import { Utensils, Coffee, IceCream, Flame, Sparkles } from 'lucide-react';

interface FoodVisualProps {
  imageKeyOrUrl: string;
  name: string;
  categoryName?: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'hero';
}

// Map dish keys to distinctive, appetizing styling and iconography
const DISH_PALETTES: Record<string, { bg: string; accent: string; emoji: string; subtitle: string }> = {
  string_hoppers: {
    bg: 'from-amber-100 via-orange-50 to-amber-200',
    accent: '#B45309',
    emoji: '🍜',
    subtitle: 'Steamed Rice Noodles & Kiri Hodi',
  },
  egg_hoppers: {
    bg: 'from-amber-200 via-amber-100 to-yellow-300',
    accent: '#D97706',
    emoji: '🍳',
    subtitle: 'Crispy Appa with Soft Farm Egg',
  },
  plain_hoppers: {
    bg: 'from-stone-100 via-amber-50 to-stone-200',
    accent: '#78350F',
    emoji: '🥥',
    subtitle: 'Crispy Fermented Rice Bowl Crepes',
  },
  bread_omelette: {
    bg: 'from-amber-100 via-yellow-50 to-orange-100',
    accent: '#EA580C',
    emoji: '🥪',
    subtitle: 'Roast Bread & Spicy Omelette',
  },
  pancakes: {
    bg: 'from-yellow-200 via-amber-100 to-orange-200',
    accent: '#B45309',
    emoji: '🥞',
    subtitle: 'Sweet Pani Pol Coconut Treacle',
  },
  ceylon_tea: {
    bg: 'from-amber-700 via-amber-800 to-stone-900',
    accent: '#FDE68A',
    emoji: '☕',
    subtitle: 'High Grown Spiced Milk Tea',
  },
  ceylon_coffee: {
    bg: 'from-stone-800 via-stone-900 to-amber-950',
    accent: '#F59E0B',
    emoji: '☕',
    subtitle: 'Fresh Dark Roast Hill Coffee',
  },
  chicken_fried_rice: {
    bg: 'from-amber-500 via-orange-500 to-amber-700',
    accent: '#FEF08A',
    emoji: '🍚',
    subtitle: 'Wok Basmati & Spiced Chicken',
  },
  chicken_kottu: {
    bg: 'from-orange-600 via-red-600 to-amber-700',
    accent: '#FEF3C7',
    emoji: '🥘',
    subtitle: 'Sizzling Iron Griddle Chicken Kottu',
  },
  veg_kottu: {
    bg: 'from-emerald-600 via-emerald-700 to-teal-800',
    accent: '#A7F3D0',
    emoji: '🥗',
    subtitle: 'Garden Fresh Veggie Kottu Roti',
  },
  dum_biriyani: {
    bg: 'from-amber-600 via-yellow-600 to-orange-700',
    accent: '#FFFBEB',
    emoji: '🍗',
    subtitle: 'Royal Saffron Dum Biriyani',
  },
  seafood_rice: {
    bg: 'from-cyan-700 via-blue-700 to-sky-800',
    accent: '#BAE6FD',
    emoji: '🦐',
    subtitle: 'Fresh Gulf Prawns & Calamari',
  },
  rice_and_curry: {
    bg: 'from-amber-600 via-orange-700 to-stone-800',
    accent: '#FEF08A',
    emoji: '🍛',
    subtitle: 'Traditional Village Rice & 4 Curries',
  },
  chicken_noodles: {
    bg: 'from-amber-600 via-orange-600 to-stone-800',
    accent: '#FDE68A',
    emoji: '🥢',
    subtitle: 'Spiced Wok Strips & Garlic Greens',
  },
  cheese_kottu: {
    bg: 'from-amber-400 via-yellow-500 to-orange-600',
    accent: '#FFFFFF',
    emoji: '🧀',
    subtitle: 'Legendary Molten Mozzarella Kottu',
  },
  parotta_curry: {
    bg: 'from-amber-500 via-yellow-600 to-orange-800',
    accent: '#FEF3C7',
    emoji: '🫓',
    subtitle: 'Flaky Layered Parottas & Rich Gravy',
  },
  chicken_devilled: {
    bg: 'from-red-600 via-rose-700 to-orange-700',
    accent: '#FECDD3',
    emoji: '🌶️',
    subtitle: 'Fiery Sweet-Sour Capsicum Glaze',
  },
  dinner_fried_rice: {
    bg: 'from-stone-800 via-amber-900 to-stone-900',
    accent: '#FBBF24',
    emoji: '🍳',
    subtitle: 'Late Night Signature Prawn Chilli Rice',
  },
  garlic_naan: {
    bg: 'from-amber-200 via-yellow-100 to-amber-300',
    accent: '#78350F',
    emoji: '🧄',
    subtitle: 'Crushed Garlic Butter Tandoor Naan',
  },
  vanilla_ice_cream: {
    bg: 'from-stone-100 via-amber-50 to-yellow-100',
    accent: '#78350F',
    emoji: '🍨',
    subtitle: 'Madagascar Vanilla Bean & Wafer',
  },
  chocolate_ice_cream: {
    bg: 'from-stone-800 via-amber-950 to-stone-900',
    accent: '#FDE68A',
    emoji: '🍫',
    subtitle: 'Double Dutch Cocoa Fudge Scoops',
  },
  strawberry_ice_cream: {
    bg: 'from-pink-400 via-rose-400 to-pink-600',
    accent: '#FFFFFF',
    emoji: '🍓',
    subtitle: 'Berry Swirl & White Chocolate Pearls',
  },
  chocolate_sundae: {
    bg: 'from-amber-950 via-stone-900 to-stone-950',
    accent: '#F59E0B',
    emoji: '🍨',
    subtitle: 'Fudge Brownie Gelato Tower',
  },
  royal_falooda: {
    bg: 'from-pink-500 via-rose-500 to-fuchsia-600',
    accent: '#FEF08A',
    emoji: '🍧',
    subtitle: 'Sweet Rose Nectar, Kasakasa & Ice Cream',
  },
  fruit_salad: {
    bg: 'from-emerald-400 via-yellow-400 to-orange-400',
    accent: '#1C1917',
    emoji: '🍍',
    subtitle: 'Tropical Island Fruits with Cream Scoop',
  },
  ice_cream_milkshake: {
    bg: 'from-orange-400 via-amber-500 to-yellow-500',
    accent: '#FFFFFF',
    emoji: '🥤',
    subtitle: 'Triple-Scoop Thick Chilled Shake',
  },
  watalappan: {
    bg: 'from-amber-900 via-stone-800 to-amber-950',
    accent: '#FCD34D',
    emoji: '🍮',
    subtitle: 'Steamed Kithul Jaggery Cashew Pudding',
  },
};

export const FoodVisual: React.FC<FoodVisualProps> = ({
  imageKeyOrUrl,
  name,
  categoryName,
  className = '',
  size = 'md',
}) => {
  const [imgError, setImgError] = React.useState(false);
  const isUrl = imageKeyOrUrl?.startsWith('data:') || imageKeyOrUrl?.startsWith('/') || imageKeyOrUrl?.startsWith('http');
  const palette = DISH_PALETTES[imageKeyOrUrl] || {
    bg: 'from-stone-800 via-amber-950 to-stone-900',
    accent: '#F59E0B',
    emoji: '🍽️',
    subtitle: categoryName || 'Fresh Foody Dish',
  };

  if (isUrl && !imgError) {
    return (
      <div className={`relative overflow-hidden bg-stone-100 ${className}`}>
        <img
          src={imageKeyOrUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-300 hover:scale-105"
        />
      </div>
    );
  }

    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br ${palette.bg} flex flex-col items-center justify-center select-none text-white p-2.5 sm:p-3.5 shadow-inner ${className}`}
        role="img"
        aria-label={name}
      >
      {/* Subtle organic food pattern overlay */}
      <div className="absolute inset-0 opacity-15 pointer-events-none mix-blend-overlay">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id={`pattern-${name.replace(/[^a-zA-Z0-9]/g, '')}`} width="40" height="40" patternUnits="userSpaceOnUse">
              <circle cx="20" cy="20" r="1.5" fill="currentColor" />
              <path d="M 0,20 Q 10,10 20,20 T 40,20" fill="none" stroke="currentColor" strokeWidth="0.5" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#pattern-${name.replace(/[^a-zA-Z0-9]/g, '')})`} />
        </svg>
      </div>

      {/* Warm culinary lighting halo */}
      <div className="absolute -top-10 -left-10 w-28 h-28 rounded-full bg-white/20 blur-xl pointer-events-none" />
      <div className="absolute -bottom-8 -right-8 w-24 h-24 rounded-full bg-amber-400/25 blur-lg pointer-events-none" />

      {/* Dish Emoticon & Steam Aura */}
      <div className="relative z-10 flex flex-col items-center text-center px-1">
        <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-white/20 backdrop-blur-md border border-white/25 flex items-center justify-center shadow-md transition-transform duration-300 group-hover:scale-105 mb-1 sm:mb-1.5">
          <span className="text-2xl sm:text-3xl filter drop-shadow-md">{palette.emoji}</span>
        </div>
        <p className="text-[10px] sm:text-[11px] font-bold tracking-wider uppercase text-white/95 drop-shadow leading-tight line-clamp-1 max-w-[120px] sm:max-w-[145px]">
          {name}
        </p>
        <span className="text-[8px] sm:text-[9px] text-white/80 line-clamp-1 mt-0.5 font-light max-w-[120px] sm:max-w-[145px]">
          {palette.subtitle}
        </span>
      </div>

      {/* Bottom corner brand mark */}
      <div className="absolute bottom-1.5 right-2 flex items-center gap-0.5 text-[8.5px] sm:text-[9px] font-semibold tracking-wider text-white/75 uppercase pointer-events-none">
        <Utensils className="w-2.5 h-2.5" />
        <span>FOODY</span>
      </div>
    </div>
  );
};
