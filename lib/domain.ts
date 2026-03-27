export type OrderType = "takeaway" | "delivery";
export type PaymentMethod = "cash" | "card";
export type OrderStatus = "new" | "preparing" | "ready" | "completed" | "cancelled";

export type MenuModifierOption = {
  id: string;
  name: string;
  priceDeltaPence: number;
};

export type MenuModifierGroup = {
  id: string;
  name: string;
  selection: "single" | "multiple";
  options: MenuModifierOption[];
};

export type MenuItem = {
  id: string;
  squareToken: string;
  name: string;
  variationName: string;
  description: string;
  category: string;
  pricePence: number;
  modifierGroupIds: string[];
};

export type OrderLine = {
  id: string;
  menuItemId: string;
  itemName: string;
  quantity: number;
  unitPricePence: number;
  modifiers: MenuModifierOption[];
  notes?: string;
  lineTotalPence: number;
};

export type OrderRecord = {
  id: string;
  orderNumber: number;
  orderType: OrderType;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  items: OrderLine[];
  subtotalPence: number;
  taxPence: number;
  totalPence: number;
  createdAt: string;
  updatedAt: string;
};

export const brand = {
  name: "BBURGER",
  tagline: "Press Start to Eat",
  heroLine: "Smash burgers and fries with arcade energy.",
  seoTitle: "BBURGER | Order Now for Juicy Smash Burgers",
  websiteUrl: "https://www.bburgertruck.com",
  websiteLabel: "www.bburgertruck.com",
  address: "95 Lever Street, Bolton, England, BL3 1BA",
  phone: "07759202567",
  email: "Info@bburgertruck.com",
  hours: [
    { day: "Friday", hours: "4pm - 10pm" },
    { day: "Saturday", hours: "12pm - 10pm" },
  ],
  social: {
    instagram: "https://www.instagram.com/bburgerltd?igsh=ZXJtcW93Z3NnMXVr&utm_source=qr",
    facebook: "https://www.facebook.com/share/18QMS8zL7h/?mibextid=wwXIfr",
  },
  logoUrl:
    "https://images.squarespace-cdn.com/content/v1/69845151e693c3180d9aae0f/cf5ae155-bdb9-4dec-8ce7-cbab83d54c10/Logo+No+Background.png",
};

export const taxRate = 0;

export const menuModifierGroups: MenuModifierGroup[] = [
  {
    id: "burger-toppings",
    name: "Burger Modifiers",
    selection: "multiple",
    options: [
      { id: "egg", name: "Egg", priceDeltaPence: 100 },
      { id: "guacamole", name: "Guacamole", priceDeltaPence: 150 },
      { id: "bbq-chicken", name: "BBQ Chicken", priceDeltaPence: 250 },
      { id: "extra-chicken-crunch", name: "Extra Chicken Crunch", priceDeltaPence: 450 },
      { id: "extra-beef-burger", name: "Extra Beef Burger", priceDeltaPence: 350 },
      { id: "extra-cheese", name: "Extra Cheese", priceDeltaPence: 100 },
      { id: "pico-de-gallo", name: "Pico De Gallo", priceDeltaPence: 100 },
      { id: "jalapeno", name: "Jalapeno", priceDeltaPence: 75 },
      { id: "fried-plantain", name: "Fried Plantain", priceDeltaPence: 150 },
      { id: "vegan-chilli", name: "Vegan Chilli", priceDeltaPence: 250 },
      { id: "chimichurri-sauce", name: "Chimichurri Sauce", priceDeltaPence: 100 },
    ],
  },
  {
    id: "fries-toppings",
    name: "Loaded Fries Modifiers",
    selection: "multiple",
    options: [
      { id: "fries-bbq-chicken", name: "BBQ Chicken", priceDeltaPence: 250 },
      { id: "fries-cheese", name: "Cheese", priceDeltaPence: 100 },
      { id: "fries-crispy-onions", name: "Crispy Onions", priceDeltaPence: 100 },
      { id: "fries-pico-de-gallo", name: "Pico De Gallo", priceDeltaPence: 100 },
      { id: "fries-fried-plantain", name: "Fried Plantain", priceDeltaPence: 150 },
      { id: "fries-guacamole", name: "Guacamole", priceDeltaPence: 150 },
      { id: "fries-slaw", name: "Slaw", priceDeltaPence: 150 },
      { id: "fries-jalapenos", name: "Jalapenos", priceDeltaPence: 75 },
      { id: "fries-vegan-chilli", name: "Vegan Chilli", priceDeltaPence: 250 },
    ],
  },
];

export const menuItems: MenuItem[] = [
  {
    id: "bburger",
    squareToken: "ZWXZF5N4TEHEIPJD24MTUZGC",
    name: "BBURGER",
    variationName: "Regular",
    description:
      "A perfectly seared house smash burger served on a soft bun, topped with melted cheese, sweet caramelised onion and drizzled with our signature BBURGER sauce.",
    category: "Smash Burgers",
    pricePence: 850,
    modifierGroupIds: ["burger-toppings"],
  },
  {
    id: "chicken-crunch",
    squareToken: "3PKYS2VQ6AY43L2WMPG6YJ3X",
    name: "Chicken Crunch",
    variationName: "Regular",
    description:
      "Crispy chicken burger topped with a blend of sweet green chili sauce and garlic guasacaca sauce, finished with melted cheese and crunchy slaw.",
    category: "Smash Burgers",
    pricePence: 850,
    modifierGroupIds: ["burger-toppings"],
  },
  {
    id: "loaded-fries",
    squareToken: "LOP7NIO55OUDMUBEOWDASPYI",
    name: "Loaded Fries",
    variationName: "Regular",
    description:
      "Crispy homemade house fries drizzled with our BBURGER sauce, topped with fresh spring onions and aromatic coriander, and finished with your choice of additional toppings.",
    category: "Loaded Fries",
    pricePence: 350,
    modifierGroupIds: ["fries-toppings"],
  },
];

export function formatMoney(pence: number) {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
  }).format(pence / 100);
}

export function buildLineTotal(unitPricePence: number, quantity: number, modifiers: MenuModifierOption[]) {
  const modifierTotal = modifiers.reduce((sum, modifier) => sum + modifier.priceDeltaPence, 0);
  return (unitPricePence + modifierTotal) * quantity;
}

export function buildOrderTotals(items: OrderLine[]) {
  const subtotalPence = items.reduce((sum, item) => sum + item.lineTotalPence, 0);
  const taxPence = Math.round(subtotalPence * taxRate);
  return {
    subtotalPence,
    taxPence,
    totalPence: subtotalPence + taxPence,
  };
}