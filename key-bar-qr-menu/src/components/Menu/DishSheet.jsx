import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useCart } from "../../contexts/CartContext";
import { formatPrice } from "../../utils/format";
import { getImageUrl } from "../../api/constants";
import styles from "./DishSheet.module.css";

const PLACEHOLDER = "/placeholder-dish.svg";
const CLOSE_DISTANCE = 110; // px — потянули дальше, закрываем
const CLOSE_VELOCITY = 0.6; // px/ms — или смахнули быстро

/**
 * Карточка блюда в нижней шторке (на телефоне) / окне (на десктопе).
 * Шторку можно смахнуть вниз за фото или «ручку».
 */
function DishSheet({ item, categoryName, onClose }) {
  const { addItem, items } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [closing, setClosing] = useState(false);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [src, setSrc] = useState(() => getImageUrl(item.image_url));
  const drag = useRef(null);
  const sheetRef = useRef(null);

  const inCart = items.find((i) => i.id === item.id)?.quantity || 0;

  const close = useCallback(() => {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, 260);
  }, [closing, onClose]);

  // Esc + блокировка прокрутки страницы
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    sheetRef.current?.focus();
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [close]);

  // ---- Свайп вниз ----
  const onPointerDown = (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    // На десктопе (окно по центру) не тянем
    if (window.matchMedia("(min-width: 769px)").matches) return;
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
    // Вверх тянется с сопротивлением
    setDragY(dy > 0 ? dy : dy / 4);
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (!d) return;
    if (dragY > CLOSE_DISTANCE || d.velocity > CLOSE_VELOCITY) {
      close();
    } else {
      setDragY(0);
    }
  };

  const handleAdd = () => {
    for (let i = 0; i < quantity; i++) addItem(item);
    close();
  };

  const sheetStyle = closing
    ? undefined
    : { transform: dragY ? `translateY(${dragY}px)` : undefined, transition: dragging ? "none" : undefined };

  const overlayOpacity = dragY > 0 ? Math.max(0.2, 1 - dragY / 500) : 1;

  return createPortal(
    <div className={styles.overlay}>
      <div
        className={`${styles.scrim} ${closing ? styles.scrimClosing : ""}`}
        style={!closing ? { opacity: overlayOpacity } : undefined}
        onClick={close}
        aria-hidden="true"
      />
      <div
        ref={sheetRef}
        className={`${styles.sheet} ${closing ? styles.sheetClosing : ""}`}
        style={sheetStyle}
        role="dialog"
        aria-modal="true"
        aria-label={item.name}
        tabIndex={-1}
      >
        <div
          className={styles.dragZone}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <span className={styles.handle} aria-hidden="true" />
          <div className={styles.media}>
            <img className={styles.backdrop} src={src} alt="" aria-hidden="true" draggable={false} />
            <img
              className={styles.photo}
              src={src}
              alt={item.name}
              draggable={false}
              onError={() => src !== PLACEHOLDER && setSrc(PLACEHOLDER)}
            />
          </div>
        </div>

        <button type="button" className={styles.close} onClick={close} aria-label="Закрыть">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>

        <div className={styles.body}>
          {categoryName && <p className={styles.kicker}>{categoryName}</p>}
          <h2 className={styles.name}>{item.name}</h2>
          {item.description && <p className={styles.description}>{item.description}</p>}

          <div className={styles.priceRow}>
            <span className={styles.price}>{formatPrice(item.price)}</span>
            {inCart > 0 && <span className={styles.inCart}>В корзине: {inCart}</span>}
          </div>

          {item.available ? (
            <div className={styles.actions}>
              <div className={styles.stepper}>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label="Меньше"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M5 12h14" /></svg>
                </button>
                <span aria-live="polite">{quantity}</span>
                <button type="button" onClick={() => setQuantity((q) => Math.min(99, q + 1))} aria-label="Больше">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                </button>
              </div>
              <button type="button" className={styles.add} onClick={handleAdd}>
                <span>В корзину</span>
                <span className={styles.addSum}>{formatPrice(item.price * quantity)}</span>
              </button>
            </div>
          ) : (
            <p className={styles.unavailable}>Сейчас нет в наличии</p>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

export default DishSheet;
