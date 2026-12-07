import { useEffect, useRef } from "react";
import styles from "./CategoryFilter.module.css";

/**
 * Горизонтальная лента категорий. Клик не фильтрует меню,
 * а прокручивает к секции категории (см. useCategoryScrollSpy).
 */
function CategoryFilter({ categories, activeCategory, onCategoryChange }) {
  const filterWrapperRef = useRef(null);
  const activeButtonRef = useRef(null);

  // Держим активную категорию в зоне видимости ленты
  useEffect(() => {
    const button = activeButtonRef.current;
    const wrapper = filterWrapperRef.current;
    if (!button || !wrapper) return;

    const buttonLeft = button.offsetLeft;
    const buttonRight = buttonLeft + button.offsetWidth;
    const visibleLeft = wrapper.scrollLeft;
    const visibleRight = visibleLeft + wrapper.clientWidth;

    if (buttonLeft < visibleLeft + 16 || buttonRight > visibleRight - 16) {
      wrapper.scrollTo({
        left: Math.max(0, buttonLeft - wrapper.clientWidth / 2 + button.offsetWidth / 2),
        behavior: "smooth",
      });
    }
  }, [activeCategory]);

  if (!categories.length) return null;

  return (
    <nav className={styles.filterContainer} id="category-filter" aria-label="Категории меню">
      <div className={styles.filterWrapper} ref={filterWrapperRef}>
        {categories.map((category) => {
          const isActive = activeCategory === category.id;
          return (
            <button
              key={category.id}
              type="button"
              ref={isActive ? activeButtonRef : null}
              className={`${styles.filterButton} ${isActive ? styles.active : ""}`}
              aria-current={isActive ? "true" : undefined}
              onClick={() => onCategoryChange(category.id)}
            >
              <span className={styles.buttonText}>{category.name}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

export default CategoryFilter;
