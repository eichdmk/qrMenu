import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMenu } from "../../hooks/useMenu";
import { uploadAPI } from "../../api/upload";
import { formatPrice } from "../../utils/format";
import { getImageUrl } from "../../api/constants";
import { toast } from "react-toastify";
import ImageEditor from "./ImageEditor/ImageEditor";
import styles from "./MenuManager.module.css";

const EMPTY_FORM = {
  name: "",
  description: "",
  price: "",
  categoryId: "",
  image_url: "",
  available: true,
};

const Icon = {
  plus: <path d="M12 5v14M5 12h14" />,
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </>
  ),
  edit: <path d="M4 20h4L18.5 9.5a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4" />,
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />,
  close: <path d="M18 6 6 18M6 6l12 12" />,
  image: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-5-5L5 21" />
    </>
  ),
  crop: <path d="M6 2v14a2 2 0 0 0 2 2h14M18 22V8a2 2 0 0 0-2-2H2" />,
  swap: <path d="M17 3l4 4-4 4M21 7H9M7 21l-4-4 4-4M3 17h12" />,
};

const Svg = ({ name, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {Icon[name]}
  </svg>
);

function MenuManager() {
  const { menuItems, categories, categoriesMap, loading, createMenuItem, updateMenuItem, deleteMenuItem } = useMenu();

  // Список
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  // Панель редактирования
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  // Фото: исходник для редактора + готовый файл к загрузке
  const [imageSource, setImageSource] = useState(null); // File | URL — оригинал, из которого режем кадр
  const [imageFile, setImageFile] = useState(null); // итоговый File после редактора
  const [imagePreview, setImagePreview] = useState(null); // objectURL итогового файла
  const [editorOpen, setEditorOpen] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef(null);
  const prevSourceRef = useRef(undefined); // исходник до выбора нового файла — вернём его при отмене

  useEffect(() => () => imagePreview && URL.revokeObjectURL(imagePreview), [imagePreview]);

  const stats = useMemo(() => {
    const available = menuItems.filter((i) => i.available).length;
    return { total: menuItems.length, available, hidden: menuItems.length - available };
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (categoryFilter !== "all" && String(item.category_id) !== categoryFilter) return false;
      if (!q) return true;
      return (
        item.name?.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q)
      );
    });
  }, [menuItems, query, categoryFilter]);

  // ----- Панель -----
  const resetImageState = () => {
    setImageSource(null);
    setImageFile(null);
    setImagePreview(null);
  };

  const openCreate = () => {
    setEditingItem(null);
    setFormData({
      ...EMPTY_FORM,
      categoryId: categoryFilter !== "all" ? categoryFilter : "",
    });
    resetImageState();
    setPanelOpen(true);
  };

  const openEdit = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name || "",
      description: item.description || "",
      price: item.price ?? "",
      categoryId: item.category_id ? String(item.category_id) : "",
      image_url: item.image_url || "",
      available: item.available,
    });
    resetImageState();
    setPanelOpen(true);
  };

  const closePanel = () => {
    if (saving) return;
    setPanelOpen(false);
    setEditorOpen(false);
  };

  useEffect(() => {
    if (!panelOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !editorOpen) closePanel();
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panelOpen, editorOpen, saving]);

  // ----- Фото -----
  const pickFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Нужен файл изображения (JPG, PNG, WebP)");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      toast.error("Файл больше 25 МБ");
      return;
    }
    prevSourceRef.current = imageSource;
    setImageSource(file);
    setEditorOpen(true);
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    pickFile(e.dataTransfer.files?.[0]);
  };

  const editCurrentImage = () => {
    prevSourceRef.current = undefined;
    // Всегда режем из оригинала, чтобы не терять качество при повторной правке
    if (!imageSource && formData.image_url) {
      setImageSource(getImageUrl(formData.image_url));
    }
    setEditorOpen(true);
  };

  const handleEditorSave = (file) => {
    prevSourceRef.current = undefined;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setEditorOpen(false);
  };

  const handleEditorCancel = () => {
    setEditorOpen(false);
    // Выбрали новый файл, но передумали — возвращаем прежний исходник
    if (prevSourceRef.current !== undefined && imageSource instanceof File) {
      setImageSource(prevSourceRef.current);
    }
    prevSourceRef.current = undefined;
  };

  const removeImage = () => {
    resetImageState();
    setFormData((f) => ({ ...f, image_url: "" }));
  };

  const currentImage = imagePreview || (formData.image_url ? getImageUrl(formData.image_url) : null);

  // ----- Сохранение -----
  const buildPayload = (data) => ({
    name: data.name.trim(),
    description: data.description?.trim() || "",
    price: data.price,
    image_url: data.image_url || "",
    available: data.available,
    category_id: data.categoryId ? parseInt(data.categoryId, 10) : null,
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = buildPayload(formData);
      if (imageFile) {
        const uploadResult = await uploadAPI.uploadImage(imageFile);
        payload.image_url = uploadResult.image_url;
      }

      if (editingItem) {
        await updateMenuItem(editingItem.id, payload);
        toast.success("Блюдо обновлено");
      } else {
        await createMenuItem(payload);
        toast.success("Блюдо добавлено");
      }
      setSaving(false);
      setPanelOpen(false);
      resetImageState();
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.message || "Ошибка при сохранении");
      setSaving(false);
    }
  };

  const toggleAvailable = async (item) => {
    try {
      await updateMenuItem(item.id, {
        name: item.name,
        description: item.description || "",
        price: item.price,
        image_url: item.image_url || "",
        category_id: item.category_id ?? null,
        available: !item.available,
      });
      toast.success(item.available ? "Блюдо скрыто из продажи" : "Блюдо снова в продаже");
    } catch (error) {
      toast.error("Не удалось изменить статус");
    }
  };

  const handleDelete = async (item) => {
    if (!confirm(`Удалить «${item.name}»? Это действие нельзя отменить.`)) return;
    try {
      await deleteMenuItem(item.id);
      toast.success("Блюдо удалено");
      if (editingItem?.id === item.id) setPanelOpen(false);
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || "Ошибка при удалении");
    }
  };

  return (
    <div className={styles.manager}>
      {/* ---------- Статистика ---------- */}
      <div className={styles.stats}>
        <div className={styles.stat}>
          <span className={styles.statValue}>{stats.total}</span>
          <span className={styles.statLabel}>Всего блюд</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statValue}>{stats.available}</span>
          <span className={styles.statLabel}>В продаже</span>
        </div>
        <div className={styles.stat}>
          <span className={`${styles.statValue} ${stats.hidden ? styles.statMuted : ""}`}>{stats.hidden}</span>
          <span className={styles.statLabel}>Скрыто</span>
        </div>
        <div className={styles.stat}>
          <span className={styles.statValue}>{categories.length}</span>
          <span className={styles.statLabel}>Категорий</span>
        </div>
      </div>

      {/* ---------- Панель инструментов ---------- */}
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Svg name="search" />
          <input
            type="search"
            placeholder="Поиск по названию или описанию"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <button type="button" className={styles.primaryButton} onClick={openCreate}>
          <Svg name="plus" />
          Добавить блюдо
        </button>
      </div>

      <div className={styles.chips} role="tablist" aria-label="Фильтр по категориям">
        <button
          type="button"
          className={`${styles.chip} ${categoryFilter === "all" ? styles.chipActive : ""}`}
          onClick={() => setCategoryFilter("all")}
        >
          Все <span>{menuItems.length}</span>
        </button>
        {categories.map((cat) => {
          const count = menuItems.filter((i) => i.category_id === cat.id).length;
          return (
            <button
              key={cat.id}
              type="button"
              className={`${styles.chip} ${categoryFilter === String(cat.id) ? styles.chipActive : ""}`}
              onClick={() => setCategoryFilter(String(cat.id))}
            >
              {cat.name} <span>{count}</span>
            </button>
          );
        })}
      </div>

      {/* ---------- Сетка блюд ---------- */}
      {loading ? (
        <div className={styles.grid}>
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`${styles.card} ${styles.skeleton}`} />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className={styles.empty}>
          <Svg name="image" size={36} />
          <p>{menuItems.length ? "Ничего не найдено" : "В меню пока нет блюд"}</p>
          {!menuItems.length && (
            <button type="button" className={styles.primaryButton} onClick={openCreate}>
              <Svg name="plus" /> Добавить первое блюдо
            </button>
          )}
        </div>
      ) : (
        <div className={styles.grid}>
          {filteredItems.map((item) => (
            <article key={item.id} className={`${styles.card} ${!item.available ? styles.cardMuted : ""}`}>
              <button type="button" className={styles.cardImage} onClick={() => openEdit(item)} aria-label={`Редактировать ${item.name}`}>
                {item.image_url ? (
                  <img src={getImageUrl(item.image_url)} alt="" loading="lazy" />
                ) : (
                  <span className={styles.noImage}>
                    <Svg name="image" size={28} />
                    Нет фото
                  </span>
                )}
                {!item.available && <span className={styles.badge}>Скрыто</span>}
              </button>

              <div className={styles.cardBody}>
                <span className={styles.cardCategory}>
                  {categoriesMap.get(item.category_id)?.name || "Без категории"}
                </span>
                <h4 className={styles.cardTitle}>{item.name}</h4>
                {item.description && <p className={styles.cardDesc}>{item.description}</p>}

                <div className={styles.cardFooter}>
                  <span className={styles.cardPrice}>{formatPrice(item.price)}</span>
                  <label className={styles.switch} title={item.available ? "В продаже" : "Скрыто"}>
                    <input type="checkbox" checked={!!item.available} onChange={() => toggleAvailable(item)} />
                    <span className={styles.switchTrack} />
                  </label>
                </div>
              </div>

              <div className={styles.cardActions}>
                <button type="button" onClick={() => openEdit(item)} title="Редактировать">
                  <Svg name="edit" />
                </button>
                <button type="button" onClick={() => handleDelete(item)} title="Удалить" className={styles.danger}>
                  <Svg name="trash" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* ---------- Боковая панель формы ---------- */}
      {panelOpen &&
        createPortal(
          <div className={styles.drawerOverlay} onMouseDown={(e) => e.target === e.currentTarget && closePanel()}>
            <aside className={styles.drawer} role="dialog" aria-modal="true" aria-label={editingItem ? "Редактирование блюда" : "Новое блюдо"}>
              <header className={styles.drawerHeader}>
                <div>
                  <p className={styles.kicker}>{editingItem ? "Редактирование" : "Новое блюдо"}</p>
                  <h3 className={styles.drawerTitle}>{editingItem ? editingItem.name : "Добавить в меню"}</h3>
                </div>
                <button type="button" className={styles.closeButton} onClick={closePanel} aria-label="Закрыть">
                  <Svg name="close" size={20} />
                </button>
              </header>

              <form id="dish-form" className={styles.form} onSubmit={handleSubmit}>
                {/* Фото */}
                <div className={styles.field}>
                  <span className={styles.label}>Фото</span>
                  {currentImage ? (
                    <div className={styles.photo}>
                      <img src={currentImage} alt="Фото блюда" />
                      {imageFile && <span className={styles.photoBadge}>Новое фото · будет загружено при сохранении</span>}
                      <div className={styles.photoActions}>
                        <button type="button" onClick={editCurrentImage}>
                          <Svg name="crop" size={16} /> Изменить кадр
                        </button>
                        <button type="button" onClick={() => fileInputRef.current?.click()}>
                          <Svg name="swap" size={16} /> Заменить
                        </button>
                        <button type="button" onClick={removeImage} className={styles.danger}>
                          <Svg name="trash" size={16} /> Убрать
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`${styles.dropzone} ${dragOver ? styles.dropzoneActive : ""}`}
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOver(true);
                      }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={onDrop}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => e.key === "Enter" && fileInputRef.current?.click()}
                    >
                      <span className={styles.dropIcon}>
                        <Svg name="image" size={26} />
                      </span>
                      <strong>Перетащите фото сюда</strong>
                      <span>или нажмите, чтобы выбрать · JPG, PNG, WebP</span>
                    </div>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      pickFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </div>

                <label className={styles.field}>
                  <span className={styles.label}>Название</span>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Например, Филадельфия с лососем"
                    required
                    autoFocus={!editingItem}
                  />
                </label>

                <div className={styles.row}>
                  <label className={styles.field}>
                    <span className={styles.label}>Категория</span>
                    <select
                      value={formData.categoryId}
                      onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                      required
                    >
                      <option value="">Выберите…</option>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className={styles.field}>
                    <span className={styles.label}>Цена, ₽</span>
                    <input
                      type="number"
                      inputMode="decimal"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      min="0"
                      step="0.01"
                      placeholder="0"
                      required
                    />
                  </label>
                </div>

                <label className={styles.field}>
                  <span className={styles.label}>
                    Описание <em>{formData.description.length}/300</em>
                  </span>
                  <textarea
                    value={formData.description}
                    maxLength={300}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={4}
                    placeholder="Состав, вес, особенности подачи"
                  />
                </label>

                <label className={styles.toggleRow}>
                  <div>
                    <strong>В продаже</strong>
                    <span>Гости видят блюдо и могут его заказать</span>
                  </div>
                  <span className={styles.switch}>
                    <input
                      type="checkbox"
                      checked={formData.available}
                      onChange={(e) => setFormData({ ...formData, available: e.target.checked })}
                    />
                    <span className={styles.switchTrack} />
                  </span>
                </label>
              </form>

              <footer className={styles.drawerFooter}>
                {editingItem && (
                  <button type="button" className={styles.ghostDanger} onClick={() => handleDelete(editingItem)} disabled={saving}>
                    <Svg name="trash" size={16} /> Удалить
                  </button>
                )}
                <div className={styles.footerRight}>
                  <button type="button" className={styles.secondaryButton} onClick={closePanel} disabled={saving}>
                    Отмена
                  </button>
                  <button type="submit" form="dish-form" className={styles.primaryButton} disabled={saving}>
                    {saving ? "Сохраняем…" : editingItem ? "Сохранить" : "Добавить"}
                  </button>
                </div>
              </footer>
            </aside>
          </div>,
          document.body
        )}

      {editorOpen && imageSource && (
        <ImageEditor source={imageSource} onCancel={handleEditorCancel} onSave={handleEditorSave} />
      )}
    </div>
  );
}

export default MenuManager;
