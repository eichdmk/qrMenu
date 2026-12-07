import { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import QRCode from "qrcode";
import { tablesAPI } from "../../api/tables";
import styles from "./TableManager.module.css";

// QR всегда ведёт на боевой сайт — его печатают и ставят на столы
const PUBLIC_URL = "https://key-bar.ru";
const tableUrl = (token) => `${PUBLIC_URL}/table/${token}`;

const Icon = ({ d, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICON = {
  plus: "M12 5v14M5 12h14",
  edit: "M4 20h4L18.5 9.5a2.8 2.8 0 0 0-4-4L4 16v4z",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3",
  download: "M12 3v12M7 10l5 5 5-5M4 21h16",
  external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  check: "M20 6 9 17l-5-5",
  close: "M18 6 6 18M6 6l12 12",
  seats: "M16 20v-2a4 4 0 0 0-8 0v2M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
};

const seatsWord = (n) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "место";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "места";
  return "мест";
};

// Карточка для печати: QR + название столика + подпись
const downloadPrintableQr = async (table) => {
  const W = 1000;
  const H = 1300;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#f7f3ec";
  ctx.fillRect(0, 0, W, H);

  // Белая плашка под QR
  const qrSize = 680;
  const qrX = (W - qrSize) / 2;
  const qrY = 300;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.roundRect(qrX - 50, qrY - 50, qrSize + 100, qrSize + 100, 48);
  ctx.fill();

  const qrCanvas = document.createElement("canvas");
  await QRCode.toCanvas(qrCanvas, tableUrl(table.token), {
    width: qrSize,
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#1c1714", light: "#ffffff" },
  });
  ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

  ctx.textAlign = "center";
  ctx.fillStyle = "#b08d57";
  ctx.font = "600 34px Manrope, Arial, sans-serif";
  ctx.fillText("K E Y   B A R", W / 2, 120);

  ctx.fillStyle = "#1c1714";
  ctx.font = "700 92px 'Cormorant Garamond', Georgia, serif";
  ctx.fillText(`Столик ${table.name}`, W / 2, 210);

  ctx.fillStyle = "#7a6f66";
  ctx.font = "500 38px Manrope, Arial, sans-serif";
  ctx.fillText("Наведите камеру, чтобы открыть меню", W / 2, 1140);
  ctx.fillText("и сделать заказ", W / 2, 1190);

  const link = document.createElement("a");
  link.href = canvas.toDataURL("image/png");
  link.download = `qr-stolik-${String(table.name).replace(/[^\wа-яё-]/gi, "_")}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
};

function QrPreview({ token }) {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(tableUrl(token), { width: 240, margin: 0, color: { dark: "#1c1714", light: "#00000000" } })
      .then((url) => alive && setSrc(url))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [token]);
  return src ? <img src={src} alt="QR-код столика" className={styles.qrImage} /> : <span className={styles.qrImage} />;
}

function TableManager() {
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ name: "", seats: "4" });
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", seats: "" });
  const [busyId, setBusyId] = useState(null);

  const fetchTables = useCallback(async () => {
    try {
      const response = await tablesAPI.getAll();
      setTables(Array.isArray(response.data) ? response.data : []);
    } catch {
      toast.error("Не удалось загрузить столики");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTables();
  }, [fetchTables]);

  const errorText = (error, fallback) => error.response?.data?.message || fallback;

  const handleAdd = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    const seats = parseInt(form.seats, 10);
    if (!name || !seats) return;
    setAdding(true);
    try {
      await tablesAPI.create({ name, seats });
      setForm({ name: "", seats: form.seats });
      await fetchTables();
      toast.success(`Столик ${name} добавлен`);
    } catch (error) {
      toast.error(errorText(error, "Не удалось добавить столик"));
    } finally {
      setAdding(false);
    }
  };

  const startEdit = (table) => {
    setEditingId(table.id);
    setEditForm({ name: table.name, seats: String(table.seats) });
  };

  const saveEdit = async (table) => {
    const name = editForm.name.trim();
    const seats = parseInt(editForm.seats, 10);
    if (!name || !seats) return;
    setBusyId(table.id);
    try {
      // Сервер обновляет все поля сразу — передаём и текущий статус
      await tablesAPI.update(table.id, { name, seats, is_occupied: !!table.is_occupied });
      setTables((prev) => prev.map((t) => (t.id === table.id ? { ...t, name, seats } : t)));
      setEditingId(null);
    } catch (error) {
      toast.error(errorText(error, "Не удалось сохранить"));
    } finally {
      setBusyId(null);
    }
  };

  const toggleOccupied = async (table) => {
    const next = !table.is_occupied;
    setTables((prev) => prev.map((t) => (t.id === table.id ? { ...t, is_occupied: next } : t)));
    try {
      await tablesAPI.updateStatus(table.id, { is_occupied: next });
    } catch {
      setTables((prev) => prev.map((t) => (t.id === table.id ? { ...t, is_occupied: !next } : t)));
      toast.error("Не удалось изменить статус");
    }
  };

  const handleDelete = async (table) => {
    if (!confirm(`Удалить столик ${table.name}? Его QR-код перестанет работать.`)) return;
    setBusyId(table.id);
    try {
      await tablesAPI.delete(table.id);
      setTables((prev) => prev.filter((t) => t.id !== table.id));
    } catch (error) {
      toast.error(errorText(error, "Не удалось удалить столик"));
    } finally {
      setBusyId(null);
    }
  };

  const handleDownload = async (table) => {
    try {
      await downloadPrintableQr(table);
    } catch (err) {
      console.error(err);
      toast.error("Не удалось создать QR-код");
    }
  };

  const freeCount = tables.filter((t) => !t.is_occupied).length;

  return (
    <div className={styles.manager}>
      <form className={styles.addRow} onSubmit={handleAdd}>
        <input
          className={styles.nameInput}
          type="text"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          placeholder="Название, например «5» или «VIP 1»"
          maxLength={50}
          aria-label="Название столика"
        />
        <label className={styles.seatsInput}>
          <Icon d={ICON.seats} size={16} />
          <input
            type="number"
            min="1"
            max="30"
            value={form.seats}
            onChange={(e) => setForm({ ...form, seats: e.target.value })}
            aria-label="Количество мест"
          />
          <span>мест</span>
        </label>
        <button type="submit" className={styles.primary} disabled={adding || !form.name.trim() || !form.seats}>
          <Icon d={ICON.plus} />
          {adding ? "Добавляем…" : "Добавить"}
        </button>
      </form>

      {tables.length > 0 && (
        <p className={styles.summary}>
          Всего {tables.length} · свободно <strong>{freeCount}</strong> · занято <strong>{tables.length - freeCount}</strong>
        </p>
      )}

      {loading ? (
        <div className={styles.grid}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className={`${styles.card} ${styles.skeleton}`} />
          ))}
        </div>
      ) : tables.length === 0 ? (
        <p className={styles.empty}>Столиков пока нет — добавьте первый выше</p>
      ) : (
        <div className={styles.grid}>
          {tables.map((table) => {
            const isEditing = editingId === table.id;
            return (
              <article key={table.id} className={`${styles.card} ${table.is_occupied ? styles.occupied : ""}`}>
                <div className={styles.cardTop}>
                  {isEditing ? (
                    <form
                      className={styles.editForm}
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveEdit(table);
                      }}
                    >
                      <input
                        autoFocus
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                        onKeyDown={(e) => e.key === "Escape" && setEditingId(null)}
                        maxLength={50}
                        aria-label="Название"
                      />
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={editForm.seats}
                        onChange={(e) => setEditForm({ ...editForm, seats: e.target.value })}
                        aria-label="Мест"
                        className={styles.editSeats}
                      />
                      <button type="submit" className={styles.iconButton} disabled={busyId === table.id} title="Сохранить">
                        <Icon d={ICON.check} />
                      </button>
                      <button type="button" className={styles.iconButton} onClick={() => setEditingId(null)} title="Отмена">
                        <Icon d={ICON.close} />
                      </button>
                    </form>
                  ) : (
                    <>
                      <div>
                        <h3 className={styles.name}>Столик {table.name}</h3>
                        <span className={styles.seats}>
                          {table.seats} {seatsWord(Number(table.seats))}
                        </span>
                      </div>
                      <div className={styles.cardActions}>
                        <button type="button" className={styles.iconButton} onClick={() => startEdit(table)} title="Изменить">
                          <Icon d={ICON.edit} />
                        </button>
                        <button
                          type="button"
                          className={`${styles.iconButton} ${styles.danger}`}
                          onClick={() => handleDelete(table)}
                          disabled={busyId === table.id}
                          title="Удалить"
                        >
                          <Icon d={ICON.trash} />
                        </button>
                      </div>
                    </>
                  )}
                </div>

                <div className={styles.qrRow}>
                  <div className={styles.qrBox}>
                    <QrPreview token={table.token} />
                  </div>
                  <div className={styles.qrActions}>
                    <button type="button" className={styles.secondary} onClick={() => handleDownload(table)}>
                      <Icon d={ICON.download} size={16} />
                      Скачать QR
                    </button>
                    <a className={styles.link} href={`/table/${table.token}`} target="_blank" rel="noreferrer">
                      <Icon d={ICON.external} size={15} />
                      Открыть меню столика
                    </a>
                  </div>
                </div>

                <button
                  type="button"
                  className={styles.statusToggle}
                  onClick={() => toggleOccupied(table)}
                  aria-pressed={!!table.is_occupied}
                >
                  <span className={styles.statusDot} />
                  {table.is_occupied ? "Занят" : "Свободен"}
                  <span className={styles.statusHint}>{table.is_occupied ? "освободить" : "отметить занятым"}</span>
                </button>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default TableManager;
