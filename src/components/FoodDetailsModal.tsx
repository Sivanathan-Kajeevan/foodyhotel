import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Plus,
  Minus,
  ShoppingBag,
  Flame,
  Check,
  AlertCircle,
  Clock,
  Sparkles,
  Info,
  ChevronRight,
} from 'lucide-react';
import {
  FoodItem,
  CustomizationGroup,
  CustomizationOption,
  SelectedCustomizationGroup,
  CartItem,
} from '../types/foody';
import { FoodVisual } from './FoodVisual';
import { calculateItemPrice } from '../data/customizationDefaults';

interface FoodDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  foodItem: FoodItem | null;
  initialCartItem?: CartItem | null; // For editing an existing item from the cart
  onAddToCart: (
    foodItem: FoodItem,
    quantity: number,
    selectedCustomizations: SelectedCustomizationGroup[],
    specialInstructions?: string,
    cartItemIdToReplace?: string
  ) => void;
  currency?: string;
}

export const FoodDetailsModal: React.FC<FoodDetailsModalProps> = ({
  isOpen,
  onClose,
  foodItem,
  initialCartItem,
  onAddToCart,
  currency = 'Rs.',
}) => {
  const [quantity, setQuantity] = useState<number>(initialCartItem?.quantity || 1);
  const [specialInstructions, setSpecialInstructions] = useState<string>(
    initialCartItem?.specialInstructions || ''
  );
  const [selectedOptionsByGroup, setSelectedOptionsByGroup] = useState<
    Record<string, CustomizationOption[]>
  >({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const [addedSuccess, setAddedSuccess] = useState(false);

  // Initialize or prefill customization selections
  useEffect(() => {
    if (!foodItem) return;

    setQuantity(initialCartItem?.quantity || 1);
    setSpecialInstructions(initialCartItem?.specialInstructions || '');
    setValidationError(null);
    setAddedSuccess(false);

    const initialMap: Record<string, CustomizationOption[]> = {};
    const groups = foodItem.customizationGroups || [];

    for (const grp of groups) {
      if (initialCartItem) {
        // Find existing selection from the cart item
        const existing = initialCartItem.selectedCustomizations.find(
          (sc) => sc.groupId === grp.id || sc.groupName === grp.name
        );
        if (existing && existing.selectedOptions.length > 0) {
          const matchedOpts: CustomizationOption[] = [];
          for (const sel of existing.selectedOptions) {
            const found = grp.options.find(
              (o) => o.id === sel.optionId || o.name === sel.name
            );
            if (found) matchedOpts.push(found);
          }
          if (matchedOpts.length > 0) {
            initialMap[grp.id] = matchedOpts;
            continue;
          }
        }
      }

      // Default selection for required single-choice groups (e.g. Regular portion, Medium spicy, 100% sugar)
      if (grp.type === 'single' && grp.required && grp.options.length > 0) {
        // Prefer option with 0 price delta or first available
        const defaultOpt =
          grp.options.find((o) => o.priceDelta === 0 && o.isAvailable !== false) ||
          grp.options.find((o) => o.isAvailable !== false) ||
          grp.options[0];
        initialMap[grp.id] = defaultOpt ? [defaultOpt] : [];
      } else {
        initialMap[grp.id] = [];
      }
    }

    setSelectedOptionsByGroup(initialMap);
  }, [foodItem, initialCartItem, isOpen]);

  // Format selections into SelectedCustomizationGroup[] structure
  const formattedCustomizations: SelectedCustomizationGroup[] = useMemo(() => {
    if (!foodItem?.customizationGroups) return [];
    return foodItem.customizationGroups
      .map((grp) => {
        const selected = selectedOptionsByGroup[grp.id] || [];
        return {
          groupId: grp.id,
          groupName: grp.name,
          selectedOptions: selected.map((opt) => ({
            optionId: opt.id,
            name: opt.name,
            priceDelta: opt.priceDelta,
          })),
        };
      })
      .filter((grp) => grp.selectedOptions.length > 0);
  }, [foodItem, selectedOptionsByGroup]);

  // Dynamic price calculation
  const unitPrice = useMemo(() => {
    if (!foodItem) return 0;
    return calculateItemPrice(foodItem.price, formattedCustomizations);
  }, [foodItem?.price, formattedCustomizations]);

  const totalPrice = unitPrice * quantity;

  // Toggle or select an option within a group
  const handleSelectOption = (group: CustomizationGroup, option: CustomizationOption) => {
    if (option.isAvailable === false) return;
    setValidationError(null);

    setSelectedOptionsByGroup((prev) => {
      const current = prev[group.id] || [];

      if (group.type === 'single') {
        // Single choice: replace current
        return {
          ...prev,
          [group.id]: [option],
        };
      } else {
        // Multiple choice: toggle
        const exists = current.some((o) => o.id === option.id);
        let next: CustomizationOption[];

        if (exists) {
          next = current.filter((o) => o.id !== option.id);
        } else {
          if (group.maxSelections && current.length >= group.maxSelections) {
            setValidationError(`You can choose a maximum of ${group.maxSelections} for ${group.name}.`);
            return prev;
          }
          next = [...current, option];
        }

        return {
          ...prev,
          [group.id]: next,
        };
      }
    });
  };

  const handleIncrement = () => setQuantity((q) => Math.min(50, q + 1));
  const handleDecrement = () => setQuantity((q) => Math.max(1, q - 1));

  // Submit to Cart
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!foodItem) return;

    // Validate required groups
    const groups = foodItem.customizationGroups || [];
    for (const grp of groups) {
      const selected = selectedOptionsByGroup[grp.id] || [];
      if (grp.required && selected.length === 0) {
        setValidationError(`Please make a selection for "${grp.name}".`);
        return;
      }
      if (grp.minSelections && selected.length < grp.minSelections) {
        setValidationError(`Please select at least ${grp.minSelections} option(s) for "${grp.name}".`);
        return;
      }
    }

    setAddedSuccess(true);
    setTimeout(() => {
      onAddToCart(
        foodItem,
        quantity,
        formattedCustomizations,
        specialInstructions.trim() || undefined,
        initialCartItem?.cartItemId
      );
      onClose();
    }, 300);
  };

  // Helper for chilli visualization
  const renderChillies = (count: number = 0) => {
    if (count <= 0) return <span className="text-[11px] text-stone-400 font-medium">No Chillies</span>;
    return (
      <div className="flex items-center gap-0.5" title={`${count} chillies spicy`}>
        {Array.from({ length: count }).map((_, i) => (
          <Flame key={i} className="w-3.5 h-3.5 fill-red-500 text-red-600 animate-pulse" />
        ))}
      </div>
    );
  };

  if (!isOpen || !foodItem) return null;

  const groups = foodItem.customizationGroups || [];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      {/* Backdrop */}
      <div className="fixed inset-0 transition-opacity" onClick={onClose} />

      {/* Main Container: Bottom Sheet on Mobile / Centered Rounded Dialog on Desktop */}
      <div className="relative bg-white w-full sm:max-w-xl md:max-w-2xl rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col max-h-[92vh] sm:max-h-[88vh] overflow-hidden animate-in slide-in-from-bottom duration-200 z-10">
        
        {/* Floating Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 z-20 p-2 rounded-full bg-stone-900/80 hover:bg-stone-900 text-white shadow-md transition-all active:scale-95 cursor-pointer"
          aria-label="Close dialog"
        >
          <X className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
        </button>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto divide-y divide-stone-100">
          
          {/* Top Hero Banner with Food Image & Badges */}
          <div className="relative w-full h-56 sm:h-72 bg-stone-100 overflow-hidden shrink-0">
            <FoodVisual
              imageKeyOrUrl={foodItem.image}
              name={foodItem.name}
              categoryName={foodItem.categoryName}
              className="w-full h-full object-cover"
              size="lg"
            />
            
            {/* Gradient Overlay for Text Readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-stone-950/70 via-stone-950/20 to-transparent" />

            {/* Badges on Hero */}
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
              <div className="space-y-1">
                <span className="px-2.5 py-1 rounded-full bg-amber-500 text-stone-950 text-xs font-black tracking-wide uppercase shadow-sm">
                  {foodItem.categoryName}
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-black text-white drop-shadow-md leading-tight">
                  {foodItem.name}
                </h2>
              </div>

              {foodItem.preparationTimeMinutes && (
                <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-stone-900/85 backdrop-blur-xs text-white text-xs font-semibold shadow-xs">
                  <Clock className="w-3.5 h-3.5 text-amber-400" />
                  <span>{foodItem.preparationTimeMinutes} mins</span>
                </div>
              )}
            </div>
          </div>

          {/* Food Info & Description */}
          <div className="p-4 sm:p-6 space-y-2.5 bg-white">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs uppercase font-bold text-stone-400 tracking-wider">Base Price</span>
              <div className="flex items-baseline gap-1">
                <span className="text-xs font-bold text-stone-500">{currency}</span>
                <span className="text-2xl font-black text-stone-900 tabular-nums">
                  {foodItem.price.toLocaleString('en-US')}
                </span>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {foodItem.description}
            </p>
          </div>

          {/* Validation Error Banner */}
          {validationError && (
            <div className="p-3 mx-4 sm:mx-6 mt-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Customization Options Sections */}
          <div className="p-4 sm:p-6 space-y-6 bg-[#FAF8F5]">
            {groups.length === 0 ? (
              <div className="p-4 rounded-2xl bg-white border border-stone-200 text-center text-xs text-stone-500">
                <Info className="w-5 h-5 mx-auto text-amber-500 mb-1" />
                This dish is freshly prepared to chef's authentic standard recipe. You can add special instructions below.
              </div>
            ) : (
              groups.map((group) => {
                const currentSelections = selectedOptionsByGroup[group.id] || [];
                const isSingle = group.type === 'single';

                return (
                  <div key={group.id} className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-stone-200 shadow-2xs space-y-3">
                    {/* Group Title & Instructions */}
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-display font-bold text-sm sm:text-base text-stone-900">
                            {group.name}
                          </h4>
                          {group.required ? (
                            <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold uppercase">
                              Required
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-500 text-[10px] font-medium uppercase">
                              Optional
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-stone-500 mt-0.5">
                          {isSingle ? 'Choose 1 option' : 'Choose multiple add-ons'}
                        </p>
                      </div>

                      {/* Selected Preview pill */}
                      {currentSelections.length > 0 && (
                        <span className="text-xs font-bold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-full border border-amber-200">
                          {currentSelections.map((s) => s.name).join(', ')}
                        </span>
                      )}
                    </div>

                    {/* Options Grid / Segmented Controls */}
                    <div
                      className={`grid gap-2 ${
                        group.name.toLowerCase().includes('sugar') || group.name.toLowerCase().includes('temperature')
                          ? 'grid-cols-2 sm:grid-cols-3'
                          : 'grid-cols-1 sm:grid-cols-2'
                      }`}
                    >
                      {group.options.map((option) => {
                        const isSelected = currentSelections.some((o) => o.id === option.id);
                        const isAvailable = option.isAvailable !== false;

                        return (
                          <button
                            type="button"
                            key={option.id}
                            disabled={!isAvailable}
                            onClick={() => handleSelectOption(group, option)}
                            className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition-all cursor-pointer ${
                              !isAvailable
                                ? 'bg-stone-50 border-stone-200 opacity-50 cursor-not-allowed'
                                : isSelected
                                ? 'bg-amber-50/80 border-amber-400 ring-2 ring-amber-400/30 text-stone-950 shadow-xs'
                                : 'bg-white hover:bg-stone-50 border-stone-200 text-stone-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className={`text-xs sm:text-sm font-bold ${isSelected ? 'text-amber-950' : 'text-stone-900'}`}>
                                  {option.name}
                                </span>
                                {typeof option.chillies === 'number' && renderChillies(option.chillies)}
                              </div>

                              {option.priceDelta !== 0 && (
                                <span className={`text-[11px] font-semibold block mt-0.5 ${
                                  option.priceDelta > 0 ? 'text-amber-700' : 'text-emerald-700'
                                }`}>
                                  {option.priceDelta > 0 ? `+${currency} ${option.priceDelta}` : `-${currency} ${Math.abs(option.priceDelta)}`}
                                </span>
                              )}
                            </div>

                            {/* Selection check icon */}
                            <div
                              className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-all ${
                                isSelected
                                  ? 'bg-amber-500 border-amber-500 text-stone-950'
                                  : 'border-stone-300 bg-white'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}

            {/* Special Instructions Textarea */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-stone-200 shadow-2xs space-y-2">
              <label htmlFor="special-instructions" className="block text-xs sm:text-sm font-bold text-stone-900">
                Special Instructions (Optional)
              </label>
              <textarea
                id="special-instructions"
                rows={2}
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
                placeholder="e.g. Less oil, no onions, extra gravy on the side..."
                className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm text-stone-900 placeholder-stone-400 focus:bg-white focus:outline-hidden focus:border-amber-500 transition-all font-sans"
              />
              <p className="text-[11px] text-stone-400">
                Our kitchen will do its best to accommodate your preferences.
              </p>
            </div>
          </div>
        </div>

        {/* Sticky Bottom Actions Bar (Mobile bottom-sheet cap & Desktop footer) */}
        <div className="p-3 sm:p-4 bg-white border-t border-stone-200 flex flex-col xs:flex-row items-center justify-between gap-3 shrink-0 shadow-lg z-20">
          
          {/* Quantity Stepper */}
          <div className="flex items-center justify-between xs:justify-start w-full xs:w-auto gap-3">
            <span className="text-xs font-bold text-stone-500 xs:hidden">Quantity</span>
            <div className="flex items-center bg-stone-100 rounded-2xl p-1 border border-stone-200">
              <button
                type="button"
                onClick={handleDecrement}
                disabled={quantity <= 1}
                className="w-8 h-8 flex items-center justify-center rounded-xl text-stone-700 hover:text-stone-950 hover:bg-white disabled:opacity-30 disabled:cursor-not-allowed transition-all active:scale-95 cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-8 text-center font-bold text-sm text-stone-900 tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={handleIncrement}
                className="w-8 h-8 flex items-center justify-center rounded-xl text-stone-700 hover:text-stone-950 hover:bg-white transition-all active:scale-95 cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Action Button with Live Price */}
          <button
            type="button"
            onClick={handleSubmit}
            className={`w-full xs:flex-1 py-3.5 px-5 rounded-2xl font-black text-sm sm:text-base flex items-center justify-between gap-3 shadow-md transition-all active:scale-98 cursor-pointer ${
              addedSuccess
                ? 'bg-emerald-600 text-white'
                : 'bg-amber-500 hover:bg-amber-400 text-stone-950 shadow-amber-500/20'
            }`}
          >
            <div className="flex items-center gap-2">
              {addedSuccess ? (
                <>
                  <Check className="w-5 h-5 stroke-[2.5]" />
                  <span>Added to Cart!</span>
                </>
              ) : (
                <>
                  <ShoppingBag className="w-5 h-5 text-stone-950" />
                  <span>{initialCartItem ? 'Update Cart Item' : 'Add to Cart'}</span>
                </>
              )}
            </div>

            <span className="tabular-nums font-mono text-sm sm:text-base">
              {currency} {totalPrice.toLocaleString('en-US')}
            </span>
          </button>
        </div>

      </div>
    </div>
  );
};
