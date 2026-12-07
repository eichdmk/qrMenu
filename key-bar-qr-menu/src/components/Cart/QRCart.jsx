import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCart } from "../../contexts/CartContext";
import { formatPrice } from "../../utils/format";
import { getImageUrl } from "../../api/constants";
import styles from "./QRCart.module.css";

const CLOSE_DISTANCE = 110;
const CLOSE_VELOCITY = 0.6;

const plural = (n, one, few, many) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};

const Icon = ({ d, size = 18, width = 2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICON = {
  bag: "M6 7h12l1 13H5L6 7zM9 7V6a3 3 0 0 1 6 0v1",
  arrow: "M5 12h14M13 6l6 6-6 6",
  close: "M18 6 6 18M6 6l12 12",
  minus: "M5 12h14",
  plus: "M12 5v14M5 12h14",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  note: "M4 4h16v12H8l-4 4V4z",
};

/**
 * Корзина заказа за столом: плашка внизу экрана + шторка с заказом.
 * onCheckout(items, comment) — может вернуть Promise, кнопка ждёт его.
 */
function QRCart({ onCheckout, tableName, checkoutText = "Отправить на кухню" }) {
  const { items, updateQuantity, total, itemCount, clearCart } = useCart();
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [comment, setComment] = useState("");
  const [commentOpen, setCommentOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [bump, setBump] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const drag = useRef(null);
  const prevCount = useRef(itemCount);

  // Плашка «подпрыгивает», когда добавили блюдо
  useEffect(() => {
    if (itemCount > prevCount.current) {
      setBump(true);
      const t = setTimeout(() => setBump(false), 450);
      prevCount.current = itemCount;
      return () => clearTimeout(t);
    }
    prevCount.current = itemCount;
  }, [itemCount]);

  const close = useCallback(() => {
    if (closing) return;
    setClosing(true);
    setTimeout(() => {
      setOpen(false);
      setClosing(false);
      setDragY(0);
    }, 260);
  }, [closing]);

  // Корзину очистили — закрываем шторку
  useEffect(() => {
    if (open && items.length === 0 && !sending) close();
  }, [items.length, open, sending, close]);

  // Esc и блокировка прокрутки страницы
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, close]);

  // ---- Свайп вниз за шапку ----
  const onPointerDown = (e) => {
    if (window.matchMedia("(min-width: 769px)").matches) return;
    if (e.target.closest("button")) return;
    drag.current = { startY: e.clientY, lastY: e.clientY, lastT: performance.now(), velocity: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const now = performance.now();
    d.velocity = (e.clientY - d.lastY) / Math.max(1, now - d.lastT);
    d.lastY = e.clientY;
    d.lastT = now;
    const dy = e.clientY - d.startY;
    setDragY(dy > 0 ? dy : dy / 4);
  };
  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (!d) return;
    if (dragY > CLOSE_DISTANCE || d.velocity > CLOSE_VELOCITY) close();
    else setDragY(0);
  };

  const handleClear = () => {
    if (confirm("Убрать все блюда из заказа?")) {
      clearCart();
      setComment("");
    }
  };

  const handleSend = async () => {
    setSending(true);
    try {
      const ok = await onCheckout(items, comment.trim());
      // При ошибке шторка остаётся открытой — заказ и комментарий не теряются
      if (ok !== false) {
        setComment("");
        setCommentOpen(false);
        setOpen(false);
      }
    } finally {
      setSending(false);
    }
  };

  if (items.length === 0 && !open) return null;

  const countLabel = `${itemCount} ${plural(itemCount, "позиция", "позиции", "позиций")}`;

  return (
    <>
      {!open && (
        <button
          type="button"
          className={`${styles.bar} ${bump ? styles.bump : ""}`}
          onClick={() => setOpen(true)}
          aria-label={`Открыть заказ: ${countLabel}, ${formatPrice(total)}`}
        >
          <span className={styles.barIcon}>
            <Icon d={ICON.bag} size={20} width={1.8} />
            <span className={styles.barBadge}>{itemCount}</span>
          </span>
          <span className={styles.barText}>
            <span className={styles.barLabel}>Ваш заказ</span>
            <span className={styles.barTotal}>{formatPrice(total)}</span>
          </span>
          <span className={styles.barAction}>
            Оформить
            <Icon d={ICON.arrow} size={16} />
          </span>
        </button>
      )}

      {open &&
        createPortal(
          <div className={styles.overlay}>
            <div
              className={`${styles.scrim} ${closing ? styles.scrimOut : ""}`}
              style={!closing && dragY > 0 ? { opacity: Math.max(0.2, 1 - dragY / 500) } : undefined}
              onClick={close}
              aria-hidden="true"
            />
            <section
              className={`${styles.sheet} ${closing ? styles.sheetOut : ""}`}
              style={!closing ? { transform: dragY ? `translateY(${dragY}px)` : undefined, transition: dragging ? "none" : undefined } : undefined}
              role="dialog"
              aria-modal="true"
              aria-label="Ваш заказ"
            >
              <header
                className={styles.head}
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
              >
                <span className={styles.handle} aria-hidden="true" />
                <div className={styles.headRow}>
                  <div>
                    {tableName && <span className={styles.kicker}>Столик {tableName}</span>}
                    <h2 className={styles.title}>Ваш заказ</h2>
                  </div>
                  <div className={styles.headActions}>
                    <button type="button" className={styles.textButton} onClick={handleClear} disabled={sending}>
                      Очистить
                    </button>
                    <button type="button" className={styles.closeButton} onClick={close} aria-label="Закрыть">
                      <Icon d={ICON.close} size={18} />
                    </button>
                  </div>
                </div>
              </header>

              <div className={styles.body}>
                <ul className={styles.items}>
                  {items.map((item) => (
                    <li key={item.id} className={styles.item}>
                      <img
                        className={styles.thumb}
                        src={getImageUrl(item.image_url)}
                        alt=""
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.src = "/placeholder-dish.svg";
                        }}
                      />
                      <div className={styles.info}>
                        <span className={styles.name}>{item.name}</span>
                        <span className={styles.unit}>{formatPrice(item.price)}</span>
                      </div>
                      <div className={styles.right}>
                        <span className={styles.lineTotal}>{formatPrice(item.price * item.quantity)}</span>
                        <div className={styles.stepper}>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            aria-label={item.quantity <= 1 ? "Убрать" : "Меньше"}
                            disabled={sending}
                          >
                            <Icon d={item.quantity <= 1 ? ICON.trash : ICON.minus} size={15} />
                          </button>
                          <span>{item.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            aria-label="Больше"
                            disabled={sending}
                          >
                            <Icon d={ICON.plus} size={15} />
                          </button>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>

                {commentOpen ? (
                  <div className={styles.comment}>
                    <textarea
                      autoFocus
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder="Например: без лука, поострее, принести всё сразу"
                      rows={3}
                      maxLength={500}
                    />
                    <span className={styles.counter}>{comment.length}/500</span>
                  </div>
                ) : (
                  <button type="button" className={styles.addComment} onClick={() => setCommentOpen(true)}>
                    <Icon d={ICON.note} size={16} />
                    {comment ? "Изменить комментарий" : "Комментарий для кухни"}
                  </button>
                )}
              </div>

              <footer className={styles.foot}>
                <div className={styles.sumRow}>
                  <span>{countLabel}</span>
                  <strong>{formatPrice(total)}</strong>
                </div>
                <button type="button" className={styles.send} onClick={handleSend} disabled={sending || items.length === 0}>
                  {sending ? (
                    <>
                      <span className={styles.spinner} />
                      Отправляем…
                    </>
                  ) : (
                    <>
                      <span>{checkoutText}</span>
                      <span className={styles.sendSum}>{formatPrice(total)}</span>
                    </>
                  )}
                </button>
                <p className={styles.note}>Оплата официанту — когда будет удобно</p>
              </footer>
            </section>
          </div>,
          document.body
        )}
    </>
  );
}

export default QRCart;
