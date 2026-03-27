"use client";

import { useEffect, useMemo, useState } from "react";
import { brand, formatMoney, type OrderRecord } from "@/lib/domain";
import { clearOrders, readOrdersState, subscribeToOrdersStore } from "@/lib/order-store";

function averageTicket(orders: OrderRecord[]) {
  if (orders.length === 0) {
    return 0;
  }

  return Math.round(orders.reduce((sum, order) => sum + order.totalPence, 0) / orders.length);
}

export default function ReportsClient() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [isResetting, setIsResetting] = useState(false);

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

  const metrics = useMemo(() => {
    const grossSalesPence = orders
      .filter((order) => order.status !== "cancelled")
      .reduce((sum, order) => sum + order.totalPence, 0);

    const cancelledOrders = orders.filter((order) => order.status === "cancelled").length;
    const takeawayOrders = orders.filter((order) => order.orderType === "takeaway").length;
    const deliveryOrders = orders.filter((order) => order.orderType === "delivery").length;
    const cashSalesPence = orders
      .filter((order) => order.paymentMethod === "cash" && order.status !== "cancelled")
      .reduce((sum, order) => sum + order.totalPence, 0);
    const cardSalesPence = orders
      .filter((order) => order.paymentMethod === "card" && order.status !== "cancelled")
      .reduce((sum, order) => sum + order.totalPence, 0);

    const topItemMap = new Map<string, number>();
    orders.forEach((order) => {
      if (order.status === "cancelled") {
        return;
      }

      order.items.forEach((item) => {
        topItemMap.set(item.itemName, (topItemMap.get(item.itemName) ?? 0) + item.quantity);
      });
    });

    const topItem = [...topItemMap.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? "No sales yet";

    return {
      grossSalesPence,
      orderCount: orders.length,
      averageTicketPence: averageTicket(orders.filter((order) => order.status !== "cancelled")),
      cancelledOrders,
      takeawayOrders,
      deliveryOrders,
      cashSalesPence,
      cardSalesPence,
      topItem,
    };
  }, [orders]);

  const metricCards = [
    { label: "Gross sales", value: formatMoney(metrics.grossSalesPence), price: true },
    { label: "Orders", value: String(metrics.orderCount), price: false },
    { label: "Average ticket", value: formatMoney(metrics.averageTicketPence), price: true },
    { label: "Cancelled", value: String(metrics.cancelledOrders), price: false },
  ];

  const breakdown = [
    `Takeaway: ${metrics.takeawayOrders} orders`,
    `Delivery: ${metrics.deliveryOrders} orders`,
    `Cash: ${formatMoney(metrics.cashSalesPence)}`,
    `Card: ${formatMoney(metrics.cardSalesPence)}`,
    `Top item: ${metrics.topItem}`,
  ];

  async function handleReset() {
    if (isResetting) {
      return;
    }

    setIsResetting(true);
    try {
      await clearOrders();
      setOrders([]);
    } finally {
      setIsResetting(false);
    }
  }

  return (
    <main>
      <div className="shell">
        <section className="hero">
          <div className="section-head">
            <span className="eyebrow">Reports Live MVP</span>
            <a className="button secondary" href="/">
              Back to main
            </a>
          </div>
          <div className="logo-lockup">
            <div className="logo-chip">
              <img alt="BBURGER burger mark" src={brand.logoUrl} />
            </div>
            <div className="hero-copy">
              <h1>Live sales, payment mix, and item performance.</h1>
              <p>
                Reports now read from the same server-backed order flow used by POS and KDS, with no VAT
                applied and customer fields omitted.
              </p>
            </div>
          </div>
          <div className="nav">
            <button className="button secondary" type="button" onClick={() => void handleReset()} disabled={isResetting}>
              {isResetting ? "Resetting..." : "Reset demo data"}
            </button>
          </div>
        </section>

        <section className="grid two">
          <div className="panel stack">
            <div className="section-head">
              <h2>Today</h2>
              <span className="badge success">Server synced</span>
            </div>
            <div className="grid two">
              {metricCards.map((item) => (
                <div className="stat-card" key={item.label}>
                  <small>{item.label}</small>
                  <strong className={item.price ? "price" : ""}>{item.value}</strong>
                </div>
              ))}
            </div>
          </div>
          <div className="panel stack">
            <div className="section-head">
              <h2>Breakdown</h2>
              <span className="badge">No VAT</span>
            </div>
            <ul>
              {breakdown.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    </main>
  );
}
