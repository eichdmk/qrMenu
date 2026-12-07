import { useState, useEffect, useMemo } from "react";
import { useParams } from "react-router-dom";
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
        toast.error("Неверный QR-код столика");
      } finally {
        setTableLoading(false);
      }
    };

    fetchTable();
  }, [token]);

  const handleCheckout = async (items, comment = "") => {
    if (!table) return;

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

      console.log('Sending order data:', orderData);
      const response = await createOrder(orderData);
      setOrderId(response.order_id || response.id);
      setOrderPlaced(true);
      clearCart();
      sessionStorage.clear();
      toast.success("Заказ принят!");
    } catch (error) {
      console.error('Order error:', error);
      toast.error("Ошибка при оформлении заказа");
    }
  };

  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.loadingContent}>
          <div className={styles.spinner}></div>
          <h3>Загрузка меню...</h3>
          <p>Подготавливаем для вас лучшие блюда</p>
        </div>
      </div>
    );
  }

  if (!table) {
    return (
      <div className={styles.error}>
        <div className={styles.errorContent}>
          <h2>Столик не найден</h2>
          <p>Проверьте правильность QR-кода или обратитесь к официанту</p>
          <button className={styles.retryButton}>
            Попробовать снова
          </button>
        </div>
      </div>
    );
  }

  if (orderPlaced) {
    return (
      <div className={styles.success}>
        <div className={styles.successContent}>
          <div className={styles.successIcon}>✓</div>
          <div className={styles.headerSection}>
            <h2 className={styles.successTitle}>Заказ принят!</h2>
            {orderId && (
              <div className={styles.orderNumber}>
                <span className={styles.orderNumberLabel}>№</span>
                <span className={styles.orderNumberValue}>{orderId}</span>
              </div>
            )}
          </div>
          <p className={styles.successText}>Официант скоро подойдет к вашему столику</p>
          <div className={styles.tableInfo}>
            <div className={styles.infoContent}>
              <span className={styles.infoLabel}>Столик</span>
              <span className={styles.infoValue}>№{table.name}</span>
            </div>
          </div>
          <button
            className={styles.newOrderButton}
            onClick={() => {
              setOrderPlaced(false);
              setOrderId(null);
            }}
          >
            Сделать новый заказ
          </button>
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
      <QRCart
        onCheckout={handleCheckout}
        checkoutText="Отправить заказ на кухню"
      />
    </div>
  );
}

export default QRTablePage;