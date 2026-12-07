import { memo, useCallback, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useCart } from "../../contexts/CartContext";
import { formatPrice } from "../../utils/format";
import { getImageUrl } from "../../api/constants";
import styles from "./MenuItemCard.module.css";

const PLACEHOLDER = "/placeholder-dish.svg";

const MenuItemCard = memo(({ item }) => {
  const [, setSearchParams] = useSearchParams();
  const { addItem } = useCart();
  const [src, setSrc] = useState(() => getImageUrl(item.image_url));
  const [loaded, setLoaded] = useState(false);
  const [justAdded, setJustAdded] = useState(false);

  // Открываем шторку блюда: ?dish=<id> — кнопка «назад» её закрывает
  const handleCardClick = useCallback(() => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.set("dish", String(item.id));
        return next;
      },
      { state: { dishSheet: true }, preventScrollReset: true }
    );
  }, [setSearchParams, item.id]);

  const handleAddClick = useCallback(
    (e) => {
      e.stopPropagation();
      addItem(item);
      setJustAdded(true);
      setTimeout(() => setJustAdded(false), 1200);
    },
    [addItem, item]
  );

  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleCardClick();
  };

  return (
    <article
      className={`${styles.card} ${!item.available ? styles.unavailable : ""}`}
      onClick={handleCardClick}
      onKeyDown={handleKeyDown}
      tabIndex={0}
    >
      <div className={`${styles.imageWrapper} ${loaded ? styles.loaded : ""}`}>
        {/* Размытая подложка из того же фото — фото показываем целиком, без обрезки */}
        <img className={styles.backdrop} src={src} alt="" aria-hidden="true" />
        <img
          className={styles.photo}
          src={src}
          alt={item.name}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (src !== PLACEHOLDER) setSrc(PLACEHOLDER);
          }}
        />
        {!item.available && (
          <div className={styles.unavailableOverlay}>
            <span>Нет в наличии</span>
          </div>
        )}
      </div>

      <div className={styles.content}>
        <h3 className={styles.name}>{item.name}</h3>
        {item.description && <p className={styles.description}>{item.description}</p>}

        <div className={styles.footer}>
          <span className={styles.price}>{formatPrice(item.price)}</span>
          <button
            type="button"
            className={`${styles.addButton} ${justAdded ? styles.added : ""}`}
            onClick={handleAddClick}
            disabled={!item.available}
            aria-label={item.available ? `Добавить «${item.name}» в корзину` : "Нет в наличии"}
          >
            {justAdded ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            )}
            <span className={styles.buttonText}>{justAdded ? "В корзине" : "В корзину"}</span>
          </button>
        </div>
      </div>
    </article>
  );
});

MenuItemCard.displayName = "MenuItemCard";

export default MenuItemCard;
