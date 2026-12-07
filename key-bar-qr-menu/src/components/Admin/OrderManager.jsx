import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { useOrdersSSE } from "../../hooks/useOrdersSSE";
import { formatPrice } from "../../utils/format";
import styles from "./OrderManager.module.css";

const STATUS = {
  pending: { label: "Новый", next: "preparing", action: "Начать готовить" },
  preparing: { label: "Готовится", next: "ready", action: "Готово" },
  ready: { label: "Готов", next: "completed", action: "Выдан" },
  completed: { label: "Выполнен" },
  cancelled: { label: "Отменён" },
};

const TABS = [
  { id: "active", label: "Активные", match: (s) => ["pending", "preparing", "ready"].includes(s) },
  { id: "pending", label: "Новые", match: (s) => s === "pending" },
  { id: "preparing", label: "Готовятся", match: (s) => s === "preparing" },
  { id: "ready", label: "Готовы", match: (s) => s === "ready" },
  { id: "done", label: "Завершённые", match: (s) => s === "completed" || s === "cancelled" },
];

const PAYMENT_STATUS = {
  succeeded: "оплачено",
  pending: "ждёт оплаты",
  canceled: "оплата отменена",
  refunded: "возврат",
  unpaid: "не оплачено",
};

const Icon = ({ d, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICON = {
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z",
  pin: "M12 21s-7-6.1-7-11a7 7 0 0 1 14 0c0 4.9-7 11-7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  note: "M4 4h16v12H8l-4 4V4z",
  arrow: "M5 12h14M13 6l6 6-6 6",
};

const timeAgo = (date, now) => {
  const min = Math.max(0, Math.floor((now - new Date(date).getTime()) / 60000));
  if (min < 1) return "только что";
  if (min < 60) return `${min} мин назад`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} ч ${min % 60} мин назад`;
  return new Date(date).toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
};

const clock = (date) => new Date(date).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });

const placeLabel = (order) => {
  if (order.order_type === "dine_in") return order.table_name ? `Столик ${order.table_name}` : "В зале";
  if (order.order_type === "delivery") return "Доставка";
  return "Самовывоз";
};

function OrderManager() {
  const { orders, loading, updateOrderStatus, isConnected, hasMore, loadMore } = useOrdersSSE();
  const [tab, setTab] = useState("active");
  const [busyId, setBusyId] = useState(null);
  const [now, setNow] = useState(Date.now());
  const observerRef = useRef(null);

  // «N мин назад» обновляется само
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Разрешаем звук уведомлений после первого клика по странице (политика браузеров)
  useEffect(() => {
    const unlock = () => {
      try {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!window.notificationAudioContext) window.notificationAudioContext = new Ctx();
        window.notificationAudioContext.resume?.();
      } catch {
        /* звук не критичен */
      }
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  const counts = useMemo(() => {
    const c = {};
    for (const t of TABS) c[t.id] = orders.filter((o) => t.match(o.status)).length;
    return c;
  }, [orders]);

  const visible = useMemo(() => {
    const match = TABS.find((t) => t.id === tab)?.match || (() => true);
    const order = { pending: 0, preparing: 1, ready: 2, completed: 3, cancelled: 4 };
    return orders
      .filter((o) => match(o.status))
      .sort((a, b) =>
        tab === "active" || tab === "done"
          ? (order[a.status] ?? 9) - (order[b.status] ?? 9) || new Date(b.created_at) - new Date(a.created_at)
          : new Date(b.created_at) - new Date(a.created_at)
      );
  }, [orders, tab]);

  const setStatus = async (order, status) => {
    setBusyId(order.id);
    try {
      await updateOrderStatus(order.id, status);
    } catch {
      toast.error("Не удалось изменить статус");
    } finally {
      setBusyId(null);
    }
  };

  const cancelOrder = (order) => {
    if (confirm(`Отменить заказ №${order.id}?`)) setStatus(order, "cancelled");
  };

  const sentinelRef = useCallback(
    (node) => {
      if (observerRef.current) observerRef.current.disconnect();
      observerRef.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMore && !loading) loadMore();
      });
      if (node) observerRef.current.observe(node);
    },
    [hasMore, loading, loadMore]
  );

  return (
    <div className={styles.manager}>
      <div className={styles.toolbar}>
        <div className={styles.tabs} role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`${styles.tab} ${tab === t.id ? styles.tabActive : ""}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {counts[t.id] > 0 && (
                <span className={`${styles.tabCount} ${t.id === "pending" ? styles.tabCountHot : ""}`}>{counts[t.id]}</span>
              )}
            </button>
          ))}
        </div>
        <span className={`${styles.live} ${isConnected ? styles.liveOn : ""}`} title={isConnected ? "Новые заказы появляются автоматически" : "Нет связи — обновите страницу"}>
          <span className={styles.liveDot} />
          {isConnected ? "В реальном времени" : "Нет связи"}
        </span>
      </div>

      {loading && orders.length === 0 ? (
        <div className={styles.grid}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={`${styles.card} ${styles.skeleton}`} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>{tab === "active" ? "Активных заказов нет" : "Здесь пока пусто"}</p>
          <p>Новые заказы появятся здесь сами, со звуком.</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {visible.map((order) => {
            const st = STATUS[order.status] || { label: order.status };
            const isFinal = order.status === "completed" || order.status === "cancelled";
            const items = order.items || [];
            const actionLabel =
              order.status === "ready" && order.order_type === "dine_in" ? "Подан" : st.action;
            return (
              <article
                key={order.id}
                className={`${styles.card} ${styles[`s_${order.status}`] || ""} ${isFinal ? styles.cardFinal : ""}`}
              >
                <header className={styles.cardHeader}>
                  <div>
                    <h3 className={styles.number}>№{order.id}</h3>
                    <span className={styles.time}>
                      {clock(order.created_at)} · {timeAgo(order.created_at, now)}
                    </span>
                  </div>
                  <span className={`${styles.status} ${styles[`st_${order.status}`] || ""}`}>{st.label}</span>
                </header>

                <div className={styles.meta}>
                  <span className={styles.place}>{placeLabel(order)}</span>
                  {order.customer_name && <span>{order.customer_name}</span>}
                  {order.customer_phone && (
                    <a className={styles.phone} href={`tel:${order.customer_phone}`}>
                      <Icon d={ICON.phone} size={13} />
                      {order.customer_phone}
                    </a>
                  )}
                </div>

                {order.order_type === "delivery" && order.delivery_address && (
                  <p className={styles.address}>
                    <Icon d={ICON.pin} size={14} />
                    {order.delivery_address}
                  </p>
                )}

                <ul className={styles.items}>
                  {items.map((item, i) => (
                    <li key={item.id || i}>
                      <span className={styles.qty}>{item.quantity}×</span>
                      <span className={styles.itemName}>
                        {item.menu_item_name}
                        {item.item_comment && <em>{item.item_comment}</em>}
                      </span>
                      <span className={styles.itemSum}>{formatPrice(item.unit_price * item.quantity)}</span>
                    </li>
                  ))}
                  {items.length === 0 && <li className={styles.muted}>Позиции не найдены</li>}
                </ul>

                {order.comment && (
                  <p className={styles.comment}>
                    <Icon d={ICON.note} size={14} />
                    {order.comment}
                  </p>
                )}

                <div className={styles.totalRow}>
                  <span className={styles.payment}>
                    {order.payment_method === "card"
                      ? "Картой"
                      : order.order_type === "dine_in"
                        ? "Оплата в зале"
                        : "Наличными"}
                    {order.payment_method === "card" && (
                      <span className={`${styles.payBadge} ${order.payment_status === "succeeded" ? styles.payOk : ""}`}>
                        {PAYMENT_STATUS[order.payment_status] || order.payment_status}
                      </span>
                    )}
                  </span>
                  <strong className={styles.total}>{formatPrice(order.total_amount)}</strong>
                </div>

                {!isFinal && (
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.primary}
                      onClick={() => setStatus(order, st.next)}
                      disabled={busyId === order.id}
                    >
                      {actionLabel}
                      <Icon d={ICON.arrow} />
                    </button>
                    <button
                      type="button"
                      className={styles.ghost}
                      onClick={() => cancelOrder(order)}
                      disabled={busyId === order.id}
                    >
                      Отменить
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {hasMore && <div ref={sentinelRef} className={styles.more}>Загружаем ещё…</div>}
    </div>
  );
}

export default OrderManager;
