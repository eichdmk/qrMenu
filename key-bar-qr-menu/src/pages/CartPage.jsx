import { useNavigate } from "react-router-dom";
import { useCart } from "../contexts/CartContext";
import { formatPrice } from "../utils/format";
import { getImageUrl } from "../api/constants";
import { useScrollToTop } from "../hooks/useScrollToTop";
import styles from "./CartPage.module.css";

const plural = (n, one, few, many) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};

const Svg = ({ d, size = 16, width = 2.2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

const ICON = {
  minus: "M5 12h14",
  plus: "M12 5v14M5 12h14",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  close: "M18 6 6 18M6 6l12 12",
  back: "M19 12H5M11 6l-6 6 6 6",
  bag: "M6 7h12l1 13H5L6 7zM9 7V6a3 3 0 0 1 6 0v1",
};

function CartPage() {
  const navigate = useNavigate();
  const { items, removeItem, updateQuantity, total, itemCount, clearCart } = useCart();

  useScrollToTop();

  if (items.length === 0) {
    return (
      <div className={styles.cartPage}>
        <div className={styles.emptyCart}>
          <span className={styles.emptyIcon}>
            <Svg d={ICON.bag} size={30} width={1.8} />
          </span>
          <h2 className={styles.emptyTitle}>Корзина пуста</h2>
          <p className={styles.emptyText}>Загляните в меню — там много вкусного</p>
          <button className={styles.primaryButton} onClick={() => navigate("/")}>
            Перейти в меню
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.cartPage}>
      <div className={styles.container}>
        <header className={styles.header}>
          <button className={styles.backLink} onClick={() => navigate("/")}>
            <Svg d={ICON.back} /> Вернуться в меню
          </button>
          <h1 className={styles.title}>Корзина</h1>
          <p className={styles.subtitle}>
            {itemCount} {plural(itemCount, "позиция", "позиции", "позиций")}
          </p>
        </header>

        <div className={styles.content}>
          <section className={styles.itemsCard} aria-label="Состав заказа">
            <ul className={styles.items}>
              {items.map((item) => (
                <li key={item.id} className={styles.item}>
                  <div className={styles.thumb}>
                    <img
                      src={getImageUrl(item.image_url)}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = "/placeholder-dish.svg";
                      }}
                    />
                  </div>

                  <div className={styles.info}>
                    <h3 className={styles.name}>{item.name}</h3>
                    {item.description && <p className={styles.description}>{item.description}</p>}
                    <span className={styles.unitPrice}>{formatPrice(item.price)} / шт.</span>
                  </div>

                  <div className={styles.controls}>
                    <div className={styles.stepper}>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity - 1)}
                        aria-label={item.quantity <= 1 ? "Удалить" : "Меньше"}
                      >
                        <Svg d={item.quantity <= 1 ? ICON.trash : ICON.minus} size={15} />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.id, item.quantity + 1)}
                        aria-label="Больше"
                      >
                        <Svg d={ICON.plus} size={15} />
                      </button>
                    </div>
                    <span className={styles.lineTotal}>{formatPrice(item.price * item.quantity)}</span>
                  </div>

                  <button
                    type="button"
                    className={styles.remove}
                    onClick={() => removeItem(item.id)}
                    aria-label={`Удалить «${item.name}»`}
                    title="Удалить"
                  >
                    <Svg d={ICON.close} size={14} />
                  </button>
                </li>
              ))}
            </ul>

            <button type="button" className={styles.clearButton} onClick={clearCart}>
              Очистить корзину
            </button>
          </section>

          <aside className={styles.summary}>
            <h3 className={styles.summaryTitle}>Ваш заказ</h3>
            <div className={styles.summaryRow}>
              <span>
                {itemCount} {plural(itemCount, "позиция", "позиции", "позиций")}
              </span>
              <span>{formatPrice(total)}</span>
            </div>
            <div className={styles.summaryTotal}>
              <span>Итого</span>
              <strong>{formatPrice(total)}</strong>
            </div>

            <div className={styles.actions}>
              <button className={styles.primaryButton} onClick={() => navigate("/takeaway/checkout")}>
                Заберу сам
              </button>
              <button className={styles.secondaryButton} onClick={() => navigate("/delivery/checkout")}>
                Доставка на дом
              </button>
            </div>
            <p className={styles.note}>Способ оплаты выберете на следующем шаге</p>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default CartPage;
