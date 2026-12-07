import { useMemo } from "react";
import { useMenuSections } from "../hooks/useMenuSections";
import { useCategoryScrollSpy } from "../hooks/useCategoryScrollSpy";
import MenuSections from "../components/Menu/MenuSections";
import CategoryFilter from "../components/Menu/CategoryFilter";
import CartPreview from "../components/Cart/CartPreview";
import { useScrollToTop } from "../hooks/useScrollToTop";
import { Link } from "react-router-dom";
import { CalendarIcon } from "../components/Icons";
import styles from "./MenuPage.module.css";

function MenuPage() {
  const { sections, loading, error, refetch } = useMenuSections();
  const { activeId, scrollToSection } = useCategoryScrollSpy(
    useMemo(() => sections.map((s) => s.id), [sections])
  );

  // Скроллим наверх при загрузке страницы
  useScrollToTop();
  
  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner}></div>
        <p>Загрузка меню...</p>
      </div>
    );
  }

  return (
    <div className={styles.menuPage}>
      <div className={styles.container} id="menu">
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionTitle}>
            Наше меню
          </h2>
          <p className={styles.sectionSubtitle}>
            Выберите категорию и наслаждайтесь вкусными блюдами
          </p>
        </div>

        {/* Reservation CTA - Premium Hero */}
        <div className={styles.reservationBanner}>
          <div className={styles.reservationOverlay}></div>
          <div className={styles.reservationContent}>
            <div className={styles.reservationText}>
              <div className={styles.kicker}>Резерв столиков</div>
              <h3 className={styles.reservationTitle}>
                <span className={styles.reservationIcon}><CalendarIcon size={22} /></span>
                Ваш вечер — за нашим столом
              </h3>
              <p className={styles.reservationSubtitle}>Выберите удобное время, укажите контакты — мы подготовим идеальное место.</p>
            </div>
            <div className={styles.reservationActions}>
              <Link to="/reservation" className={styles.reservationButton}>
                Забронировать столик
                <svg className={styles.buttonArrow} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
              </Link>
              <Link to="/reservation" className={styles.reservationLink}>Подробнее</Link>
            </div>
          </div>
        </div>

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

      <CartPreview />
    </div>
  );
}

export default MenuPage;

