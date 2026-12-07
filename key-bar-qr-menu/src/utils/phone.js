// Маска и проверка российского номера: +7 (999) 123-45-67

const digitsOnly = (value) => (value || "").replace(/\D/g, "");

export const formatPhone = (value) => {
  let d = digitsOnly(value);
  if (!d) return "";
  if (d[0] === "8") d = "7" + d.slice(1);
  if (d[0] !== "7") d = "7" + d;
  d = d.slice(0, 11);
  const p = d.slice(1);
  let out = "+7";
  if (p.length) out += " (" + p.slice(0, 3);
  if (p.length >= 3) out += ")";
  if (p.length > 3) out += " " + p.slice(3, 6);
  if (p.length > 6) out += "-" + p.slice(6, 8);
  if (p.length > 8) out += "-" + p.slice(8, 10);
  return out;
};

export const isValidPhone = (value) => digitsOnly(value).length === 11;
