import { useState, useEffect, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useMenuSections } from "../hooks/useMenuSections";
import { useCategoryScrollSpy } from "../hooks/useCategoryScrollSpy";
import MenuSections from "../components/Menu/MenuSections";
import { createOrder } from "../api/orders";
import { tablesAPI } from "../api/tables";
import { toast } from "react-toastify";
import { useCart } from "../contexts/CartContext";
import CategoryFilter from "../components/Menu/CategoryFilter";
import QRCart from "../components/Cart/QRCart";
import { formatPrice } from "../utils/format";
import { useScrollToTop } from "../hooks/useScrollToTop";
import styles from "./QRTablePage.module.css";

function QRTablePage() {
  const { token } = useParams();
  const { clearCart } = useCart();
  const { sections, loading: menuLoading, error, refetch } = useMenuSections();
  const { activeId, scrollToSection } = useCategoryScrollSpy(
    useMemo(() => sections.map((s) => s.id), [sections])
  );
  const [table, setTable] = useState(null);
  const [tableLoading, setTableLoading] = useState(true);
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [orderId, setOrderId] = useState(null);

  const loading = tableLoading || menuLoading;

  useScrollToTop();
  
  useEffect(() => {
    const fetchTable = async () => {
      try {
        const response = await tablesAPI.getByToken(token);
        setTable(response.data);
      } catch (error) {
        // Экран «Столик не найден» сам всё объясняет — без всплывающего уведомления
      } finally {
        setTableLoading(false);
      }
    };

    fetchTable();
  }, [token]);

  const handleCheckout = async (items, comment = "") => {
    if (!table) return false;

    try {
      const orderData = {
        tableId: table.id,
        orderType: 'dine_in',
        comment: comment, 
        items: items.map(item => ({
          id: item.id,
          quantity: item.quantity,
          price: item.price
        }))
      };

      const response = await createOrder(orderData);
      setOrderId(response.order_id || response.id);
      setOrderPlaced(true);
      clearCart();
      sessionStorage.clear();
      return true;
    } catch (error) {
      console.error('Order error:', error);
      toast.error(error.response?.data?.message || "Не удалось отправить заказ. Попробуйте ещё раз");
      return false;
    }
  };

  if (loading) {
    return (
      <div className={styles.stateScreen}>
        <div className={styles.stateLoader} aria-label="Загрузка" />
        <p className={styles.stateHint}>Открываем меню столика…</p>
      </div>
    );
  }

  if (!table) {
    return (
      <div className={styles.stateScreen}>
        <div className={styles.stateCard}>
          <span className={styles.stateIcon} aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="7" rx="1.5" />
              <rect x="14" y="3" width="7" height="7" rx="1.5" />
              <rect x="3" y="14" width="7" height="7" rx="1.5" />
              <path d="M14 14h3M14 17.5h1.5M20.5 14v.01M17.5 20.5h3.5v-3" />
            </svg>
          </span>
          <span className={styles.stateKicker}>QR-код не сработал</span>
          <h2 className={styles.stateTitle}>Столик не найден</h2>
          <p className={styles.stateText}>
            Возможно, код повреждён или устарел. Отсканируйте его ещё раз или позовите официанта — он поможет с заказом.
          </p>
          <div className={styles.stateActions}>
            <button type="button" className={styles.statePrimary} onClick={() => window.location.reload()}>
              Попробовать снова
            </button>
            <Link to="/" className={styles.stateSecondary}>
              Посмотреть меню
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (orderPlaced) {
    return (
      <div className={styles.stateScreen}>
        <div className={styles.stateCard}>
          <span className={`${styles.stateIcon} ${styles.stateIconSuccess}`} aria-hidden="true">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </span>
          <span className={styles.stateKicker}>Столик {table.name}</span>
          <h2 className={styles.stateTitle}>Заказ принят</h2>
          {orderId && <span className={styles.stateOrder}>№{orderId}</span>}
          <p className={styles.stateText}>Кухня уже получила заказ. Официант принесёт его к вашему столу.</p>
          <div className={styles.stateActions}>
            <button
              type="button"
              className={styles.statePrimary}
              onClick={() => {
                setOrderPlaced(false);
                setOrderId(null);
              }}
            >
              Заказать ещё
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.menuPage}>
      <div className={styles.container} id="menu">
        {/* Шапка: какой это столик и как заказать */}
        <header className={styles.tableHero}>
          <div className={styles.heroText}>
            <span className={styles.heroKicker}>Key Bar · заказ за столом</span>
            <h1 className={styles.heroTitle}>Столик {table.name}</h1>
            <p className={styles.heroSubtitle}>
              Выберите блюда и отправьте заказ — он сразу уйдёт на кухню, а мы принесём его к вашему столу.
            </p>
          </div>
          <ol className={styles.heroSteps}>
            <li>Выберите блюда</li>
            <li>Отправьте заказ</li>
            <li>Ждите за столом</li>
          </ol>
        </header>

        <CategoryFilter
          categories={sections}
          activeCategory={activeId}
          onCategoryChange={scrollToSection}
        />
        <MenuSections
          sections={sections}
          itemClassName={styles.menuItemWrapper}
          error={error}
          onRetry={refetch}
        />
      </div>

      {/* QR Cart */}
      <QRCart onCheckout={handleCheckout} tableName={table.name} />
    </div>
  );
}

export default QRTablePage;