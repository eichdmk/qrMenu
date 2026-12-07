import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./ImageEditor.module.css";

const ASPECTS = [
  { id: "1:1", label: "1:1", value: 1 },
  { id: "4:3", label: "4:3", value: 4 / 3 },
  { id: "3:4", label: "3:4", value: 3 / 4 },
];
const MAX_ZOOM = 5;
const OUTPUT_LONG_SIDE = 1600;

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

/**
 * Редактор фото блюда: перемещение, масштаб, поворот, пропорции.
 * source — File/Blob или URL. onSave(file: File) получает готовый JPEG.
 */
function ImageEditor({ source, initialAspect = "1:1", onCancel, onSave }) {
  const frameBoxRef = useRef(null);
  const imgRef = useRef(null);
  const pointers = useRef(new Map());
  const gesture = useRef(null);

  const [src, setSrc] = useState(null);
  const [natural, setNatural] = useState(null); // { w, h }
  const [loadError, setLoadError] = useState(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [aspectId, setAspectId] = useState(initialAspect);
  const [rotation, setRotation] = useState(0); // 0 | 90 | 180 | 270
  const [zoom, setZoom] = useState(1); // 1 = кадр заполнен полностью
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [background, setBackground] = useState("#ffffff");
  const [saving, setSaving] = useState(false);

  const aspect = ASPECTS.find((a) => a.id === aspectId)?.value ?? 1;

  // --- Источник изображения ---
  useEffect(() => {
    let objectUrl = null;
    if (source instanceof Blob) {
      objectUrl = URL.createObjectURL(source);
      setSrc(objectUrl);
    } else if (typeof source === "string") {
      // Кэш-бастер: картинку могли закэшировать без CORS-заголовков
      setSrc(source + (source.includes("?") ? "&" : "?") + "edit=" + Date.now());
    }
    return () => objectUrl && URL.revokeObjectURL(objectUrl);
  }, [source]);

  // --- Размер области редактирования ---
  useLayoutEffect(() => {
    const el = frameBoxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBox({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Кадр вписан в доступную область с нужными пропорциями
  const frame = useMemo(() => {
    if (!box.w || !box.h) return { w: 0, h: 0 };
    let w = box.w;
    let h = w / aspect;
    if (h > box.h) {
      h = box.h;
      w = h * aspect;
    }
    return { w: Math.floor(w), h: Math.floor(h) };
  }, [box, aspect]);

  const rotated = useMemo(() => {
    if (!natural) return null;
    const swap = rotation % 180 !== 0;
    return { w: swap ? natural.h : natural.w, h: swap ? natural.w : natural.h };
  }, [natural, rotation]);

  // Базовый масштаб: фото полностью закрывает кадр
  const coverScale = rotated && frame.w ? Math.max(frame.w / rotated.w, frame.h / rotated.h) : 1;
  // Минимальный зум: фото целиком помещается в кадр (поля заливаются фоном)
  const minZoom = rotated && frame.w ? Math.min(frame.w / rotated.w, frame.h / rotated.h) / coverScale : 1;
  const scale = coverScale * zoom;

  const clampOffset = useCallback(
    (o, z = zoom) => {
      if (!rotated) return o;
      const s = coverScale * z;
      const limX = Math.abs(rotated.w * s - frame.w) / 2;
      const limY = Math.abs(rotated.h * s - frame.h) / 2;
      return { x: clamp(o.x, -limX, limX), y: clamp(o.y, -limY, limY) };
    },
    [rotated, coverScale, frame, zoom]
  );

  // При смене кадра/поворота держим фото в допустимых границах
  useEffect(() => {
    setOffset((o) => clampOffset(o));
  }, [clampOffset]);

  // Масштабируем относительно точки под курсором/пальцами (координаты от центра кадра)
  const applyZoom = (nextZoom, focal = { x: 0, y: 0 }) => {
    const z = clamp(nextZoom, minZoom, MAX_ZOOM);
    const k = z / zoom;
    const next = { x: focal.x - (focal.x - offset.x) * k, y: focal.y - (focal.y - offset.y) * k };
    setZoom(z);
    setOffset(clampOffset(next, z));
  };

  // --- Жесты: перетаскивание и щипок ---
  const toFrameCoords = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 };
  };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, toFrameCoords(e));
    const pts = [...pointers.current.values()];
    if (pts.length === 1) {
      gesture.current = { type: "pan", start: pts[0], startOffset: offset };
    } else if (pts.length === 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      gesture.current = { type: "pinch", dist, zoom };
    }
  };

  const onPointerMove = (e) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, toFrameCoords(e));
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    if (!g) return;
    if (g.type === "pan" && pts.length === 1) {
      setOffset(
        clampOffset({ x: g.startOffset.x + pts[0].x - g.start.x, y: g.startOffset.y + pts[0].y - g.start.y })
      );
    } else if (g.type === "pinch" && pts.length === 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 };
      applyZoom((g.zoom * dist) / g.dist, mid);
    }
  };

  const onPointerUp = (e) => {
    pointers.current.delete(e.pointerId);
    const pts = [...pointers.current.values()];
    gesture.current = pts.length === 1 ? { type: "pan", start: pts[0], startOffset: offset } : null;
  };

  const onWheel = (e) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const focal = { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 };
    applyZoom(zoom * Math.exp(-e.deltaY * 0.0015), focal);
  };

  // React вешает wheel как passive — регистрируем вручную, чтобы работал preventDefault
  const stageRef = useRef(null);
  const wheelHandler = useRef(onWheel);
  wheelHandler.current = onWheel;
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const h = (e) => wheelHandler.current(e);
    el.addEventListener("wheel", h, { passive: false });
    return () => el.removeEventListener("wheel", h);
  }, [natural]);

  // --- Клавиатура ---
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onCancel]);

  const rotate = (dir) => {
    setRotation((r) => (r + dir * 90 + 360) % 360);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const reset = () => {
    setRotation(0);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const fitWhole = () => {
    setZoom(minZoom);
    setOffset({ x: 0, y: 0 });
  };

  // --- Экспорт ---
  const handleSave = async () => {
    if (!natural || !frame.w) return;
    setSaving(true);
    try {
      const outW = aspect >= 1 ? OUTPUT_LONG_SIDE : Math.round(OUTPUT_LONG_SIDE * aspect);
      const outH = Math.round(outW / aspect);
      const k = outW / frame.w;

      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, outW, outH);
      ctx.translate(outW / 2 + offset.x * k, outH / 2 + offset.y * k);
      ctx.rotate((rotation * Math.PI) / 180);
      const dw = natural.w * scale * k;
      const dh = natural.h * scale * k;
      ctx.drawImage(imgRef.current, -dw / 2, -dh / 2, dw, dh);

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
      setLoadError(
        err?.name === "SecurityError"
          ? "Браузер не разрешил обработать это фото (CORS). Загрузите файл заново с компьютера."
          : "Не удалось сохранить фото. Попробуйте ещё раз."
      );
    } finally {
      setSaving(false);
    }
  };

  const zoomPercent = Math.round(((zoom - minZoom) / (MAX_ZOOM - minZoom || 1)) * 100);

  return createPortal(
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Редактор фото">
      <div className={styles.editor}>
        <header className={styles.header}>
          <div>
            <p className={styles.kicker}>Фото блюда</p>
            <h3 className={styles.title}>Настройте кадр</h3>
          </div>
          <button type="button" className={styles.iconButton} onClick={onCancel} aria-label="Закрыть">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </header>

        <div className={styles.stageBox} ref={frameBoxRef}>
          {src && (
            <div
              ref={stageRef}
              className={styles.frame}
              style={{ width: frame.w, height: frame.h, background }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <img
                ref={imgRef}
                src={src}
                crossOrigin={typeof source === "string" ? "anonymous" : undefined}
                alt=""
                draggable={false}
                className={styles.image}
                onLoad={(e) => {
                  setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight });
                  setLoadError(null);
                }}
                onError={() => setLoadError("Не удалось открыть фото. Попробуйте загрузить файл заново.")}
                style={
                  natural
                    ? {
                        width: natural.w * scale,
                        height: natural.h * scale,
                        transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg)`,
                      }
                    : { opacity: 0 }
                }
              />
              {/* Сетка третей */}
              <div className={styles.grid} aria-hidden="true" />
              {!natural && !loadError && <div className={styles.spinner} />}
            </div>
          )}
          {loadError && <p className={styles.error}>{loadError}</p>}
        </div>

        <p className={styles.hint}>Перетаскивайте фото, масштабируйте колёсиком или двумя пальцами</p>

        <div className={styles.controls}>
          <div className={styles.zoomRow}>
            <button type="button" className={styles.iconButton} onClick={() => applyZoom(zoom / 1.2)} aria-label="Уменьшить">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 12h14" /></svg>
            </button>
            <input
              type="range"
              className={styles.slider}
              min={minZoom}
              max={MAX_ZOOM}
              step={0.01}
              value={zoom}
              onChange={(e) => applyZoom(parseFloat(e.target.value))}
              style={{ "--fill": `${zoomPercent}%` }}
              aria-label="Масштаб"
            />
            <button type="button" className={styles.iconButton} onClick={() => applyZoom(zoom * 1.2)} aria-label="Увеличить">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            </button>
          </div>

          <div className={styles.toolRow}>
            <div className={styles.segmented} role="radiogroup" aria-label="Пропорции">
              {ASPECTS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={aspectId === a.id}
                  className={`${styles.segment} ${aspectId === a.id ? styles.segmentActive : ""}`}
                  onClick={() => {
                    setAspectId(a.id);
                    setZoom(1);
                    setOffset({ x: 0, y: 0 });
                  }}
                >
                  {a.label}
                </button>
              ))}
            </div>

            <div className={styles.tools}>
              <button type="button" className={styles.tool} onClick={() => rotate(-1)} title="Повернуть влево">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
              </button>
              <button type="button" className={styles.tool} onClick={() => rotate(1)} title="Повернуть вправо">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></svg>
              </button>
              <button type="button" className={styles.tool} onClick={fitWhole} title="Показать фото целиком">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" /></svg>
              </button>
              <button type="button" className={styles.tool} onClick={reset} title="Сбросить">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5" /></svg>
              </button>
              <label className={styles.colorTool} title="Цвет полей, если фото меньше кадра">
                <span className={styles.colorSwatch} style={{ background }} />
                <input type="color" value={background} onChange={(e) => setBackground(e.target.value)} />
              </label>
            </div>
          </div>
        </div>

        <footer className={styles.footer}>
          <button type="button" className={styles.secondary} onClick={onCancel}>
            Отмена
          </button>
          <button type="button" className={styles.primary} onClick={handleSave} disabled={!natural || saving}>
            {saving ? "Сохраняем…" : "Готово"}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
}

export default ImageEditor;
