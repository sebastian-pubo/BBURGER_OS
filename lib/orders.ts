import type { MenuModifierOption, OrderRecord, OrderType, PaymentMethod } from "@/lib/domain";

export type OrdersState = {
  nextOrderNumber: number;
  orders: OrderRecord[];
};

export type CreateOrderInput = {
  orderType: OrderType;
  paymentMethod: PaymentMethod;
  items: Array<{
    menuItemId: string;
    itemName: string;
    quantity: number;
    unitPricePence: number;
    modifiers: MenuModifierOption[];
    notes?: string;
  }>;
};

export const DEFAULT_ORDERS_STATE: OrdersState = {
  nextOrderNumber: 1001,
  orders: [],
};
