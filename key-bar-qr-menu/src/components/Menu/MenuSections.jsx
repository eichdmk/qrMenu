import MenuItemCard from "./MenuItemCard";
import { sectionDomId } from "../../hooks/useCategoryScrollSpy";
import styles from "./MenuSections.module.css";

/**
 * Меню, разбитое на секции по категориям.
 * gridClassName / itemClassName — классы сетки и карточки со страницы,
 * чтобы сохранить её оформление.
 */
function MenuSections({ sections, gridClassName, itemClassName, error, onRetry }) {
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
          <div className={gridClassName} style={{ paddingBottom: 0 }}>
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
    </div>
  );
}

export default MenuSections;
