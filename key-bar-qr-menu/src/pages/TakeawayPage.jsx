import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useMenuSections } from "../hooks/useMenuSections";
import { useCategoryScrollSpy } from "../hooks/useCategoryScrollSpy";
import MenuSections from "../components/Menu/MenuSections";
import { createOrder } from "../api/orders";
import { useCart } from "../contexts/CartContext";
import CategoryFilter from "../components/Menu/CategoryFilter";
import CartPreview from "../components/Cart/CartPreview";
import { toast } from "react-toastify";
import { useScrollToTop } from "../hooks/useScrollToTop";
import styles from "./TakeawayPage.module.css";

function TakeawayPage() {
  const { sections, error, refetch } = useMenuSections();
  const { activeId, scrollToSection } = useCategoryScrollSpy(
    useMemo(() => sections.map((s) => s.id), [sections])
  );
  const { items, clearCart } = useCart();
  const navigate = useNavigate();

  const [customerInfo, setCustomerInfo] = useState({ name: "", phone: "" });
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Скроллим наверх при загрузке страницы
  useScrollToTop();
  
  const handleCustomerInfoChange = (e) => {
    const { name, value } = e.target;
    setCustomerInfo((prev) => ({ ...prev, [name]: value }));
  };

  const handleCheckout = async () => {
    if (items.length === 0) {
      toast.error("Ваша корзина пуста!");
      return;
    }
    if (!customerInfo.name || !customerInfo.phone) {
      toast.error("Пожалуйста, укажите имя и телефон");
      return;
    }

    setIsSubmitting(true);
    try {
      const orderData = {
        orderType: "takeaway",
        customerName: customerInfo.name,
        customerPhone: customerInfo.phone,
        items: items.map(item => ({
          id: item.id,
          quantity: item.quantity,
          price: item.price
        }))
      };

      await createOrder(orderData);
      setOrderPlaced(true);
      clearCart();
      toast.success("Заказ на самовывоз оформлен!");
    } catch (error) {
      toast.error("Ошибка при оформлении заказа");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (orderPlaced) {
    return (
      <div className={styles.successPage}>
        <div className={styles.successContent}>
          <div className={styles.successIcon}>✅</div>
          <h1 className={styles.successTitle}>Заказ оформлен!</h1>
          <p className={styles.successText}>
            Ваш заказ на самовывоз принят. Мы сообщим, когда он будет готов.
          </p>
          <div className={styles.orderInfo}>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>👤 Имя:</span>
              <span className={styles.infoValue}>{customerInfo.name}</span>
            </div>
            <div className={styles.infoRow}>
              <span className={styles.infoLabel}>📞 Телефон:</span>
              <span className={styles.infoValue}>{customerInfo.phone}</span>
            </div>
          </div>
          <button 
            className={styles.homeButton} 
            onClick={() => navigate("/")}
          >
            <span className={styles.buttonIcon}>🏠</span>
            Вернуться на главную
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.takeawayPage}>
      <div className={styles.container} id="menu">
        <header className={styles.header}>
          <div className={styles.headerContent}>
            <div className={styles.headerIcon}>🥡</div>
            <div className={styles.headerText}>
              <h1 className={styles.headerTitle}>Заказ с собой</h1>
              <p className={styles.headerSubtitle}>
                Выберите блюда из меню, затем перейдите в корзину для оформления заказа
              </p>
            </div>
          </div>
        </header>

        <CategoryFilter
          categories={sections}
          activeCategory={activeId}
          onCategoryChange={scrollToSection}
        />
        <MenuSections
          sections={sections}
          gridClassName={styles.menuGrid}
          itemClassName={styles.menuItemWrapper}
          error={error}
          onRetry={refetch}
        />
      </div>

      <CartPreview />
    </div>
  );
}

export default TakeawayPage;
