// 400 ₽, 1 250 ₽, 99,50 ₽ — копейки показываем только если они есть
export const formatPrice = (price) => {
  const value = Number(price) || 0;
  const hasKopecks = Math.round(value * 100) % 100 !== 0;
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: hasKopecks ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);
};

export const formatDate = (dateString) => {
  return new Date(dateString).toLocaleDateString("ru-RU", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
};

export const formatTime = (dateString) => {
  return new Date(dateString).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const getStatusText = (status, type) => {
  const statusMap = {
    order: {
      pending: "Новый",
      preparing: "Готовится",
      ready: "Готов",
      completed: "Выполнен",
      cancelled: "Отменён",
    },
    reservation: {
      pending: "Ожидает",
      confirmed: "Подтверждено",
      cancelled: "Отменено",
    },
    table: {
      available: "Свободен",
      occupied: "Занят",
      reserved: "Забронирован",
    },
  };

  return statusMap[type]?.[status] || status;
};

export const getStatusColor = (status, type) => {
  const colorMap = {
    order: {
      pending: "#ffa500",
      preparing: "#1e90ff",
      ready: "#32cd32",
      completed: "#808080",
      cancelled: "#dc143c",
    },
    reservation: {
      pending: "#ffa500",
      confirmed: "#32cd32",
      cancelled: "#dc143c",
    },
    table: {
      available: "#32cd32",
      occupied: "#dc143c",
      reserved: "#ffa500",
    },
  };

  return colorMap[type]?.[status] || "#808080";
};