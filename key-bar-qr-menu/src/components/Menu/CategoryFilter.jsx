import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import styles from "./CategoryFilter.module.css";

/**
 * Лента категорий в стиле iOS liquid glass.
 * Клик не фильтрует меню, а прокручивает к секции (см. useCategoryScrollSpy).
 * Выбранную категорию подсвечивает стеклянная «линза», которая перетекает между пунктами.
 */
function CategoryFilter({ categories, activeCategory, onCategoryChange }) {
  const wrapperRef = useRef(null);
  const buttonRefs = useRef(new Map());
  const [lens, setLens] = useState(null); // { left, width }
  const [stretching, setStretching] = useState(false);
  const prevLeft = useRef(null);

  const measure = useCallback(() => {
    const button = buttonRefs.current.get(activeCategory);
    if (!button) return;
    const next = { left: button.offsetLeft, width: button.offsetWidth };
    setLens((prev) => (prev && prev.left === next.left && prev.width === next.width ? prev : next));
  }, [activeCategory]);

  // Положение линзы — до отрисовки, чтобы не мигала
  useLayoutEffect(() => {
    measure();
  }, [measure, categories]);

  useEffect(() => {
    window.addEventListener("resize", measure);
    // Шрифты догружаются позже и меняют ширину пунктов
    document.fonts?.ready?.then(measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure]);

  // Короткое «растяжение» линзы при переезде — эффект жидкости
  useEffect(() => {
    if (!lens) return;
    if (prevLeft.current !== null && prevLeft.current !== lens.left) {
      setStretching(true);
      const t = setTimeout(() => setStretching(false), 260);
      prevLeft.current = lens.left;
      return () => clearTimeout(t);
    }
    prevLeft.current = lens.left;
  }, [lens]);

  // Держим активную категорию в зоне видимости ленты
  useEffect(() => {
    const button = buttonRefs.current.get(activeCategory);
    const wrapper = wrapperRef.current;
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
      <div className={styles.glass}>
        <div className={styles.filterWrapper} ref={wrapperRef}>
          {lens && (
            <span
              className={`${styles.lens} ${stretching ? styles.lensStretch : ""}`}
              style={{ transform: `translateX(${lens.left}px)`, width: lens.width }}
              aria-hidden="true"
            />
          )}
          {categories.map((category) => {
            const isActive = activeCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                ref={(el) => {
                  if (el) buttonRefs.current.set(category.id, el);
                  else buttonRefs.current.delete(category.id);
                }}
                className={`${styles.filterButton} ${isActive ? styles.active : ""}`}
                aria-current={isActive ? "true" : undefined}
                onClick={() => onCategoryChange(category.id)}
              >
                <span className={styles.buttonText}>{category.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}

export default CategoryFilter;
