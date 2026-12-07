// Reglas de validación de formularios; las mismas que aplica el backend.

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Móvil peruano: 9 dígitos (se ignoran espacios y guiones). */
export const isMobilePhone = (phone) => {
  const input = String(phone);
  const digits = input.replace(/[\s-]/g, "");
  return /^[\d\s-]+$/.test(input) && /^\d{9}$/.test(digits) && !/^([0-9])\1{8}$/.test(digits);
};

export const PASSWORD_RULES = [
  { id: "len", label: "Mínimo 8 caracteres", test: (p) => p.length >= 8 },
  { id: "upper", label: "Una mayúscula (A-Z)", test: (p) => /[A-Z]/.test(p) },
  { id: "num", label: "Al menos un número (0-9)", test: (p) => /\d/.test(p) },
  { id: "sym", label: "Un símbolo especial (!@#$)", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export const isStrongPassword = (p) => PASSWORD_RULES.every((r) => r.test(p));

/** Elimina letras, signos y decimales extra de campos que aceptan solo enteros. */
export function digitsInput(value, maxDigits = 12) {
  return String(value ?? "").replace(/\D/g, "").slice(0, maxDigits);
}

/** Permite dígitos y un punto decimal, con máximo configurable de posiciones. */
export function decimalInput(value, { maxWholeDigits = 12, maxFractionDigits = 2 } = {}) {
  let source = String(value ?? "").replace(/[^\d.,]/g, "");
  if (source.includes(",")) {
    if (source.includes(".")) source = source.replace(/,/g, "");
    else if (/^\d{1,3}(?:,\d{3})+$/.test(source)) source = source.replace(/,/g, "");
    else if (/^\d+,\d{1,2}$/.test(source)) source = source.replace(",", ".");
    else return "";
  }
  const normalized = source.replace(/[^\d.]/g, "");
  const separator = normalized.indexOf(".");
  const wholeSource = (separator < 0 ? normalized : normalized.slice(0, separator)).replace(/^0+(?=\d)/, "");
  const whole = (wholeSource || (separator >= 0 ? "0" : "")).slice(0, maxWholeDigits);
  if (separator < 0) return whole;
  const fraction = normalized.slice(separator + 1).replace(/\./g, "").slice(0, maxFractionDigits);
  return `${whole}.${fraction}`;
}

/** Detecta campos narrativos compuestos por un carácter o bloque repetido o una secuencia de prueba. */
export function isNonsensicalText(value) {
  const normalized = String(value ?? "").toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
  if (!normalized) return String(value ?? "").trim().length > 0;
  if (!/[a-z]/.test(normalized)) return true;
  if (normalized.length < 3) return false;
  if (/^([a-z0-9])\1+$/.test(normalized)) return true;
  if (/^(.{1,16})\1{2,}$/.test(normalized)) return true;
  return /^(?:012345|123456|234567|345678|456789|987654|876543|765432|654321|abcdef|fedcba|qwerty|asdfgh|zxcvbn)+$/.test(normalized);
}

/** Valida texto de acuerdo con límites del contrato HTTP. */
export function textFieldError(value, { label = "Este campo", min = 0, max, required = false } = {}) {
  const text = String(value ?? "").trim();
  if (required && !text) return `${label}: este campo es obligatorio.`;
  if (text && text.length < min) return `${label}: ingresa al menos ${min} caracteres.`;
  if (max != null && String(value ?? "").length > max) return `${label}: admite hasta ${max} caracteres.`;
  if (text && isNonsensicalText(text)) return `${label}: evita repetir caracteres o usar secuencias de prueba.`;
  return "";
}

/** Valida importes decimales sin separadores de miles ni más de dos decimales. */
export function decimalFieldError(value, { label = "El importe", min = 0, max, required = true } = {}) {
  const text = String(value ?? "").trim();
  if (!text) return required ? `${label}: ingresa un importe.` : "";
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return `${label}: usa números y hasta dos decimales (ej. 125.50).`;
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount < min) return `${label}: debe ser ${min === 0 ? "mayor o igual a cero" : `al menos ${min}`}.`;
  if (max != null && amount > max) return `${label}: no puede superar ${max}.`;
  return "";
}

export function integerFieldError(value, { label = "La cantidad", min = 0, max, required = true } = {}) {
  const text = String(value ?? "").trim();
  if (!text) return required ? `${label}: ingresa un número entero.` : "";
  if (!/^\d+$/.test(text)) return `${label}: usa solo números enteros.`;
  const number = Number(text);
  if (number < min) return `${label}: el mínimo permitido es ${min}.`;
  if (max != null && number > max) return `${label}: el máximo permitido es ${max}.`;
  return "";
}

export const isValidRuc = (value) => /^\d{11}$/.test(String(value ?? "")) && !/^([0-9])\1{10}$/.test(String(value ?? ""));
