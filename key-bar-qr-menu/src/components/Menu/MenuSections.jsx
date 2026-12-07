import { useCallback, useMemo } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import MenuItemCard from "./MenuItemCard";
import DishSheet from "./DishSheet";
import { sectionDomId } from "../../hooks/useCategoryScrollSpy";
import styles from "./MenuSections.module.css";

/**
 * Меню, разбитое на секции по категориям.
 * itemClassName — класс обёртки карточки со страницы (анимация появления).
 */
function MenuSections({ sections, itemClassName, error, onRetry }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const dishId = searchParams.get("dish");

  const openDish = useMemo(() => {
    if (!dishId) return null;
    for (const section of sections) {
      const item = section.items.find((i) => String(i.id) === dishId);
      if (item) return { item, categoryName: section.name };
    }
    return null;
  }, [dishId, sections]);

  const closeDish = useCallback(() => {
    if (location.state?.dishSheet) {
      navigate(-1);
    } else {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("dish");
          return next;
        },
        { replace: true, preventScrollReset: true }
      );
    }
  }, [location.state, navigate, setSearchParams]);

  if (error) {
    return (
      <div className={styles.empty}>
        <p>Не удалось загрузить меню. Проверьте интернет и попробуйте ещё раз.</p>
        {onRetry && (
          <button type="button" className={styles.retry} onClick={onRetry}>
            Обновить
          </button>
        )}
      </div>
    );
  }

  if (!sections.length) {
    return <p className={styles.empty}>Меню пока пустое</p>;
  }

  return (
    <div className={styles.sections} id="menu-grid">
      {sections.map((section) => (
        <section
          key={section.id}
          id={sectionDomId(section.id)}
          className={styles.section}
          aria-labelledby={`${sectionDomId(section.id)}-title`}
        >
          <h3 id={`${sectionDomId(section.id)}-title`} className={styles.sectionTitle}>
            {section.name}
            <span className={styles.sectionCount}>{section.items.length}</span>
          </h3>
          <div className={styles.grid}>
            {section.items.map((item, index) => (
              <div
                key={item.id}
                className={itemClassName}
                style={{ animationDelay: `${Math.min(index, 6) * 0.06}s` }}
              >
                <MenuItemCard item={item} />
              </div>
            ))}
          </div>
        </section>
      ))}

      {openDish && (
        <DishSheet
          key={openDish.item.id}
          item={openDish.item}
          categoryName={openDish.categoryName}
          onClose={closeDish}
        />
      )}
    </div>
  );
}

export default MenuSections;
