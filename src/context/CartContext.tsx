import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { FoodItem, CartItem, SelectedCustomizationGroup } from '../types/foody';
import { calculateItemPrice, generateCartItemId } from '../data/customizationDefaults';

interface CartContextType {
  items: CartItem[];
  tableNumber: string;
  tableToken: string;
  tableSessionToken: string;
  isTableLocked: boolean;
  setTable: (tableNum: string, token?: string, isLocked?: boolean, sessionToken?: string) => void;
  consumeTableSession: () => void;
  
  // Customization & Food Details
  activeCustomizingFood: FoodItem | null;
  activeEditingCartItem: CartItem | null;
  isFoodDetailsOpen: boolean;
  openFoodDetails: (foodItem: FoodItem, cartItemToEdit?: CartItem | null) => void;
  closeFoodDetails: () => void;
  addCustomizedToCart: (
    foodItem: FoodItem,
    quantity: number,
    selectedCustomizations: SelectedCustomizationGroup[],
    specialInstructions?: string,
    cartItemIdToReplace?: string
  ) => void;

  // Standard cart actions (supports both cartItemId and foodItem.id)
  addToCart: (foodItem: FoodItem, quantity?: number) => void;
  updateQuantity: (cartItemIdOrFoodId: string, quantity: number) => void;
  removeFromCart: (cartItemIdOrFoodId: string) => void;
  clearCart: () => void;

  cartCount: number;
  cartTotal: number;
  cartBumpTick: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (open: boolean) => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = sessionStorage.getItem('foody_cart');
      if (!saved) return [];
      const parsed = JSON.parse(saved);
      // Migrate legacy cart items if missing cartItemId or unitPrice
      return parsed.map((item: any) => {
        const unitPrice =
          typeof item.unitPrice === 'number'
            ? item.unitPrice
            : calculateItemPrice(item.foodItem.price, item.selectedCustomizations || []);
        const cartItemId =
          item.cartItemId ||
          generateCartItemId(
            item.foodItem.id,
            item.selectedCustomizations || [],
            item.specialInstructions
          );
        return {
          cartItemId,
          foodItem: item.foodItem,
          quantity: item.quantity || 1,
          selectedCustomizations: item.selectedCustomizations || [],
          specialInstructions: item.specialInstructions || '',
          unitPrice,
          itemSubtotal: unitPrice * (item.quantity || 1),
        };
      });
    } catch {
      return [];
    }
  });

  const [tableNumber, setTableNumberState] = useState<string>(() => {
    try {
      // Only restore table number from session storage if locked with a valid active single-use session token
      const isLocked = sessionStorage.getItem('foody_table_locked') === 'true';
      const savedNum = sessionStorage.getItem('foody_table_number');
      const savedSession = sessionStorage.getItem('foody_table_session');
      if (isLocked && savedSession && savedNum && savedNum !== 'Takeaway') {
        return savedNum;
      }
      // Normal visitors default to Takeaway only until QR verification succeeds
      return 'Takeaway';
    } catch {
      return 'Takeaway';
    }
  });

  const [tableToken, setTableToken] = useState<string>(() => {
    try {
      const savedSession = sessionStorage.getItem('foody_table_session');
      return savedSession ? sessionStorage.getItem('foody_table_token') || '' : '';
    } catch {
      return '';
    }
  });

  const [tableSessionToken, setTableSessionToken] = useState<string>(() => {
    try {
      return sessionStorage.getItem('foody_table_session') || '';
    } catch {
      return '';
    }
  });

  const [isTableLocked, setIsTableLocked] = useState<boolean>(() => {
    try {
      const savedSession = sessionStorage.getItem('foody_table_session');
      return Boolean(savedSession) && sessionStorage.getItem('foody_table_locked') === 'true';
    } catch {
      return false;
    }
  });

  // Food details & customization modal state
  const [activeCustomizingFood, setActiveCustomizingFood] = useState<FoodItem | null>(null);
  const [activeEditingCartItem, setActiveEditingCartItem] = useState<CartItem | null>(null);
  const [isFoodDetailsOpen, setIsFoodDetailsOpen] = useState(false);

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [cartBumpTick, setCartBumpTick] = useState(0);

  // Sync cart to session storage
  useEffect(() => {
    try {
      sessionStorage.setItem('foody_cart', JSON.stringify(items));
    } catch (e) {
      console.error(e);
    }
  }, [items]);

  const setTable = (
    tableNum: string,
    token: string = '',
    isLocked: boolean = false,
    sessionToken: string = ''
  ) => {
    if (!tableNum || !tableNum.trim() || tableNum.toLowerCase().includes('takeaway')) {
      setTableNumberState('Takeaway');
      setTableToken('');
      setTableSessionToken('');
      setIsTableLocked(false);
      try {
        sessionStorage.setItem('foody_table_number', 'Takeaway');
        sessionStorage.removeItem('foody_table_token');
        sessionStorage.removeItem('foody_table_session');
        sessionStorage.setItem('foody_table_locked', 'false');
      } catch (e) {
        console.error(e);
      }
      return;
    }

    const cleanNum = tableNum.replace(/[^0-9]/g, '').padStart(2, '0');
    setTableNumberState(cleanNum);
    setTableToken(token);
    setTableSessionToken(sessionToken);
    setIsTableLocked(isLocked);
    try {
      sessionStorage.setItem('foody_table_number', cleanNum);
      sessionStorage.setItem('foody_table_token', token);
      if (sessionToken) {
        sessionStorage.setItem('foody_table_session', sessionToken);
      } else {
        sessionStorage.removeItem('foody_table_session');
      }
      sessionStorage.setItem('foody_table_locked', String(isLocked));
    } catch (e) {
      console.error(e);
    }
  };

  const consumeTableSession = () => {
    setTable('Takeaway', '', false, '');
  };

  const openFoodDetails = (foodItem: FoodItem, cartItemToEdit: CartItem | null = null) => {
    setActiveCustomizingFood(foodItem);
    setActiveEditingCartItem(cartItemToEdit);
    setIsFoodDetailsOpen(true);
  };

  const closeFoodDetails = () => {
    setIsFoodDetailsOpen(false);
    setActiveCustomizingFood(null);
    setActiveEditingCartItem(null);
  };

  // Add customized food item to cart
  const addCustomizedToCart = (
    foodItem: FoodItem,
    quantity: number,
    selectedCustomizations: SelectedCustomizationGroup[],
    specialInstructions?: string,
    cartItemIdToReplace?: string
  ) => {
    if (!foodItem.isAvailable) return;

    const unitPrice = calculateItemPrice(foodItem.price, selectedCustomizations);
    const cartItemId = generateCartItemId(
      foodItem.id,
      selectedCustomizations,
      specialInstructions
    );
    const itemSubtotal = unitPrice * quantity;

    setItems((prev) => {
      let list = [...prev];

      // If updating an existing cart item
      if (cartItemIdToReplace) {
        list = list.filter((it) => it.cartItemId !== cartItemIdToReplace);
      }

      // Check if identical customized item already exists in cart
      const existingIdx = list.findIndex((it) => it.cartItemId === cartItemId);
      if (existingIdx > -1) {
        const existing = list[existingIdx];
        const nextQty = existing.quantity + quantity;
        list[existingIdx] = {
          ...existing,
          quantity: nextQty,
          itemSubtotal: existing.unitPrice * nextQty,
        };
        return list;
      }

      // Otherwise insert new customized item
      return [
        ...list,
        {
          cartItemId,
          foodItem,
          quantity,
          selectedCustomizations,
          specialInstructions,
          unitPrice,
          itemSubtotal,
        },
      ];
    });

    if (!cartItemIdToReplace) {
      setCartBumpTick((prev) => prev + 1);
    }
  };

  // Quick Add (opens customization modal if item has customization groups, or adds standard)
  const addToCart = (foodItem: FoodItem, quantity: number = 1) => {
    if (!foodItem.isAvailable) return;

    // If item has customization options, prompt details popup for optimal user experience
    if (foodItem.customizationGroups && foodItem.customizationGroups.length > 0) {
      openFoodDetails(foodItem);
      return;
    }

    // Direct add without customizations
    addCustomizedToCart(foodItem, quantity, [], undefined);
  };

  // Update item quantity
  const updateQuantity = (cartItemIdOrFoodId: string, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter(
          (item) =>
            item.cartItemId !== cartItemIdOrFoodId &&
            item.foodItem.id !== cartItemIdOrFoodId
        );
      }
      return prev.map((item) => {
        if (
          item.cartItemId === cartItemIdOrFoodId ||
          item.foodItem.id === cartItemIdOrFoodId
        ) {
          const nextQty = Math.min(50, quantity);
          return {
            ...item,
            quantity: nextQty,
            itemSubtotal: item.unitPrice * nextQty,
          };
        }
        return item;
      });
    });
  };

  // Remove item
  const removeFromCart = (cartItemIdOrFoodId: string) => {
    setItems((prev) =>
      prev.filter(
        (item) =>
          item.cartItemId !== cartItemIdOrFoodId &&
          item.foodItem.id !== cartItemIdOrFoodId
      )
    );
  };

  const clearCart = () => {
    setItems([]);
    try {
      sessionStorage.removeItem('foody_cart');
    } catch (e) {
      console.error(e);
    }
  };

  const cartCount = useMemo(() => {
    return items.reduce((sum, item) => sum + item.quantity, 0);
  }, [items]);

  const cartTotal = useMemo(() => {
    return items.reduce(
      (sum, item) =>
        sum + (item.unitPrice ? item.unitPrice * item.quantity : item.foodItem.price * item.quantity),
      0
    );
  }, [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        tableNumber,
        tableToken,
        tableSessionToken,
        isTableLocked,
        setTable,
        consumeTableSession,
        activeCustomizingFood,
        activeEditingCartItem,
        isFoodDetailsOpen,
        openFoodDetails,
        closeFoodDetails,
        addCustomizedToCart,
        addToCart,
        updateQuantity,
        removeFromCart,
        clearCart,
        cartCount,
        cartTotal,
        cartBumpTick,
        isCartOpen,
        setIsCartOpen,
        isCheckoutOpen,
        setIsCheckoutOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
