import { useState, useEffect, useCallback, useRef } from "react";

export const sectionDomId = (id) => `menu-section-${id}`;

const FILTER_ID = "category-filter";

// Высота «шапки» над контентом: sticky-навбар + sticky-фильтр категорий
const getStickyOffset = () => {
  const filter = document.getElementById(FILTER_ID);
  if (!filter) return 0;
  const stickyTop = parseFloat(getComputedStyle(filter).top) || 0;
  return stickyTop + filter.offsetHeight + 16;
};

/**
 * Подсвечивает категорию, секция которой сейчас на экране,
 * и плавно прокручивает к секции по клику.
 */
export const useCategoryScrollSpy = (sectionIds) => {
  const [activeId, setActiveId] = useState(sectionIds[0] ?? null);
  const lockRef = useRef(false);
  const unlockTimerRef = useRef(null);
  const idsKey = sectionIds.join(",");

  useEffect(() => {
    setActiveId((prev) => (sectionIds.includes(prev) ? prev : sectionIds[0] ?? null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  useEffect(() => {
    if (!sectionIds.length) return;
    let frame = null;

    const update = () => {
      frame = null;
      // Пока идёт прокрутка по клику — не перебиваем выбранную категорию
      if (lockRef.current) return;

      const offset = getStickyOffset();
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      if (atBottom) {
        setActiveId(sectionIds[sectionIds.length - 1]);
        return;
      }

      let current = sectionIds[0];
      for (const id of sectionIds) {
        const el = document.getElementById(sectionDomId(id));
        if (el && el.getBoundingClientRect().top - offset <= 1) current = id;
      }
      setActiveId(current);
    };

    const onScroll = () => {
      if (lockRef.current) {
        // Снимаем блокировку, когда прокрутка «успокоилась»
        clearTimeout(unlockTimerRef.current);
        unlockTimerRef.current = setTimeout(() => {
          lockRef.current = false;
        }, 120);
      }
      if (frame === null) frame = requestAnimationFrame(update);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame !== null) cancelAnimationFrame(frame);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);

  const scrollToSection = useCallback((id) => {
    const el = document.getElementById(sectionDomId(id));
    if (!el) return;
    setActiveId(id);
    lockRef.current = true;
    clearTimeout(unlockTimerRef.current);
    // На случай, если прокручивать некуда и scroll-событий не будет
    unlockTimerRef.current = setTimeout(() => {
      lockRef.current = false;
    }, 1000);

    const top = el.getBoundingClientRect().top + window.scrollY - getStickyOffset() + 1;
    window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, []);

  useEffect(() => () => clearTimeout(unlockTimerRef.current), []);

  return { activeId, scrollToSection };
};
