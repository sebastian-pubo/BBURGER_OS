import { promises as fs } from "node:fs";
import path from "node:path";
import { buildLineTotal, buildOrderTotals, type OrderLine, type OrderRecord, type OrderStatus } from "@/lib/domain";
import { DEFAULT_ORDERS_STATE, type CreateOrderInput, type OrdersState } from "@/lib/orders";

const DATA_DIRECTORY = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIRECTORY, "orders.json");
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

let writeQueue = Promise.resolve();

function hasSupabaseConfig() {
  return Boolean(SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY);
}

function getSupabaseHeaders() {
  return {
    apikey: SUPABASE_SERVICE_ROLE_KEY ?? "",
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY ?? ""}`,
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
}

type SupabaseOrderRow = {
  id: string;
  order_number: number;
  order_type: "takeaway" | "delivery";
  status: OrderStatus;
  payment_method: "cash" | "card";
  subtotal_pence: number;
  tax_pence: number;
  total_pence: number;
  created_at: string;
  updated_at: string;
  order_items?: Array<{
    id: string;
    menu_item_id: string | null;
    item_name: string;
    quantity: number;
    unit_price_pence: number;
    line_total_pence: number;
    notes: string | null;
    order_item_options?: Array<{
      id: string;
      option_name: string;
      price_delta_pence: number;
    }>;
  }>;
};

async function ensureDataFile() {
  await fs.mkdir(DATA_DIRECTORY, { recursive: true });

  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.writeFile(DATA_FILE, `${JSON.stringify(DEFAULT_ORDERS_STATE, null, 2)}\n`, "utf8");
  }
}

async function readFileState() {
  await ensureDataFile();

  try {
    const raw = await fs.readFile(DATA_FILE, "utf8");
    const parsed = JSON.parse(raw) as Partial<OrdersState>;
    return {
      nextOrderNumber:
        typeof parsed.nextOrderNumber === "number" ? parsed.nextOrderNumber : DEFAULT_ORDERS_STATE.nextOrderNumber,
      orders: Array.isArray(parsed.orders) ? parsed.orders : DEFAULT_ORDERS_STATE.orders,
    } satisfies OrdersState;
  } catch {
    return DEFAULT_ORDERS_STATE;
  }
}

function writeFileState(state: OrdersState) {
  writeQueue = writeQueue.then(async () => {
    await ensureDataFile();
    await fs.writeFile(DATA_FILE, `${JSON.stringify(state, null, 2)}\n`, "utf8");
  });

  return writeQueue;
}

function mapOrderRow(row: SupabaseOrderRow): OrderRecord {
  return {
    id: row.id,
    orderNumber: row.order_number,
    orderType: row.order_type,
    status: row.status,
    paymentMethod: row.payment_method,
    subtotalPence: row.subtotal_pence,
    taxPence: row.tax_pence,
    totalPence: row.total_pence,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    items: (row.order_items ?? []).map((item) => ({
      id: item.id,
      menuItemId: item.menu_item_id ?? "",
      itemName: item.item_name,
      quantity: item.quantity,
      unitPricePence: item.unit_price_pence,
      lineTotalPence: item.line_total_pence,
      notes: item.notes ?? undefined,
      modifiers: (item.order_item_options ?? []).map((option) => ({
        id: option.id,
        name: option.option_name,
        priceDeltaPence: option.price_delta_pence,
      })),
    })),
  };
}

async function listSupabaseOrdersState(): Promise<OrdersState> {
  const params = new URLSearchParams({
    select:
      "id,order_number,order_type,status,payment_method,subtotal_pence,tax_pence,total_pence,created_at,updated_at,order_items(id,menu_item_id,item_name,quantity,unit_price_pence,line_total_pence,notes,order_item_options(id,option_name,price_delta_pence))",
    order: "order_number.desc",
  });

  const response = await fetch(`${SUPABASE_URL}/rest/v1/orders?${params.toString()}`, {
    headers: getSupabaseHeaders(),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`Supabase list failed: ${response.status}`);
  }

  const rows = (await response.json()) as SupabaseOrderRow[];
  const nextOrderNumber = (rows[0]?.order_number ?? 1000) + 1;

  return {
    nextOrderNumber,
    orders: rows.map(mapOrderRow),
  };
}

async function createSupabaseOrder(input: CreateOrderInput) {
  const createdAt = new Date().toISOString();
  const orderItems: OrderLine[] = input.items.map((item, index) => ({
    id: `draft-${index + 1}`,
    menuItemId: item.menuItemId,
    itemName: item.itemName,
    quantity: item.quantity,
    unitPricePence: item.unitPricePence,
    modifiers: item.modifiers,
    notes: item.notes,
    lineTotalPence: buildLineTotal(item.unitPricePence, item.quantity, item.modifiers),
  }));
  const totals = buildOrderTotals(orderItems);

  const orderResponse = await fetch(`${SUPABASE_URL}/rest/v1/orders?select=*`, {
    method: "POST",
    headers: getSupabaseHeaders(),
    body: JSON.stringify({
      order_type: input.orderType,
      status: "new",
      payment_method: input.paymentMethod,
      subtotal_pence: totals.subtotalPence,
      tax_pence: totals.taxPence,
      total_pence: totals.totalPence,
      created_at: createdAt,
      updated_at: createdAt,
    }),
  });

  if (!orderResponse.ok) {
    throw new Error(`Supabase order create failed: ${orderResponse.status}`);
  }

  const [createdOrder] = (await orderResponse.json()) as SupabaseOrderRow[];
  const insertedItems: Array<NonNullable<SupabaseOrderRow["order_items"]>[number]> = [];

  for (const item of orderItems) {
    const itemResponse = await fetch(`${SUPABASE_URL}/rest/v1/order_items?select=*`, {
      method: "POST",
      headers: getSupabaseHeaders(),
      body: JSON.stringify({
        order_id: createdOrder.id,
        menu_item_id: item.menuItemId,
        item_name: item.itemName,
        unit_price_pence: item.unitPricePence,
        quantity: item.quantity,
        line_total_pence: item.lineTotalPence,
        notes: item.notes ?? null,
      }),
    });

    if (!itemResponse.ok) {
      throw new Error(`Supabase order item create failed: ${itemResponse.status}`);
    }

    const [createdItem] = (await itemResponse.json()) as NonNullable<SupabaseOrderRow["order_items"]>;
    const insertedOptions: Array<{ id: string; option_name: string; price_delta_pence: number }> = [];

    for (const modifier of item.modifiers) {
      const optionResponse = await fetch(`${SUPABASE_URL}/rest/v1/order_item_options?select=*`, {
        method: "POST",
        headers: getSupabaseHeaders(),
        body: JSON.stringify({
          order_item_id: createdItem.id,
          option_name: modifier.name,
          price_delta_pence: modifier.priceDeltaPence,
        }),
      });

      if (!optionResponse.ok) {
        throw new Error(`Supabase order item option create failed: ${optionResponse.status}`);
      }

      const [createdOption] = (await optionResponse.json()) as Array<{
        id: string;
        option_name: string;
        price_delta_pence: number;
      }>;
      insertedOptions.push(createdOption);
    }

    insertedItems.push({
      ...createdItem,
      order_item_options: insertedOptions,
    });
  }

  return mapOrderRow({
    ...createdOrder,
    order_items: insertedItems,
  });
}

async function updateSupabaseOrderStatus(orderId: string, status: OrderStatus) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/orders?id=eq.${orderId}&select=*`, {
    method: "PATCH",
    headers: getSupabaseHeaders(),
    body: JSON.stringify({
      status,
      updated_at: new Date().toISOString(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Supabase order update failed: ${response.status}`);
  }

  const [updatedOrder] = (await response.json()) as SupabaseOrderRow[];
  const state = await listSupabaseOrdersState();
  return state.orders.find((order) => order.id === updatedOrder.id) ?? mapOrderRow(updatedOrder);
}

async function clearSupabaseOrders() {
  await fetch(`${SUPABASE_URL}/rest/v1/order_item_options?order_item_id=not.is.null`, {
    method: "DELETE",
    headers: getSupabaseHeaders(),
  });
  await fetch(`${SUPABASE_URL}/rest/v1/order_items?order_id=not.is.null`, {
    method: "DELETE",
    headers: getSupabaseHeaders(),
  });
  await fetch(`${SUPABASE_URL}/rest/v1/orders?id=not.is.null`, {
    method: "DELETE",
    headers: getSupabaseHeaders(),
  });
}

async function createFileOrder(input: CreateOrderInput) {
  const state = await readFileState();
  const createdAt = new Date().toISOString();
  const items: OrderLine[] = input.items.map((item, index) => ({
    id: `${state.nextOrderNumber}-${index + 1}`,
    menuItemId: item.menuItemId,
    itemName: item.itemName,
    quantity: item.quantity,
    unitPricePence: item.unitPricePence,
    modifiers: item.modifiers,
    notes: item.notes,
    lineTotalPence: buildLineTotal(item.unitPricePence, item.quantity, item.modifiers),
  }));

  const totals = buildOrderTotals(items);
  const order: OrderRecord = {
    id: crypto.randomUUID(),
    orderNumber: state.nextOrderNumber,
    orderType: input.orderType,
    paymentMethod: input.paymentMethod,
    status: "new",
    items,
    ...totals,
    createdAt,
    updatedAt: createdAt,
  };

  await writeFileState({
    nextOrderNumber: state.nextOrderNumber + 1,
    orders: [order, ...state.orders],
  });

  return order;
}

async function updateFileOrderStatus(orderId: string, status: OrderStatus) {
  const state = await readFileState();
  let updatedOrder: OrderRecord | null = null;
  const orders = state.orders.map((order) => {
    if (order.id !== orderId) {
      return order;
    }

    updatedOrder = {
      ...order,
      status,
      updatedAt: new Date().toISOString(),
    };
    return updatedOrder;
  });

  await writeFileState({
    ...state,
    orders,
  });

  if (!updatedOrder) {
    throw new Error("Order not found");
  }

  return updatedOrder;
}

export async function listOrdersState() {
  if (hasSupabaseConfig()) {
    try {
      return await listSupabaseOrdersState();
    } catch {
      return readFileState();
    }
  }

  return readFileState();
}

export async function createServerOrder(input: CreateOrderInput) {
  if (hasSupabaseConfig()) {
    try {
      return await createSupabaseOrder(input);
    } catch {
      return createFileOrder(input);
    }
  }

  return createFileOrder(input);
}

export async function updateServerOrderStatus(orderId: string, status: OrderStatus) {
  if (hasSupabaseConfig()) {
    try {
      return await updateSupabaseOrderStatus(orderId, status);
    } catch {
      return updateFileOrderStatus(orderId, status);
    }
  }

  return updateFileOrderStatus(orderId, status);
}

export async function clearServerOrders() {
  if (hasSupabaseConfig()) {
    try {
      await clearSupabaseOrders();
      return;
    } catch {
      await writeFileState(DEFAULT_ORDERS_STATE);
      return;
    }
  }

  await writeFileState(DEFAULT_ORDERS_STATE);
}
