import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./ImageEditor.module.css";

// Пропорции как в «Фото» на iPhone
const ASPECTS = [
  { id: "1:1", label: "Квадрат", value: 1 },
  { id: "4:3", label: "4:3", value: 4 / 3 },
  { id: "3:4", label: "3:4", value: 3 / 4 },
  { id: "free", label: "Свободно", value: null },
];
const MIN_SIZE = 48; // px — минимальная рамка на экране
const OUTPUT_LONG_SIDE = 1600;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

// Самая большая рамка нужных пропорций по центру
const defaultCrop = (aspect, W, H) => {
  if (!aspect || !W || !H) return { x: 0, y: 0, w: 1, h: 1 };
  let w = W;
  let h = W / aspect;
  if (h > H) {
    h = H;
    w = H * aspect;
  }
  return { x: (W - w) / 2 / W, y: (H - h) / 2 / H, w: w / W, h: h / H };
};

/**
 * Обрезка фото в стиле iPhone: рамка с уголками поверх фото.
 * source — File/Blob или URL. onSave(file: File) получает готовый JPEG.
 */
function ImageEditor({ source, initialAspect = "1:1", onCancel, onSave }) {
  const stageRef = useRef(null);
  const imgRef = useRef(null);
  const drag = useRef(null);

  const [src, setSrc] = useState(null);
  const [natural, setNatural] = useState(null); // { w, h }
  const [error, setError] = useState(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [aspectId, setAspectId] = useState(initialAspect);
  const [rotation, setRotation] = useState(0);
  const [crop, setCrop] = useState(null); // доли от показанного фото: { x, y, w, h }
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);

  const aspect = ASPECTS.find((a) => a.id === aspectId)?.value ?? null;

  // ---- Источник ----
  useEffect(() => {
    let objectUrl = null;
    if (source instanceof Blob) {
      objectUrl = URL.createObjectURL(source);
      setSrc(objectUrl);
    } else if (typeof source === "string") {
      // Кэш-бастер: фото могло закэшироваться без CORS-заголовков
      setSrc(source + (source.includes("?") ? "&" : "?") + "edit=" + Date.now());
    }
    return () => objectUrl && URL.revokeObjectURL(objectUrl);
  }, [source]);

  // ---- Размер сцены ----
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      setBox({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Повёрнутое фото и его размер на экране (целиком, по центру)
  const rotated = useMemo(() => {
    if (!natural) return null;
    const swap = rotation % 180 !== 0;
    return { w: swap ? natural.h : natural.w, h: swap ? natural.w : natural.h };
  }, [natural, rotation]);

  const view = useMemo(() => {
    if (!rotated || !box.w || !box.h) return null;
    const s = Math.min(box.w / rotated.w, box.h / rotated.h);
    const W = rotated.w * s;
    const H = rotated.h * s;
    return { s, W, H, left: (box.w - W) / 2, top: (box.h - H) / 2 };
  }, [rotated, box]);

  // Новая рамка при загрузке, повороте, смене пропорций
  useEffect(() => {
    if (view) setCrop(defaultCrop(aspect, view.W, view.H));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [natural, rotation, aspectId, !!view]);

  // ---- Esc и блокировка прокрутки ----
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onCancel]);

  // ---- Перетаскивание рамки ----
  const startDrag = (type) => (e) => {
    if (!view || !crop) return;
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      type,
      startX: e.clientX,
      startY: e.clientY,
      rect: { x: crop.x * view.W, y: crop.y * view.H, w: crop.w * view.W, h: crop.h * view.H },
    };
    setDragging(true);
  };

  const onDrag = (e) => {
    const d = drag.current;
    if (!d || !view) return;
    const { W, H } = view;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    const r = d.rect;
    let next;

    if (d.type === "move") {
      next = { x: clamp(r.x + dx, 0, W - r.w), y: clamp(r.y + dy, 0, H - r.h), w: r.w, h: r.h };
    } else if (aspect && d.type.length === 2) {
      // Угол с фиксированными пропорциями: противоположный угол стоит на месте
      const east = d.type.includes("e");
      const south = d.type.includes("s");
      const anchorX = east ? r.x : r.x + r.w;
      const anchorY = south ? r.y : r.y + r.h;
      const wFromX = east ? r.w + dx : r.w - dx;
      const wFromY = (south ? r.h + dy : r.h - dy) * aspect;
      const maxW = Math.min(east ? W - anchorX : anchorX, (south ? H - anchorY : anchorY) * aspect);
      const w = clamp(Math.max(wFromX, wFromY), Math.max(MIN_SIZE, MIN_SIZE * aspect), maxW);
      const h = w / aspect;
      next = { x: east ? anchorX : anchorX - w, y: south ? anchorY : anchorY - h, w, h };
    } else {
      // Свободно: тянем любой край
      let left = r.x;
      let top = r.y;
      let right = r.x + r.w;
      let bottom = r.y + r.h;
      if (d.type.includes("w")) left = clamp(left + dx, 0, right - MIN_SIZE);
      if (d.type.includes("e")) right = clamp(right + dx, left + MIN_SIZE, W);
      if (d.type.includes("n")) top = clamp(top + dy, 0, bottom - MIN_SIZE);
      if (d.type.includes("s")) bottom = clamp(bottom + dy, top + MIN_SIZE, H);
      next = { x: left, y: top, w: right - left, h: bottom - top };
    }

    setCrop({ x: next.x / W, y: next.y / H, w: next.w / W, h: next.h / H });
  };

  const endDrag = () => {
    drag.current = null;
    setDragging(false);
  };

  const rotateLeft = () => setRotation((r) => (r + 270) % 360);

  const reset = () => {
    setRotation(0);
    if (view && rotation === 0) setCrop(defaultCrop(aspect, view.W, view.H));
  };

  const changed =
    rotation !== 0 ||
    (crop && view && JSON.stringify(crop) !== JSON.stringify(defaultCrop(aspect, view.W, view.H)));

  // ---- Сохранение ----
  const handleSave = async () => {
    if (!natural || !rotated || !crop) return;
    setSaving(true);
    try {
      const cx = crop.x * rotated.w;
      const cy = crop.y * rotated.h;
      const cw = crop.w * rotated.w;
      const ch = crop.h * rotated.h;
      const k = Math.min(1, OUTPUT_LONG_SIDE / Math.max(cw, ch));

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(cw * k));
      canvas.height = Math.max(1, Math.round(ch * k));
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.scale(k, k);
      ctx.translate(-cx, -cy);
      ctx.translate(rotated.w / 2, rotated.h / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(imgRef.current, -natural.w / 2, -natural.h / 2, natural.w, natural.h);

      const blob = await new Promise((resolve, reject) => {
        try {
          canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("empty"))), "image/jpeg", 0.92);
        } catch (err) {
          reject(err);
        }
      });
      await onSave(new File([blob], `dish-${Date.now()}.jpg`, { type: "image/jpeg" }));
    } catch (err) {
      console.error(err);
      setError(
        err?.name === "SecurityError"
          ? "Браузер не разрешил обработать это фото. Загрузите файл заново с устройства."
          : "Не удалось сохранить фото. Попробуйте ещё раз."
      );
    } finally {
      setSaving(false);
    }
  };

  const px = crop && view ? { x: crop.x * view.W, y: crop.y * view.H, w: crop.w * view.W, h: crop.h * view.H } : null;
  const handles = aspect ? ["nw", "ne", "sw", "se"] : ["nw", "ne", "sw", "se", "n", "s", "e", "w"];

  return createPortal(
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Обрезка фото">
      <header className={styles.topBar}>
        <button type="button" className={styles.textButton} onClick={onCancel}>
          Отмена
        </button>
        <span className={styles.title}>Обрезка</span>
        <button
          type="button"
          className={`${styles.textButton} ${styles.done}`}
          onClick={handleSave}
          disabled={!natural || saving}
        >
          {saving ? "…" : "Готово"}
        </button>
      </header>

      <div className={styles.stage} ref={stageRef}>
        {src && (
          <div
            className={styles.photoBox}
            style={view ? { left: view.left, top: view.top, width: view.W, height: view.H } : { opacity: 0 }}
          >
            <img
              ref={imgRef}
              src={src}
              alt=""
              draggable={false}
              crossOrigin={typeof source === "string" ? "anonymous" : undefined}
              className={styles.photo}
              onLoad={(e) => {
                setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight });
                setError(null);
              }}
              onError={() => setError("Не удалось открыть фото. Попробуйте загрузить файл заново.")}
              style={
                natural && view
                  ? {
                      width: natural.w * view.s,
                      height: natural.h * view.s,
                      transform: `translate(-50%, -50%) rotate(${rotation}deg)`,
                    }
                  : undefined
              }
            />

            {px && (
              <div
                className={`${styles.crop} ${dragging ? styles.cropActive : ""}`}
                style={{ left: px.x, top: px.y, width: px.w, height: px.h }}
                onPointerDown={startDrag("move")}
                onPointerMove={onDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
              >
                <span className={styles.grid} aria-hidden="true" />
                {handles.map((h) => (
                  <span
                    key={h}
                    className={`${styles.handle} ${styles[`h_${h}`]}`}
                    onPointerDown={startDrag(h)}
                    onPointerMove={onDrag}
                    onPointerUp={endDrag}
                    onPointerCancel={endDrag}
                    aria-hidden="true"
                  />
                ))}
              </div>
            )}
          </div>
        )}
        {!natural && !error && <div className={styles.spinner} />}
        {error && <p className={styles.error}>{error}</p>}
      </div>

      <footer className={styles.bottomBar}>
        <div className={styles.aspects} role="radiogroup" aria-label="Пропорции">
          {ASPECTS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={aspectId === a.id}
              className={`${styles.aspect} ${aspectId === a.id ? styles.aspectActive : ""}`}
              onClick={() => setAspectId(a.id)}
            >
              {a.label}
            </button>
          ))}
        </div>

        <div className={styles.tools}>
          <button type="button" className={styles.tool} onClick={rotateLeft} aria-label="Повернуть">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M4 13V9a5 5 0 0 1 5-5h2M8.5 1.5 11 4 8.5 6.5" />
            </svg>
          </button>
          <button
            type="button"
            className={`${styles.resetButton} ${changed ? styles.resetVisible : ""}`}
            onClick={reset}
            disabled={!changed}
          >
            Сбросить
          </button>
        </div>
      </footer>
    </div>,
    document.body
  );
}

export default ImageEditor;
