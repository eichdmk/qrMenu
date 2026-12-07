import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { reservationsAPI } from "../../api/reservations";
import { formatPrice } from "../../utils/format";
import styles from "./ReservationManager.module.css";

const STATUS_LABEL = { pending: "Ждёт ответа", confirmed: "Подтверждена", cancelled: "Отменена" };

const TABS = [
  { id: "pending", label: "Ждут ответа", match: (r) => r.status === "pending" },
  { id: "upcoming", label: "Предстоящие", match: (r, now) => r.status === "confirmed" && new Date(r.end_at) >= now },
  { id: "past", label: "Прошедшие", match: (r, now) => r.status === "confirmed" && new Date(r.end_at) < now },
  { id: "cancelled", label: "Отменённые", match: (r) => r.status === "cancelled" },
  { id: "all", label: "Все", match: () => true },
];

const PAYMENT_STATUS = {
  succeeded: "оплачен",
  pending: "ждёт оплаты",
  canceled: "оплата отменена",
  refunded: "возврат",
  unpaid: "не оплачен",
};

const Icon = ({ d, size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICON = {
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z",
  table: "M3 10h18M5 10v9M19 10v9M7 10V6h10v4",
  note: "M4 4h16v12H8l-4 4V4z",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  refresh: "M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5",
  check: "M20 6 9 17l-5-5",
  chevron: "m6 9 6 6 6-6",
};

const dayLabel = (date) => {
  const d = new Date(date);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return "Сегодня";
  if (d.toDateString() === tomorrow.toDateString()) return "Завтра";
  return d.toLocaleDateString("ru-RU", { weekday: "short" });
};

const clock = (date) => new Date(date).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });

function ReservationManager() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [openPreorder, setOpenPreorder] = useState(() => new Set());

  const notifyPendingCount = (list) => {
    const pending = list.filter((r) => r.status === "pending").length;
    window.dispatchEvent(new CustomEvent("reservations:pending-count", { detail: pending }));
  };

  const fetchReservations = useCallback(async () => {
    try {
      setLoading(true);
      const response = await reservationsAPI.getAll();
      const data = Array.isArray(response.data) ? response.data : [];
      setReservations(data);
      notifyPendingCount(data);
    } catch {
      toast.error("Не удалось загрузить бронирования");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReservations();
  }, [fetchReservations]);

  const now = new Date();
  const counts = useMemo(() => {
    const c = {};
    for (const t of TABS) c[t.id] = reservations.filter((r) => t.match(r, now)).length;
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservations]);

  // По умолчанию открываем «Ждут ответа», если такие есть
  const activeTab = tab ?? (counts.pending ? "pending" : "upcoming");

  const visible = useMemo(() => {
    const t = TABS.find((x) => x.id === activeTab);
    const list = reservations.filter((r) => t.match(r, now));
    const newestFirst = activeTab === "past" || activeTab === "cancelled" || activeTab === "all";
    return list.sort((a, b) =>
      newestFirst ? new Date(b.start_at) - new Date(a.start_at) : new Date(a.start_at) - new Date(b.start_at)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reservations, activeTab]);

  const setStatus = async (res, status) => {
    setBusyId(res.id);
    try {
      await reservationsAPI.updateStatus(res.id, { status });
      const next = reservations.map((r) => (r.id === res.id ? { ...r, status } : r));
      setReservations(next);
      notifyPendingCount(next);
      toast.success(status === "confirmed" ? "Бронь подтверждена" : "Бронь отменена");
    } catch (error) {
      toast.error(error.response?.data?.message || "Не удалось изменить статус");
    } finally {
      setBusyId(null);
    }
  };

  const decline = (res) => {
    if (confirm(`Отклонить бронь ${res.customer_name || ""} на ${clock(res.start_at)}?`)) setStatus(res, "cancelled");
  };

  const remove = async (res) => {
    if (!confirm("Удалить бронь навсегда? Это действие нельзя отменить.")) return;
    setBusyId(res.id);
    try {
      await reservationsAPI.delete(res.id);
      const next = reservations.filter((r) => r.id !== res.id);
      setReservations(next);
      notifyPendingCount(next);
    } catch (error) {
      toast.error(error.response?.data?.message || "Не удалось удалить бронь");
    } finally {
      setBusyId(null);
    }
  };

  const togglePreorder = (id) =>
    setOpenPreorder((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  return (
    <div className={styles.manager}>
      <div className={styles.toolbar}>
        <div className={styles.tabs} role="tablist">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              className={`${styles.tab} ${activeTab === t.id ? styles.tabActive : ""}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
              {counts[t.id] > 0 && t.id !== "all" && (
                <span className={`${styles.tabCount} ${t.id === "pending" ? styles.tabCountHot : ""}`}>{counts[t.id]}</span>
              )}
            </button>
          ))}
        </div>
        <button type="button" className={styles.refresh} onClick={fetchReservations} disabled={loading} title="Обновить">
          <Icon d={ICON.refresh} />
          Обновить
        </button>
      </div>

      {loading && reservations.length === 0 ? (
        <div className={styles.list}>
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className={`${styles.card} ${styles.skeleton}`} />
          ))}
        </div>
      ) : visible.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>
            {activeTab === "pending" ? "Новых заявок нет" : "Здесь пока пусто"}
          </p>
          <p>Заявки на бронь с сайта появляются на вкладке «Ждут ответа».</p>
        </div>
      ) : (
        <div className={styles.list}>
          {visible.map((res) => {
            const start = new Date(res.start_at);
            const items = Array.isArray(res.items) ? res.items : [];
            const itemsCount = items.reduce((s, i) => s + (i.quantity || 0), 0);
            const isOpen = openPreorder.has(res.id);
            return (
              <article key={res.id} className={`${styles.card} ${styles[`s_${res.status}`] || ""}`}>
                <div className={styles.date}>
                  <span className={styles.dayName}>{dayLabel(start)}</span>
                  <span className={styles.dayNum}>{start.getDate()}</span>
                  <span className={styles.month}>{start.toLocaleDateString("ru-RU", { month: "short" }).replace(".", "")}</span>
                  <span className={styles.timeRange}>
                    {clock(res.start_at)}–{clock(res.end_at)}
                  </span>
                </div>

                <div className={styles.body}>
                  <div className={styles.top}>
                    <div>
                      <h3 className={styles.guest}>{res.customer_name || "Гость"}</h3>
                      <div className={styles.meta}>
                        {res.customer_phone && (
                          <a className={styles.phone} href={`tel:${res.customer_phone}`}>
                            <Icon d={ICON.phone} size={13} />
                            {res.customer_phone}
                          </a>
                        )}
                        <span className={styles.metaItem}>
                          <Icon d={ICON.table} size={14} />
                          Столик {res.table_name ?? res.table_id}
                        </span>
                      </div>
                    </div>
                    <span className={`${styles.status} ${styles[`st_${res.status}`] || ""}`}>
                      {STATUS_LABEL[res.status] || res.status}
                    </span>
                  </div>

                  {res.note && (
                    <p className={styles.note}>
                      <Icon d={ICON.note} size={14} />
                      {res.note}
                    </p>
                  )}

                  {items.length > 0 && (
                    <div className={styles.preorder}>
                      <button type="button" className={styles.preorderToggle} onClick={() => togglePreorder(res.id)}>
                        <span>
                          Предзаказ · {itemsCount} поз. · {formatPrice(res.total_amount || 0)}
                          {res.payment_method === "card" && (
                            <span className={`${styles.payBadge} ${res.payment_status === "succeeded" ? styles.payOk : ""}`}>
                              {PAYMENT_STATUS[res.payment_status] || res.payment_status}
                            </span>
                          )}
                        </span>
                        <span className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ""}`}>
                          <Icon d={ICON.chevron} />
                        </span>
                      </button>
                      {isOpen && (
                        <ul className={styles.items}>
                          {items.map((item) => (
                            <li key={item.id}>
                              <span className={styles.qty}>{item.quantity}×</span>
                              <span className={styles.itemName}>
                                {item.menu_item_name}
                                {item.comment && <em>{item.comment}</em>}
                              </span>
                              <span className={styles.itemSum}>{formatPrice((item.unit_price || 0) * item.quantity)}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className={styles.actions}>
                    {res.status === "pending" && (
                      <>
                        <button type="button" className={styles.primary} onClick={() => setStatus(res, "confirmed")} disabled={busyId === res.id}>
                          <Icon d={ICON.check} />
                          Подтвердить
                        </button>
                        <button type="button" className={styles.ghost} onClick={() => decline(res)} disabled={busyId === res.id}>
                          Отклонить
                        </button>
                      </>
                    )}
                    {res.status === "confirmed" && new Date(res.end_at) >= now && (
                      <button type="button" className={styles.ghost} onClick={() => decline(res)} disabled={busyId === res.id}>
                        Отменить бронь
                      </button>
                    )}
                    {res.status === "cancelled" && (
                      <button type="button" className={styles.ghost} onClick={() => setStatus(res, "confirmed")} disabled={busyId === res.id}>
                        Восстановить
                      </button>
                    )}
                    <button
                      type="button"
                      className={styles.iconButton}
                      onClick={() => remove(res)}
                      disabled={busyId === res.id}
                      title="Удалить"
                      aria-label="Удалить бронь"
                    >
                      <Icon d={ICON.trash} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ReservationManager;
