import { useEffect, useMemo, useRef, useState } from "react";
import { useMenu } from "../../hooks/useMenu";
import { categoriesAPI } from "../../api/categories";
import { toast } from "react-toastify";
import styles from "./CategoryManager.module.css";

const Icon = ({ d, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICON = {
  plus: "M12 5v14M5 12h14",
  edit: "M4 20h4L18.5 9.5a2.8 2.8 0 0 0-4-4L4 16v4z",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  check: "M20 6 9 17l-5-5",
  close: "M18 6 6 18M6 6l12 12",
};

const dishesWord = (n) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "блюдо";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "блюда";
  return "блюд";
};

function CategoryManager() {
  const { categories, menuItems, loading, refetch } = useMenu();
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState("");
  const [savingId, setSavingId] = useState(null);
  const editInputRef = useRef(null);

  const counts = useMemo(() => {
    const map = new Map();
    for (const item of menuItems) map.set(item.category_id, (map.get(item.category_id) || 0) + 1);
    return map;
  }, [menuItems]);

  useEffect(() => {
    if (editingId) editInputRef.current?.select();
  }, [editingId]);

  const errorText = (error, fallback) => error.response?.data?.message || fallback;

  const handleAdd = async (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) return;
    setAdding(true);
    try {
      await categoriesAPI.create({ name });
      setNewName("");
      await refetch();
      toast.success("Категория добавлена");
    } catch (error) {
      toast.error(errorText(error, "Не удалось добавить категорию"));
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (category) => {
    setEditingId(category.id);
    setEditName(category.name);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
  };

  const saveEdit = async (category) => {
    const name = editName.trim();
    if (!name || name === category.name) {
      cancelEdit();
      return;
    }
    setSavingId(category.id);
    try {
      await categoriesAPI.update(category.id, { name });
      await refetch();
      cancelEdit();
    } catch (error) {
      toast.error(errorText(error, "Не удалось переименовать"));
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (category) => {
    const count = counts.get(category.id) || 0;
    const note = count ? `\n\n${count} ${dishesWord(count)} останутся без категории.` : "";
    if (!confirm(`Удалить категорию «${category.name}»?${note}`)) return;
    try {
      await categoriesAPI.delete(category.id);
      await refetch();
      toast.success("Категория удалена");
    } catch (error) {
      toast.error(errorText(error, "Не удалось удалить категорию"));
    }
  };

  return (
    <div className={styles.manager}>
      <form className={styles.addRow} onSubmit={handleAdd}>
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Новая категория, например «Супы»"
          maxLength={100}
          aria-label="Название новой категории"
        />
        <button type="submit" className={styles.primary} disabled={adding || !newName.trim()}>
          <Icon d={ICON.plus} />
          {adding ? "Добавляем…" : "Добавить"}
        </button>
      </form>

      <div className={styles.list}>
        {loading && categories.length === 0 ? (
          Array.from({ length: 4 }).map((_, i) => <div key={i} className={`${styles.row} ${styles.skeleton}`} />)
        ) : categories.length === 0 ? (
          <p className={styles.empty}>Категорий пока нет — добавьте первую выше</p>
        ) : (
          categories.map((category) => {
            const count = counts.get(category.id) || 0;
            const isEditing = editingId === category.id;
            return (
              <div key={category.id} className={`${styles.row} ${isEditing ? styles.rowEditing : ""}`}>
                {isEditing ? (
                  <form
                    className={styles.editForm}
                    onSubmit={(e) => {
                      e.preventDefault();
                      saveEdit(category);
                    }}
                  >
                    <input
                      ref={editInputRef}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      onKeyDown={(e) => e.key === "Escape" && cancelEdit()}
                      maxLength={100}
                      aria-label="Название категории"
                    />
                    <button type="submit" className={styles.iconButton} disabled={savingId === category.id} title="Сохранить">
                      <Icon d={ICON.check} />
                    </button>
                    <button type="button" className={styles.iconButton} onClick={cancelEdit} title="Отмена">
                      <Icon d={ICON.close} />
                    </button>
                  </form>
                ) : (
                  <>
                    <button type="button" className={styles.name} onClick={() => startEdit(category)} title="Переименовать">
                      {category.name}
                    </button>
                    <span className={styles.count}>
                      {count ? `${count} ${dishesWord(count)}` : "пусто"}
                    </span>
                    <div className={styles.actions}>
                      <button type="button" className={styles.iconButton} onClick={() => startEdit(category)} title="Переименовать">
                        <Icon d={ICON.edit} />
                      </button>
                      <button type="button" className={`${styles.iconButton} ${styles.danger}`} onClick={() => handleDelete(category)} title="Удалить">
                        <Icon d={ICON.trash} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>

      {categories.length > 0 && (
        <p className={styles.hint}>Нажмите на название, чтобы переименовать. Enter — сохранить, Esc — отмена.</p>
      )}
    </div>
  );
}

export default CategoryManager;
