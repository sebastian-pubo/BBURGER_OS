import { DEFAULT_ORDERS_STATE, type CreateOrderInput, type OrdersState } from "@/lib/orders";
import type { OrderRecord, OrderStatus } from "@/lib/domain";

const CACHE_KEY = "bburger-os-orders-cache-v2";
const REFRESH_INTERVAL_MS = 2000;

function persistCache(state: OrdersState) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(CACHE_KEY, JSON.stringify(state));
  window.dispatchEvent(new Event("bburger-orders-updated"));
}

function readCache() {
  if (typeof window === "undefined") {
    return DEFAULT_ORDERS_STATE;
  }

  const raw = window.localStorage.getItem(CACHE_KEY);
  if (!raw) {
    return DEFAULT_ORDERS_STATE;
  }

  try {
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

async function fetchJson<T>(input: RequestInfo, init?: RequestInit) {
  const response = await fetch(input, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(payload?.error ?? `Request failed with status ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function readOrdersState(): Promise<OrdersState> {
  try {
    const state = await fetchJson<OrdersState>("/api/orders");
    persistCache(state);
    return state;
  } catch {
    return readCache();
  }
}

export function subscribeToOrdersStore(callback: () => void) {
  if (typeof window === "undefined") {
    return () => undefined;
  }

  const onStorage = (event: StorageEvent) => {
    if (event.key === CACHE_KEY) {
      callback();
    }
  };

  const onWindowEvent = () => callback();
  const onVisible = () => {
    if (document.visibilityState === "visible") {
      callback();
    }
  };

  const timer = window.setInterval(() => callback(), REFRESH_INTERVAL_MS);
  window.addEventListener("storage", onStorage);
  window.addEventListener("bburger-orders-updated", onWindowEvent);
  window.addEventListener("focus", onWindowEvent);
  document.addEventListener("visibilitychange", onVisible);

  return () => {
    window.clearInterval(timer);
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("bburger-orders-updated", onWindowEvent);
    window.removeEventListener("focus", onWindowEvent);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

export async function createOrder(input: CreateOrderInput): Promise<OrderRecord> {
  const order = await fetchJson<OrderRecord>("/api/orders", {
    method: "POST",
    body: JSON.stringify(input),
  });
  const state = await readOrdersState();
  persistCache(state);
  return order;
}

export async function updateOrderStatus(orderId: string, status: OrderStatus): Promise<OrderRecord> {
  const order = await fetchJson<OrderRecord>(`/api/orders/${orderId}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
  const state = await readOrdersState();
  persistCache(state);
  return order;
}

export async function clearOrders() {
  await fetchJson<{ ok: true }>("/api/orders", {
    method: "DELETE",
  });
  persistCache(DEFAULT_ORDERS_STATE);
}
