"use client";

import { useEffect, useMemo, useState } from "react";
import {
  brand,
  formatMoney,
  menuItems,
  menuModifierGroups,
  type MenuItem,
  type MenuModifierOption,
  type OrderType,
  type PaymentMethod,
} from "@/lib/domain";
import { createOrder, readOrdersState, subscribeToOrdersStore } from "@/lib/order-store";

type DraftLine = {
  id: string;
  menuItemId: string;
  itemName: string;
  quantity: number;
  unitPricePence: number;
  modifiers: MenuModifierOption[];
  notes: string;
};

type ConfiguratorState = {
  item: MenuItem;
  quantity: number;
  modifiers: MenuModifierOption[];
  notes: string;
};

function lineTotal(line: DraftLine) {
  return (line.unitPricePence + line.modifiers.reduce((sum, modifier) => sum + modifier.priceDeltaPence, 0)) * line.quantity;
}

function orderCountLabel(count: number) {
  return count === 1 ? "1 live order" : `${count} live orders`;
}

function getModifierOptions(menuItemId: string) {
  const item = menuItems.find((entry) => entry.id === menuItemId);
  if (!item) {
    return [] as MenuModifierOption[];
  }

  return item.modifierGroupIds.flatMap((groupId) => {
    const group = menuModifierGroups.find((entry) => entry.id === groupId);
    return group ? group.options : [];
  });
}

export default function PosClient() {
  const [orderType, setOrderType] = useState<OrderType>("takeaway");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("card");
  const [cart, setCart] = useState<DraftLine[]>([]);
  const [lastOrderNumber, setLastOrderNumber] = useState<number | null>(null);
  const [liveOrderCount, setLiveOrderCount] = useState(0);
  const [configurator, setConfigurator] = useState<ConfiguratorState | null>(null);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    let active = true;

    const sync = async () => {
      const state = await readOrdersState();
      if (active) {
        setLiveOrderCount(state.orders.length);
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
    if (!configurator) {
      document.body.style.overflow = "";
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [configurator]);

  const categories = useMemo(() => {
    const grouped = menuItems.reduce<Record<string, MenuItem[]>>((accumulator, item) => {
      accumulator[item.category] ??= [];
      accumulator[item.category].push(item);
      return accumulator;
    }, {});

    return Object.entries(grouped);
  }, []);

  function openConfigurator(item: MenuItem) {
    setConfigurator({
      item,
      quantity: 1,
      modifiers: [],
      notes: "",
    });
  }

  function closeConfigurator() {
    setConfigurator(null);
  }

  function toggleConfiguratorModifier(modifier: MenuModifierOption) {
    setConfigurator((current) => {
      if (!current) {
        return current;
      }

      const alreadySelected = current.modifiers.some((entry) => entry.id === modifier.id);
      return {
        ...current,
        modifiers: alreadySelected
          ? current.modifiers.filter((entry) => entry.id !== modifier.id)
          : [...current.modifiers, modifier],
      };
    });
  }

  function addConfiguredItem() {
    if (!configurator) {
      return;
    }

    setCart((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        menuItemId: configurator.item.id,
        itemName: configurator.item.name,
        quantity: configurator.quantity,
        unitPricePence: configurator.item.pricePence,
        modifiers: configurator.modifiers,
        notes: configurator.notes,
      },
    ]);
    setConfigurator(null);
  }

  function updateQuantity(lineId: string, nextQuantity: number) {
    if (nextQuantity <= 0) {
      setCart((current) => current.filter((line) => line.id !== lineId));
      return;
    }

    setCart((current) => current.map((line) => (line.id === lineId ? { ...line, quantity: nextQuantity } : line)));
  }

  function removeLine(lineId: string) {
    setCart((current) => current.filter((line) => line.id !== lineId));
  }

  async function sendOrder() {
    if (cart.length === 0 || isSending) {
      return;
    }

    setIsSending(true);
    try {
      const order = await createOrder({
        orderType,
        paymentMethod,
        items: cart,
      });

      setLastOrderNumber(order.orderNumber);
      setCart([]);
    } finally {
      setIsSending(false);
    }
  }

  const cartTotal = cart.reduce((sum, item) => sum + lineTotal(item), 0);
  const configuratorModifiers = configurator ? getModifierOptions(configurator.item.id) : [];
  const configuratorTotal = configurator
    ? (configurator.item.pricePence + configurator.modifiers.reduce((sum, modifier) => sum + modifier.priceDeltaPence, 0)) * configurator.quantity
    : 0;

  return (
    <main>
      <div className="shell">
        <section className="hero">
          <div className="section-head">
            <span className="eyebrow">POS Live MVP</span>
            <a className="button secondary" href="/">
              Back to main
            </a>
          </div>
          <div className="logo-lockup">
            <div className="logo-chip">
              <img alt="BBURGER burger mark" src={brand.logoUrl} />
            </div>
            <div className="hero-copy">
              <h1>Fast cashier flow with live kitchen handoff.</h1>
              <p>
                Tap an item, choose extras, add any allergy note, and send the order straight to the kitchen.
              </p>
            </div>
          </div>
          <div className="status-row">
            <button className={`button ${orderType === "takeaway" ? "primary" : "secondary"}`} type="button" onClick={() => setOrderType("takeaway")}>
              Takeaway
            </button>
            <button className={`button ${orderType === "delivery" ? "primary" : "secondary"}`} type="button" onClick={() => setOrderType("delivery")}>
              Delivery
            </button>
            <button className={`button ${paymentMethod === "cash" ? "primary" : "secondary"}`} type="button" onClick={() => setPaymentMethod("cash")}>
              Cash
            </button>
            <button className={`button ${paymentMethod === "card" ? "primary" : "secondary"}`} type="button" onClick={() => setPaymentMethod("card")}>
              Card
            </button>
          </div>
          <div className="info-strip">
            <div className="info-card">
              <small>Order mode</small>
              <strong>{orderType}</strong>
            </div>
            <div className="info-card">
              <small>Payment</small>
              <strong>{paymentMethod}</strong>
            </div>
            <div className="info-card">
              <small>Kitchen queue</small>
              <strong>{orderCountLabel(liveOrderCount)}</strong>
            </div>
          </div>
        </section>

        <section className="menu-grid">
          <div className="panel stack">
            <div className="section-head">
              <h2>Menu Quick Add</h2>
              <span className="badge alert">Real BBURGER pricing</span>
            </div>
            {categories.map(([category, items]) => (
              <div className="stack" key={category}>
                <div className="section-head">
                  <h3>{category}</h3>
                  <span className="badge">{items.length} item(s)</span>
                </div>
                <div className="grid three">
                  {items.map((item) => {
                    const modifierCount = getModifierOptions(item.id).length;

                    return (
                      <article className="tile pos-tile" key={item.id}>
                        <div className="meta-row">
                          <span className="badge">{item.variationName}</span>
                          <span className="badge success">{modifierCount} modifiers</span>
                        </div>
                        <h3 style={{ marginTop: 14 }}>{item.name}</h3>
                        <p>{item.description}</p>
                        <small>{modifierCount > 0 ? `${modifierCount} optional add-ons available` : "No modifiers"}</small>
                        <div className="inline-total">
                          <span className="price">{formatMoney(item.pricePence)}</span>
                          <button className="button secondary" type="button" onClick={() => openConfigurator(item)}>
                            Configure
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <aside className="panel stack">
            <div className="status-row">
              <span className="badge alert">{orderType}</span>
              <span className="badge success">{paymentMethod}</span>
              <span className="badge">No VAT</span>
            </div>
            <div>
              <h2>Current Basket</h2>
              <p>Configured items land here ready to send, without extra editing steps slowing down the cashier.</p>
            </div>
            <div className="cart-lines">
              {cart.length === 0 ? (
                <div className="cart-item">
                  <strong>Basket empty</strong>
                  <small>Tap Configure on any burger or fries item to start an order.</small>
                </div>
              ) : (
                cart.map((item) => (
                  <div className="cart-item stack" key={item.id}>
                    <div className="inline-total">
                      <strong>{item.itemName}</strong>
                      <span className="price">{formatMoney(lineTotal(item))}</span>
                    </div>
                    <small>
                      {item.modifiers.length > 0
                        ? item.modifiers.map((modifier) => modifier.name).join(" | ")
                        : "No modifiers selected"}
                    </small>
                    {item.notes ? <small>Note: {item.notes}</small> : null}
                    <div className="nav compact-nav">
                      <button className="button secondary" type="button" onClick={() => updateQuantity(item.id, item.quantity - 1)}>
                        -
                      </button>
                      <span className="badge">Qty {item.quantity}</span>
                      <button className="button secondary" type="button" onClick={() => updateQuantity(item.id, item.quantity + 1)}>
                        +
                      </button>
                      <button className="button secondary" type="button" onClick={() => removeLine(item.id)}>
                        Remove
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
            <div className="panel" style={{ padding: 18 }}>
              <small>Total</small>
              <div className="total price total-price">{formatMoney(cartTotal)}</div>
              <small className="arcade">{lastOrderNumber ? `Last sent order #${lastOrderNumber}` : brand.tagline}</small>
            </div>
            <div className="nav">
              <button className="button secondary" type="button" onClick={() => setCart([])}>
                Clear basket
              </button>
              <button className="button primary" type="button" onClick={() => void sendOrder()} disabled={cart.length === 0 || isSending}>
                {isSending ? "Sending..." : "Send to kitchen"}
              </button>
            </div>
          </aside>
        </section>
      </div>

      {configurator ? (
        <div className="pos-modal-backdrop" role="presentation" onClick={closeConfigurator}>
          <section className="pos-modal" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
            <div className="section-head">
              <div>
                <span className="eyebrow">Configure Item</span>
                <h2 style={{ marginTop: 10 }}>{configurator.item.name}</h2>
              </div>
              <button className="button secondary" type="button" onClick={closeConfigurator}>
                Close
              </button>
            </div>
            <p>{configurator.item.description}</p>
            <div className="inline-total">
              <span className="price">Base {formatMoney(configurator.item.pricePence)}</span>
              <div className="nav compact-nav">
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => setConfigurator((current) => current ? { ...current, quantity: Math.max(1, current.quantity - 1) } : current)}
                >
                  -
                </button>
                <span className="badge">Qty {configurator.quantity}</span>
                <button
                  className="button secondary"
                  type="button"
                  onClick={() => setConfigurator((current) => current ? { ...current, quantity: current.quantity + 1 } : current)}
                >
                  +
                </button>
              </div>
            </div>
            {configuratorModifiers.length > 0 ? (
              <div className="stack">
                <h3>Modifiers</h3>
                <div className="modifier-list pos-modal-modifiers">
                  {configuratorModifiers.map((modifier) => {
                    const isSelected = configurator.modifiers.some((entry) => entry.id === modifier.id);
                    return (
                      <button
                        className={`modifier-chip ${isSelected ? "selected" : ""}`}
                        key={modifier.id}
                        type="button"
                        onClick={() => toggleConfiguratorModifier(modifier)}
                      >
                        <span>{modifier.name}</span>
                        <span className="price small">{formatMoney(modifier.priceDeltaPence)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
            <label className="note-field">
              <span>Allergy or kitchen comment</span>
              <textarea
                rows={4}
                value={configurator.notes}
                onChange={(event) => setConfigurator((current) => current ? { ...current, notes: event.target.value } : current)}
                placeholder="Example: allergy to egg, no jalapeno, extra crispy"
              />
            </label>
            <div className="panel pos-modal-summary">
              <small>Total for this item</small>
              <div className="total price total-price">{formatMoney(configuratorTotal)}</div>
            </div>
            <div className="nav">
              <button className="button secondary" type="button" onClick={closeConfigurator}>
                Cancel
              </button>
              <button className="button primary" type="button" onClick={addConfiguredItem}>
                Add to basket
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
