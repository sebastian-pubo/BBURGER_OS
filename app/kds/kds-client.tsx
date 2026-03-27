"use client";

import { useEffect, useMemo, useState } from "react";
import { brand, formatMoney, type OrderRecord, type OrderStatus } from "@/lib/domain";
import { readOrdersState, subscribeToOrdersStore, updateOrderStatus } from "@/lib/order-store";

function getElapsed(createdAt: string, now: number, stopAt?: string) {
  const startTime = new Date(createdAt).getTime();
  const endTime = stopAt ? new Date(stopAt).getTime() : now;
  const diffMs = Math.max(1000, endTime - startTime);
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600)
    .toString()
    .padStart(2, "0");
  const minutes = Math.floor((totalSeconds % 3600) / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

function formatHistoryDate(dateValue: string) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(dateValue));
}

function formatOrderTime(dateValue: string) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(dateValue));
}

function nextStatuses(status: OrderStatus) {
  if (status === "new") return ["preparing", "cancelled"] as const;
  if (status === "preparing") return ["ready", "cancelled"] as const;
  if (status === "ready") return ["completed"] as const;
  return [] as const;
}

export default function KdsClient() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;

    const sync = async () => {
      const state = await readOrdersState();
      if (active) {
        setOrders(state.orders);
      }
    };

    void sync();
    const unsubscribe = subscribeToOrdersStore(() => {
      void sync();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const counts = useMemo(() => {
    return {
      newCount: orders.filter((order) => order.status === "new").length,
      preparingCount: orders.filter((order) => order.status === "preparing").length,
      readyCount: orders.filter((order) => order.status === "ready").length,
    };
  }, [orders]);

  const activeOrders = useMemo(
    () => orders.filter((order) => order.status !== "ready" && order.status !== "completed"),
    [orders],
  );

  const completedByDate = useMemo(() => {
    const grouped = orders
      .filter((order) => order.status === "ready" || order.status === "completed")
      .reduce<Record<string, OrderRecord[]>>((accumulator, order) => {
        const dateKey = new Date(order.createdAt).toISOString().slice(0, 10);
        accumulator[dateKey] ??= [];
        accumulator[dateKey].push(order);
        return accumulator;
      }, {});

    return Object.entries(grouped)
      .sort((left, right) => right[0].localeCompare(left[0]))
      .map(([date, groupedOrders]) => ({
        date,
        label: formatHistoryDate(date),
        orders: groupedOrders.sort((left, right) => right.orderNumber - left.orderNumber),
      }));
  }, [orders]);

  function getStageClass(order: OrderRecord) {
    const isOverdue =
      now - new Date(order.createdAt).getTime() >= 10 * 60 * 1000 &&
      order.status !== "ready" &&
      order.status !== "completed";

    if (isOverdue) {
      return "stage-overdue";
    }

    if (order.status === "new") return "stage-new";
    if (order.status === "preparing") return "stage-preparing";
    if (order.status === "ready") return "stage-ready";
    if (order.status === "completed") return "stage-completed";
    return "stage-cancelled";
  }

  function getStopAt(order: OrderRecord) {
    return order.status === "ready" || order.status === "completed" ? order.updatedAt : undefined;
  }

  async function handleStatusChange(orderId: string, status: OrderStatus) {
    await updateOrderStatus(orderId, status);
    const state = await readOrdersState();
    setOrders(state.orders);
  }

  return (
    <main className="kds-main">
      <div className="shell kds-shell">
        <section className="hero kds-hero">
          <div className="section-head">
            <span className="eyebrow">KDS Live MVP</span>
            <a className="button secondary" href="/">
              Back to main
            </a>
          </div>
          <div className="kds-hero-top">
            <div className="logo-chip kds-logo-chip">
              <img alt="BBURGER burger mark" src={brand.logoUrl} />
            </div>
            <div className="hero-copy">
              <h1>KDS board for fast kitchen flow.</h1>
              <p>
                Denser tablet layout for live cooking, status changes, and quick scanning across the board.
              </p>
            </div>
          </div>
          <div className="order-kpis kds-kpis">
            <div className="kpi-box">
              <small>New</small>
              <strong>{counts.newCount}</strong>
            </div>
            <div className="kpi-box">
              <small>Preparing</small>
              <strong>{counts.preparingCount}</strong>
            </div>
            <div className="kpi-box">
              <small>Ready</small>
              <strong>{counts.readyCount}</strong>
            </div>
            <div className="kpi-box">
              <small>Station</small>
              <strong>Main</strong>
            </div>
          </div>
        </section>

        <section className="panel stack kds-panel">
          <div className="section-head">
            <h2>Live Ticket Queue</h2>
            <span className="badge success">Server synced</span>
          </div>
          {activeOrders.length === 0 ? (
            <div className="ticket kds-ticket">
              <strong>No active tickets</strong>
              <p>New and preparing orders will appear here. Ready orders move into completed history.</p>
            </div>
          ) : (
            <div className="ticket-grid kds-ticket-grid">
              {activeOrders.map((order) => (
                <article className={`ticket kds-ticket ${getStageClass(order)}`} key={order.id}>
                  <div className="kds-ticket-top">
                    <strong className="kds-order-id">#{order.orderNumber}</strong>
                    <span className={`badge timer-badge ${getStageClass(order)}`}>{getElapsed(order.createdAt, now, getStopAt(order))}</span>
                  </div>
                  <div className="kds-chip-row">
                    <span className="badge">{order.orderType}</span>
                    <span className={`badge ${getStageClass(order)}`}>{order.status}</span>
                    <span className="badge success">{order.paymentMethod}</span>
                    <span className="badge"><span className="price small">{formatMoney(order.totalPence)}</span></span>
                  </div>
                  <div className="kds-chip-row kds-secondary-row">
                    <span className="badge">Ordered {formatOrderTime(order.createdAt)}</span>
                  </div>
                  <div className="kds-section-title">Kitchen items</div>
                  <ul className="kds-items-list">
                    {order.items.map((item) => (
                      <li key={item.id}>
                        <strong>{item.quantity}x {item.itemName}</strong>
                        {item.modifiers.length > 0 ? ` (${item.modifiers.map((modifier) => modifier.name).join(", ")})` : ""}
                        {item.notes ? ` - Note: ${item.notes}` : ""}
                      </li>
                    ))}
                  </ul>
                  <div className="kds-actions">
                    {nextStatuses(order.status).map((status) => (
                      <button
                        className={status === "cancelled" ? "button secondary" : "button primary"}
                        key={status}
                        type="button"
                        onClick={() => void handleStatusChange(order.id, status)}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="panel stack kds-panel">
          <div className="section-head">
            <h2>Completed Orders</h2>
            <span className="badge">Grouped by date</span>
          </div>
          {completedByDate.length === 0 ? (
            <div className="ticket kds-ticket">
              <strong>No completed history yet</strong>
              <p>Orders marked ready or completed will move here automatically.</p>
            </div>
          ) : (
            completedByDate.map((group) => (
              <div className="stack" key={group.date}>
                <div className="history-date">{group.label}</div>
                <div className="ticket-grid kds-ticket-grid history-ticket-grid">
                  {group.orders.map((order) => (
                    <article className={`ticket kds-ticket kds-ticket-history ${getStageClass(order)}`} key={order.id}>
                      <div className="kds-ticket-top">
                        <strong className="kds-order-id">#{order.orderNumber}</strong>
                        <span className={`badge timer-badge ${getStageClass(order)}`}>{getElapsed(order.createdAt, now, getStopAt(order))}</span>
                      </div>
                      <div className="kds-chip-row">
                        <span className="badge">{order.orderType}</span>
                        <span className={`badge ${getStageClass(order)}`}>{order.status}</span>
                        <span className="badge success">{order.paymentMethod}</span>
                        <span className="badge"><span className="price small">{formatMoney(order.totalPence)}</span></span>
                      </div>
                      <div className="kds-chip-row kds-secondary-row">
                        <span className="badge">Ordered {formatOrderTime(order.createdAt)}</span>
                      </div>
                      <div className="kds-section-title">Kitchen items</div>
                      <ul className="kds-items-list compact">
                        {order.items.map((item) => (
                          <li key={item.id}>
                            <strong>{item.quantity}x {item.itemName}</strong>
                            {item.modifiers.length > 0 ? ` (${item.modifiers.map((modifier) => modifier.name).join(", ")})` : ""}
                            {item.notes ? ` - Note: ${item.notes}` : ""}
                          </li>
                        ))}
                      </ul>
                      {order.status === "ready" ? (
                        <div className="kds-actions">
                          <button className="button primary" type="button" onClick={() => void handleStatusChange(order.id, "completed")}>
                            Completed
                          </button>
                        </div>
                      ) : null}
                    </article>
                  ))}
                </div>
              </div>
            ))
          )}
        </section>
      </div>
    </main>
  );
}
