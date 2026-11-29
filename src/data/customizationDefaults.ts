import { CustomizationGroup, FoodItem, SelectedCustomizationGroup } from '../types/foody';

// 1. TEA & COFFEE CUSTOMIZATIONS
export const TEA_CUSTOMIZATION_GROUPS: CustomizationGroup[] = [
  {
    id: 'grp-sugar-level',
    name: 'Sugar Level',
    type: 'single',
    required: true,
    displayOrder: 1,
    options: [
      { id: 'opt-sugar-0', name: 'No Sugar', priceDelta: 0, isAvailable: true },
      { id: 'opt-sugar-25', name: '25% Sugar', priceDelta: 0, isAvailable: true },
      { id: 'opt-sugar-50', name: '50% Sugar', priceDelta: 0, isAvailable: true },
      { id: 'opt-sugar-75', name: '75% Sugar', priceDelta: 0, isAvailable: true },
      { id: 'opt-sugar-100', name: '100% Sugar', priceDelta: 0, isAvailable: true },
      { id: 'opt-sugar-extra', name: 'Extra Sugar', priceDelta: 0, isAvailable: true },
    ],
  },
  {
    id: 'grp-milk-level',
    name: 'Milk Level',
    type: 'single',
    required: true,
    displayOrder: 2,
    options: [
      { id: 'opt-milk-none', name: 'No Milk (Black)', priceDelta: 0, isAvailable: true },
      { id: 'opt-milk-less', name: 'Less Milk', priceDelta: 0, isAvailable: true },
      { id: 'opt-milk-normal', name: 'Normal Milk', priceDelta: 0, isAvailable: true },
      { id: 'opt-milk-extra', name: 'Extra Milk', priceDelta: 30, isAvailable: true },
    ],
  },
  {
    id: 'grp-temp-drink',
    name: 'Temperature',
    type: 'single',
    required: true,
    displayOrder: 3,
    options: [
      { id: 'opt-temp-hot', name: 'Hot', priceDelta: 0, isAvailable: true },
      { id: 'opt-temp-warm', name: 'Warm', priceDelta: 0, isAvailable: true },
      { id: 'opt-temp-iced', name: 'Iced', priceDelta: 50, isAvailable: true },
    ],
  },
];

// 2. KOTTU CUSTOMIZATIONS
export const KOTTU_CUSTOMIZATION_GROUPS: CustomizationGroup[] = [
  {
    id: 'grp-kottu-spicy',
    name: 'Spicy Level',
    type: 'single',
    required: true,
    displayOrder: 1,
    options: [
      { id: 'opt-spicy-none', name: 'No Spicy', priceDelta: 0, chillies: 0, isAvailable: true },
      { id: 'opt-spicy-mild', name: 'Mild', priceDelta: 0, chillies: 1, isAvailable: true },
      { id: 'opt-spicy-med', name: 'Medium', priceDelta: 0, chillies: 2, isAvailable: true },
      { id: 'opt-spicy-hot', name: 'Spicy', priceDelta: 0, chillies: 3, isAvailable: true },
      { id: 'opt-spicy-extra', name: 'Extra Spicy', priceDelta: 0, chillies: 4, isAvailable: true },
    ],
  },
  {
    id: 'grp-kottu-portion',
    name: 'Portion Size',
    type: 'single',
    required: true,
    displayOrder: 2,
    options: [
      { id: 'opt-portion-reg', name: 'Regular Portion', priceDelta: 0, isAvailable: true },
      { id: 'opt-portion-small', name: 'Small Portion', priceDelta: -150, isAvailable: true },
      { id: 'opt-portion-large', name: 'Large Portion', priceDelta: 250, isAvailable: true },
    ],
  },
  {
    id: 'grp-kottu-addons',
    name: 'Extra Add-ons',
    type: 'multiple',
    required: false,
    displayOrder: 3,
    options: [
      { id: 'opt-addon-cheese', name: 'Extra Cheese', priceDelta: 200, isAvailable: true },
      { id: 'opt-addon-egg', name: 'Extra Egg', priceDelta: 150, isAvailable: true },
      { id: 'opt-addon-chicken', name: 'Extra Chicken', priceDelta: 250, isAvailable: true },
      { id: 'opt-addon-veg', name: 'Extra Vegetables', priceDelta: 100, isAvailable: true },
      { id: 'opt-addon-sauce', name: 'Extra Sauce', priceDelta: 50, isAvailable: true },
    ],
  },
];

// 3. FRIED RICE CUSTOMIZATIONS
export const FRIED_RICE_CUSTOMIZATION_GROUPS: CustomizationGroup[] = [
  {
    id: 'grp-rice-spicy',
    name: 'Spicy Level',
    type: 'single',
    required: true,
    displayOrder: 1,
    options: [
      { id: 'opt-rice-spicy-none', name: 'No Spicy', priceDelta: 0, chillies: 0, isAvailable: true },
      { id: 'opt-rice-spicy-mild', name: 'Mild', priceDelta: 0, chillies: 1, isAvailable: true },
      { id: 'opt-rice-spicy-med', name: 'Medium', priceDelta: 0, chillies: 2, isAvailable: true },
      { id: 'opt-rice-spicy-hot', name: 'Spicy', priceDelta: 0, chillies: 3, isAvailable: true },
      { id: 'opt-rice-spicy-extra', name: 'Extra Spicy', priceDelta: 0, chillies: 4, isAvailable: true },
    ],
  },
  {
    id: 'grp-rice-portion',
    name: 'Portion Size',
    type: 'single',
    required: true,
    displayOrder: 2,
    options: [
      { id: 'opt-rice-portion-reg', name: 'Regular (1 Person)', priceDelta: 0, isAvailable: true },
      { id: 'opt-rice-portion-small', name: 'Small Portion', priceDelta: -150, isAvailable: true },
      { id: 'opt-rice-portion-large', name: 'Large (Sharing)', priceDelta: 350, isAvailable: true },
    ],
  },
  {
    id: 'grp-rice-extras',
    name: 'Extras',
    type: 'multiple',
    required: false,
    displayOrder: 3,
    options: [
      { id: 'opt-rice-extra-egg', name: 'Extra Egg', priceDelta: 100, isAvailable: true },
      { id: 'opt-rice-extra-chicken', name: 'Extra Chicken', priceDelta: 250, isAvailable: true },
      { id: 'opt-rice-extra-veg', name: 'Extra Vegetables', priceDelta: 100, isAvailable: true },
      { id: 'opt-rice-extra-sauce', name: 'Extra Chilli Paste / Sauce', priceDelta: 50, isAvailable: true },
    ],
  },
];

// 4. ICE CREAM & SUNDAE CUSTOMIZATIONS
export const ICE_CREAM_CUSTOMIZATION_GROUPS: CustomizationGroup[] = [
  {
    id: 'grp-ice-flavour',
    name: 'Flavour',
    type: 'single',
    required: true,
    displayOrder: 1,
    options: [
      { id: 'opt-ice-vanilla', name: 'Vanilla', priceDelta: 0, isAvailable: true },
      { id: 'opt-ice-chocolate', name: 'Chocolate', priceDelta: 0, isAvailable: true },
      { id: 'opt-ice-strawberry', name: 'Strawberry', priceDelta: 0, isAvailable: true },
      { id: 'opt-ice-mango', name: 'Mango', priceDelta: 20, isAvailable: true },
      { id: 'opt-ice-butterscotch', name: 'Butterscotch', priceDelta: 30, isAvailable: true },
    ],
  },
  {
    id: 'grp-ice-scoops',
    name: 'Scoops',
    type: 'single',
    required: true,
    displayOrder: 2,
    options: [
      { id: 'opt-scoop-1', name: '1 Scoop', priceDelta: 0, isAvailable: true },
      { id: 'opt-scoop-2', name: '2 Scoops (Double Scoop)', priceDelta: 100, isAvailable: true },
      { id: 'opt-scoop-extra', name: 'Extra Scoop', priceDelta: 150, isAvailable: true },
    ],
  },
  {
    id: 'grp-ice-serving',
    name: 'Serving Type',
    type: 'single',
    required: true,
    displayOrder: 3,
    options: [
      { id: 'opt-serving-cup', name: 'Cup', priceDelta: 0, isAvailable: true },
      { id: 'opt-serving-cone', name: 'Crispy Waffle Cone', priceDelta: 50, isAvailable: true },
    ],
  },
  {
    id: 'grp-ice-toppings',
    name: 'Ice Cream Toppings',
    type: 'multiple',
    required: false,
    displayOrder: 4,
    options: [
      { id: 'opt-top-choc-topping', name: 'Chocolate Topping', priceDelta: 100, isAvailable: true },
      { id: 'opt-top-straw-topping', name: 'Strawberry Topping', priceDelta: 100, isAvailable: true },
      { id: 'opt-top-choc-sauce', name: 'Chocolate Sauce', priceDelta: 50, isAvailable: true },
      { id: 'opt-top-caramel', name: 'Caramel Sauce', priceDelta: 50, isAvailable: true },
      { id: 'opt-top-sprinkles', name: 'Rainbow Sprinkles', priceDelta: 40, isAvailable: true },
      { id: 'opt-top-nuts', name: 'Roasted Cashew Nuts', priceDelta: 80, isAvailable: true },
      { id: 'opt-top-chips', name: 'Chocolate Chips', priceDelta: 60, isAvailable: true },
    ],
  },
];

// 5. BIRIYANI CUSTOMIZATIONS
export const BIRIYANI_CUSTOMIZATION_GROUPS: CustomizationGroup[] = [
  {
    id: 'grp-biriyani-spicy',
    name: 'Spicy Level',
    type: 'single',
    required: true,
    displayOrder: 1,
    options: [
      { id: 'opt-bir-mild', name: 'Mild', priceDelta: 0, chillies: 1, isAvailable: true },
      { id: 'opt-bir-med', name: 'Medium', priceDelta: 0, chillies: 2, isAvailable: true },
      { id: 'opt-bir-hot', name: 'Spicy', priceDelta: 0, chillies: 3, isAvailable: true },
      { id: 'opt-bir-extra', name: 'Extra Spicy', priceDelta: 0, chillies: 4, isAvailable: true },
    ],
  },
  {
    id: 'grp-biriyani-portion',
    name: 'Portion Size',
    type: 'single',
    required: true,
    displayOrder: 2,
    options: [
      { id: 'opt-bir-portion-reg', name: 'Regular (1 Person)', priceDelta: 0, isAvailable: true },
      { id: 'opt-bir-portion-large', name: 'Large (Sharing)', priceDelta: 400, isAvailable: true },
    ],
  },
  {
    id: 'grp-biriyani-extras',
    name: 'Extras',
    type: 'multiple',
    required: false,
    displayOrder: 3,
    options: [
      { id: 'opt-bir-egg', name: 'Extra Boiled Egg', priceDelta: 100, isAvailable: true },
      { id: 'opt-bir-gravy', name: 'Extra Dum Gravy Cup', priceDelta: 50, isAvailable: true },
      { id: 'opt-bir-chicken', name: 'Extra Chicken Piece', priceDelta: 300, isAvailable: true },
    ],
  },
];

// 6. NOODLES CUSTOMIZATIONS
export const NOODLES_CUSTOMIZATION_GROUPS: CustomizationGroup[] = [
  {
    id: 'grp-nood-spicy',
    name: 'Spicy Level',
    type: 'single',
    required: true,
    displayOrder: 1,
    options: [
      { id: 'opt-nood-mild', name: 'Mild', priceDelta: 0, chillies: 1, isAvailable: true },
      { id: 'opt-nood-med', name: 'Medium', priceDelta: 0, chillies: 2, isAvailable: true },
      { id: 'opt-nood-hot', name: 'Spicy', priceDelta: 0, chillies: 3, isAvailable: true },
      { id: 'opt-nood-extra', name: 'Extra Spicy', priceDelta: 0, chillies: 4, isAvailable: true },
    ],
  },
  {
    id: 'grp-nood-protein',
    name: 'Protein Selection',
    type: 'single',
    required: true,
    displayOrder: 2,
    options: [
      { id: 'opt-nood-prot-chicken', name: 'Chicken Slivers', priceDelta: 0, isAvailable: true },
      { id: 'opt-nood-prot-egg', name: 'Double Egg (No Meat)', priceDelta: 0, isAvailable: true },
      { id: 'opt-nood-prot-prawns', name: 'Fresh Ocean Prawns', priceDelta: 250, isAvailable: true },
    ],
  },
  {
    id: 'grp-nood-extras',
    name: 'Extras',
    type: 'multiple',
    required: false,
    displayOrder: 3,
    options: [
      { id: 'opt-nood-extra-egg', name: 'Extra Fried Egg', priceDelta: 100, isAvailable: true },
      { id: 'opt-nood-extra-veg', name: 'Extra Crunchy Vegetables', priceDelta: 100, isAvailable: true },
    ],
  },
];

// 7. HOPPERS CUSTOMIZATIONS
export const HOPPERS_CUSTOMIZATION_GROUPS: CustomizationGroup[] = [
  {
    id: 'grp-hop-type',
    name: 'Preparation Style',
    type: 'single',
    required: true,
    displayOrder: 1,
    options: [
      { id: 'opt-hop-crispy', name: 'Extra Crispy Edges', priceDelta: 0, isAvailable: true },
      { id: 'opt-hop-soft', name: 'Soft & Pillowy', priceDelta: 0, isAvailable: true },
    ],
  },
  {
    id: 'grp-hop-sambol',
    name: 'Sambol Preference',
    type: 'single',
    required: true,
    displayOrder: 2,
    options: [
      { id: 'opt-hop-pol', name: 'Spicy Pol Sambol (Coconut)', priceDelta: 0, isAvailable: true },
      { id: 'opt-hop-seeni', name: 'Sweet Seeni Sambol (Caramelized Onion)', priceDelta: 0, isAvailable: true },
      { id: 'opt-hop-katta', name: 'Fiery Katta Sambol (Lunu Miris)', priceDelta: 0, chillies: 3, isAvailable: true },
    ],
  },
];

/**
 * Get intelligent default customization groups for a given food item
 * based on its name and category
 */
export function getDefaultCustomizationsForFood(foodItem: {
  name?: string;
  categoryName?: string;
  categoryId?: string;
}): CustomizationGroup[] {
  const name = (foodItem.name || '').toLowerCase();
  const cat = (foodItem.categoryName || foodItem.categoryId || '').toLowerCase();

  // Tea & Coffee
  if (name.includes('tea') || name.includes('coffee') || name.includes('brew')) {
    return JSON.parse(JSON.stringify(TEA_CUSTOMIZATION_GROUPS));
  }

  // Kottu
  if (name.includes('kottu')) {
    return JSON.parse(JSON.stringify(KOTTU_CUSTOMIZATION_GROUPS));
  }

  // Fried Rice
  if (name.includes('fried rice') || (name.includes('rice') && !name.includes('curry') && !name.includes('biriyani'))) {
    return JSON.parse(JSON.stringify(FRIED_RICE_CUSTOMIZATION_GROUPS));
  }

  // Biriyani
  if (name.includes('biriyani')) {
    return JSON.parse(JSON.stringify(BIRIYANI_CUSTOMIZATION_GROUPS));
  }

  // Noodles
  if (name.includes('noodles')) {
    return JSON.parse(JSON.stringify(NOODLES_CUSTOMIZATION_GROUPS));
  }

  // Hoppers
  if (name.includes('hopper')) {
    return JSON.parse(JSON.stringify(HOPPERS_CUSTOMIZATION_GROUPS));
  }

  // Ice Cream & Falooda
  if (cat.includes('dessert') || name.includes('ice cream') || name.includes('sundae') || name.includes('falooda')) {
    return JSON.parse(JSON.stringify(ICE_CREAM_CUSTOMIZATION_GROUPS));
  }

  // Default spicy level for savory Sri Lankan dishes (Devilled, Curries)
  if (name.includes('devilled') || name.includes('curry')) {
    return [
      {
        id: 'grp-curry-spicy',
        name: 'Spicy Level',
        type: 'single',
        required: true,
        displayOrder: 1,
        options: [
          { id: 'opt-spicy-mild', name: 'Mild', priceDelta: 0, chillies: 1, isAvailable: true },
          { id: 'opt-spicy-med', name: 'Medium', priceDelta: 0, chillies: 2, isAvailable: true },
          { id: 'opt-spicy-hot', name: 'Spicy', priceDelta: 0, chillies: 3, isAvailable: true },
          { id: 'opt-spicy-extra', name: 'Extra Spicy', priceDelta: 0, chillies: 4, isAvailable: true },
        ],
      },
    ];
  }

  return [];
}

/**
 * Calculate dynamic unit price from base price and chosen options
 */
export function calculateItemPrice(basePrice: number, selected: SelectedCustomizationGroup[]): number {
  let total = basePrice;
  if (!Array.isArray(selected)) return total;

  for (const group of selected) {
    if (Array.isArray(group.selectedOptions)) {
      for (const opt of group.selectedOptions) {
        total += Number(opt.priceDelta || 0);
      }
    }
  }
  return Math.max(0, total);
}

/**
 * Generate a unique cart item ID based on food ID + serialized customizations
 * Ensures different customizations of the same item stay separate in cart
 */
export function generateCartItemId(
  foodId: string,
  selected: SelectedCustomizationGroup[],
  specialInstructions?: string
): string {
  const parts: string[] = [foodId];

  // Sort and serialize selected options
  const sorted = [...selected].sort((a, b) => a.groupId.localeCompare(b.groupId));
  for (const grp of sorted) {
    const optIds = grp.selectedOptions.map((o) => o.optionId).sort().join(',');
    parts.push(`${grp.groupId}:${optIds}`);
  }

  if (specialInstructions?.trim()) {
    parts.push(`notes:${specialInstructions.trim().toLowerCase()}`);
  }

  return parts.join('__');
}

/**
 * Format a human-readable summary of selected customizations
 */
export function formatCustomizationSummary(selected: SelectedCustomizationGroup[]): string {
  if (!Array.isArray(selected) || selected.length === 0) return '';

  return selected
    .map((grp) => {
      const opts = grp.selectedOptions.map((o) => o.name).join(', ');
      return `${grp.groupName}: ${opts}`;
    })
    .join(' • ');
}

/**
 * Clean and format customer phone for WhatsApp Click-to-Chat URL
 * e.g. 0771234567 -> 94771234567
 */
export function formatPhoneForWhatsApp(phone: string): string {
  let cleaned = (phone || '').replace(/[^0-9]/g, '');
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    cleaned = '94' + cleaned.substring(1);
  } else if (cleaned.length === 9 && !cleaned.startsWith('94')) {
    cleaned = '94' + cleaned;
  }
  return cleaned;
}

/**
 * Generate official FOODY final itemized WhatsApp bill
 * Matching the exact specification in Section 7
 */
export function generateFinalBillText(
  order: {
    id: string;
    customerName: string;
    customerPhone: string;
    tableNumber: string;
    items: Array<{
      name: string;
      quantity: number;
      basePrice?: number;
      unitPrice?: number;
      price: number;
      lineTotal?: number;
      subtotal: number;
      selectedCustomizations?: SelectedCustomizationGroup[];
    }>;
    subtotal: number;
    taxes?: number;
    serviceCharge?: number;
    discount?: number;
    totalAmount: number;
    status: string;
  },
  settings?: {
    restaurantName?: string;
    tagline?: string;
    currency?: string;
  }
): string {
  const brandName = (settings?.restaurantName || 'FOODY').toUpperCase();
  const cleanTable = order.tableNumber.replace(/[^0-9]/g, '') || order.tableNumber.replace(/^Table\s*/i, '');
  const currency = settings?.currency || 'Rs.';

  let out = `${brandName} RESTAURANT\nFINAL BILL\n\n`;
  out += `Order ID: ${order.id}\n`;
  out += `Table: ${cleanTable}\n\n`;
  out += `Customer: ${order.customerName}\n\n`;
  out += `--------------------------------\n\n`;

  order.items.forEach((item, index) => {
    const qty = item.quantity || 1;
    const base = typeof item.basePrice === 'number' ? item.basePrice : item.price;
    const unitPrice = typeof item.unitPrice === 'number' ? item.unitPrice : item.price;
    const lineTotal = typeof item.lineTotal === 'number' ? item.lineTotal : item.subtotal;

    out += `${index + 1}. ${item.name} × ${qty}\n\n`;
    out += `Base Price: ${currency} ${base.toLocaleString('en-US')}\n`;

    // Extras
    if (item.selectedCustomizations && Array.isArray(item.selectedCustomizations)) {
      item.selectedCustomizations.forEach((grp) => {
        if (Array.isArray(grp.selectedOptions)) {
          grp.selectedOptions.forEach((opt) => {
            if (opt.priceDelta && opt.priceDelta > 0) {
              out += `${opt.name}: +${currency} ${opt.priceDelta.toLocaleString('en-US')}\n`;
            } else if (opt.priceDelta && opt.priceDelta < 0) {
              out += `${opt.name}: -${currency} ${Math.abs(opt.priceDelta).toLocaleString('en-US')}\n`;
            }
          });
        }
      });
    }

    out += `\nUnit Price: ${currency} ${unitPrice.toLocaleString('en-US')}\n\n`;
    out += `Total: ${currency} ${lineTotal.toLocaleString('en-US')}\n\n`;
    out += `--------------------------------\n\n`;
  });

  const subtotal = order.subtotal || order.totalAmount;
  out += `SUBTOTAL: ${currency} ${subtotal.toLocaleString('en-US')}\n\n`;

  if (order.taxes && order.taxes > 0) {
    out += `Taxes: ${currency} ${order.taxes.toLocaleString('en-US')}\n`;
  }
  if (order.serviceCharge && order.serviceCharge > 0) {
    out += `Service Charge: ${currency} ${order.serviceCharge.toLocaleString('en-US')}\n`;
  }
  if (order.discount && order.discount > 0) {
    out += `Discount: -${currency} ${order.discount.toLocaleString('en-US')}\n`;
  }

  out += `FINAL TOTAL: ${currency} ${order.totalAmount.toLocaleString('en-US')}\n\n`;
  out += `Order Status: Completed\n\n`;
  out += `Thank you for dining at ${brandName}!\n\n`;
  out += `Fresh Food, Delicious Moments.`;

  return out;
}
