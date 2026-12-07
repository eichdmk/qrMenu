import { useState, useEffect, useMemo, useCallback } from "react";
import { menuAPI } from "../api/menu";
import { categoriesAPI } from "../api/categories";

const UNCATEGORIZED_ID = "other";

/**
 * Загружает всё меню одним запросом и группирует блюда по категориям.
 * Возвращает только непустые секции в порядке категорий.
 */
export const useMenuSections = () => {
  const [menuItems, setMenuItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchMenu = useCallback(async () => {
    try {
      setLoading(true);
      const [menuRes, categoriesRes] = await Promise.all([
        menuAPI.getAll(),
        categoriesAPI.getAll(),
      ]);
      setMenuItems(menuRes.data || []);
      setCategories(categoriesRes.data || []);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMenu();
  }, [fetchMenu]);

  const sections = useMemo(() => {
    const byCategory = new Map();
    for (const item of menuItems) {
      const key = item.category_id ?? UNCATEGORIZED_ID;
      if (!byCategory.has(key)) byCategory.set(key, []);
      byCategory.get(key).push(item);
    }

    const result = [];
    for (const category of categories) {
      const items = byCategory.get(category.id);
      if (items?.length) {
        result.push({ id: category.id, name: category.name, items });
        byCategory.delete(category.id);
      }
    }

    // Блюда без категории или с удалённой категорией — в конец
    const rest = [...byCategory.values()].flat();
    if (rest.length) {
      result.push({ id: UNCATEGORIZED_ID, name: "Другое", items: rest });
    }
    return result;
  }, [menuItems, categories]);

  return { sections, loading, error, refetch: fetchMenu };
};
