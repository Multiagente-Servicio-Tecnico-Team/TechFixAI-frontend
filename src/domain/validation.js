// Reglas de validación de formularios; las mismas que aplica el backend.

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_DIGIT_LIMITS = Object.freeze({ "+51": 9, "+56": 9, "+57": 10, "+52": 10 });
export const MAX_FILTER_DATE = "2010-01-01";

export function localDateInputValue(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function localDateTimeInputValue(date = new Date()) {
  return `${localDateInputValue(date)}T${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** Móvil peruano: 9 dígitos (se ignoran espacios y guiones). */
export const isMobilePhone = (phone, prefix = "+51") => {
  const input = String(phone);
  const digits = input.replace(/[\s-]/g, "");
  const length = PHONE_DIGIT_LIMITS[prefix] ?? 9;
  return /^[\d\s-]+$/.test(input) && new RegExp(`^\\d{${length}}$`).test(digits) && !new RegExp(`^([0-9])\\1{${length - 1}}$`).test(digits);
};

export function phoneDigitsLimit(prefix = "+51") {
  return PHONE_DIGIT_LIMITS[prefix] ?? 9;
}

export const PASSWORD_RULES = [
  { id: "len", label: "Mínimo 8 caracteres", test: (p) => p.length >= 8 },
  { id: "upper", label: "Una mayúscula (A-Z)", test: (p) => /[A-Z]/.test(p) },
  { id: "num", label: "Al menos un número (0-9)", test: (p) => /\d/.test(p) },
  { id: "sym", label: "Un símbolo especial (!@#$)", test: (p) => /[^A-Za-z0-9]/.test(p) },
];

export const isStrongPassword = (p) => new TextEncoder().encode(String(p)).length <= 72 && PASSWORD_RULES.every((r) => r.test(String(p)));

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
export function textFieldError(value, { min = 0, max, required = false } = {}) {
  const text = String(value ?? "").trim();
  if (required && !text) return `completa este campo.`;
  if (text && text.length < min) return `ingresa al menos ${min} caracteres.`;
  if (max != null && String(value ?? "").length > max) return `admite hasta ${max} caracteres.`;
  if (text && isNonsensicalText(text)) return `evita repetir caracteres o usar secuencias de prueba.`;
  return "";
}

/** Valida importes decimales sin separadores de miles ni más de dos decimales. */
export function decimalFieldError(value, { min = 0, max, required = true } = {}) {
  const text = String(value ?? "").trim();
  if (!text) return required ? `ingresa un importe.` : "";
  if (!/^\d+(?:\.\d{1,2})?$/.test(text)) return `usa números y hasta dos decimales (ej. 125.50).`;
  const amount = Number(text);
  if (!Number.isFinite(amount) || amount < min) return min === 0 ? "Ingresa un monto mayor o igual a cero." : `Ingresa un monto de al menos ${min}.`;
  if (max != null && amount > max) return `El máximo permitido es ${max}.`;
  return "";
}

export function integerFieldError(value, { min = 0, max, required = true } = {}) {
  const text = String(value ?? "").trim();
  if (!text) return required ? `ingresa un número entero.` : "";
  if (!/^\d+$/.test(text)) return `usa solo números enteros.`;
  const number = Number(text);
  if (number < min) return `el mínimo permitido es ${min}.`;
  if (max != null && number > max) return `el máximo permitido es ${max}.`;
  return "";
}

export const isValidRuc = (value) => /^\d{11}$/.test(String(value ?? "")) && !/^([0-9])\1{10}$/.test(String(value ?? ""));

/** Error legible al salir de un campo del formulario, usando sus límites HTML y su etiqueta. */
export function formFieldError(target, { label = "Este campo", required = false } = {}) {
  const value = String(target?.value ?? "");
  const text = value.trim();
  const name = String(label).replace(/\s*\*\s*$/, "").trim() || "Este campo";
  const type = String(target?.type ?? "text").toLowerCase();
  const inputMode = String(target?.inputMode ?? "").toLowerCase();
  const normalizedLabel = name.toLocaleLowerCase();
  const isRequired = required || target?.required || /contrase[nñ]a/.test(normalizedLabel);
  if (target?.autocomplete === "new-password" && /contrase[nñ]a/.test(normalizedLabel) && !/confirmar/.test(normalizedLabel)) {
    if (new TextEncoder().encode(value).length > 72) return "La contraseña no puede superar 72 bytes.";
    if (text.length < 8) return `debe tener al menos 8 caracteres.`;
    if (!/[A-Z]/.test(text)) return `agrega al menos una mayúscula.`;
    if (!/\d/.test(text)) return `agrega al menos un número.`;
    if (!/[^A-Za-z0-9]/.test(text)) return `agrega al menos un símbolo especial.`;
  }
  if (/confirmar.*contrase[nñ]a/.test(normalizedLabel)) {
    const passwordId = target.id?.replace(/confirm$/, "pass");
    const original = passwordId && target.form?.elements.namedItem(passwordId);
    if (!text) return `confirma la contraseña.`;
    if (original && value !== original.value) return `las contraseñas no coinciden.`;
  }
  const minLength = Number(target?.minLength) > 0 ? Number(target.minLength) : 0;
  const maxLength = Number(target?.maxLength) > 0 ? Number(target.maxLength) : undefined;
  const min = target?.getAttribute?.("min");
  const max = target?.getAttribute?.("max");

  if (!text) return isRequired ? `completa este campo.` : "";
  if (maxLength != null && value.length > maxLength) return `admite hasta ${maxLength} caracteres.`;
  if (minLength && text.length < minLength) return `ingresa al menos ${minLength} caracteres.`;

  if (type === "email") {
    if (maxLength && text.length > maxLength) return `admite hasta ${maxLength} caracteres.`;
    if (!EMAIL_RE.test(text)) return `ingresa un correo válido, por ejemplo nombre@dominio.com.`;
    return "";
  }
  if (type === "url" && !target.checkValidity()) return `ingresa una dirección web válida.`;
  if (["date", "datetime-local", "month", "time"].includes(type)) {
    if (min && value < min) return min.startsWith("2010-01") ? "Selecciona una fecha desde el año 2010." : "La fecha final no puede ser anterior a la inicial.";
    if (max && value > max) {
      const today = type === "month" ? localDateInputValue().slice(0, 7) : type === "datetime-local" ? localDateTimeInputValue() : localDateInputValue();
      if (max === today) return "No se permiten fechas futuras.";
      return /desde/i.test(normalizedLabel) ? "La fecha inicial no puede ser posterior a la fecha final." : "La fecha debe ser anterior o igual a la fecha final.";
    }
    if (!target.checkValidity()) return `Selecciona una fecha u hora válida.`;
    if (/vencimiento/.test(normalizedLabel) && new Date(value).getTime() <= Date.now()) return `debe ser una fecha y hora futuras.`;
  }
  if (/\b(ruc|n[uú]mero de ruc)\b/.test(normalizedLabel)) {
    if (!isValidRuc(text)) return `ingresa un RUC válido de 11 dígitos.`;
    return "";
  }
  if (/\bdni\b|documento de identidad/.test(normalizedLabel)) {
    if (!/^\d{8}$/.test(text)) return `ingresa un DNI de 8 dígitos.`;
    if (/^([0-9])\1{7}$/.test(text)) return `el DNI no puede repetir el mismo dígito.`;
    return "";
  }
  if (/equipo|marca y modelo/.test(normalizedLabel) && text.includes(".")) return "No uses puntos; puedes usar guiones.";
  if (/m[oó]vil|celular|whatsapp/.test(normalizedLabel)) {
    const phoneDigits = text.replace(/\D/g, "");
    if (/^([0-9])\1+$/.test(phoneDigits)) return `no uses el mismo dígito repetido.`;
    if (!isMobilePhone(text, target.dataset?.phonePrefix || "+51")) return `Ingresa un número de teléfono válido para el prefijo seleccionado.`;
    return "";
  }
  if (type === "number" || inputMode === "decimal" || inputMode === "numeric") {
    const integer = type === "number" ? (target.step === "1" || !target.step) : inputMode === "numeric";
    const pattern = integer ? /^\d+$/ : /^\d+(?:\.\d+)?$/;
    if (!pattern.test(text)) return integer ? `usa solo números enteros.` : `usa números y un punto para los decimales.`;
    const number = Number(text);
    if (min != null && number < Number(min)) return `el mínimo permitido es ${min}.`;
    if (max != null && number > Number(max)) return `el máximo permitido es ${max}.`;
    if (inputMode === "decimal" && max == null && number > 999999999999.99) return `no puede superar 999999999999.99.`;
    const decimals = text.split(".")[1]?.length ?? 0;
    const step = target.getAttribute?.("step") || target.step;
    const allowedDecimals = step && step !== "any" && step.includes(".") ? step.split(".")[1].length : 2;
    if (!integer && decimals > allowedDecimals) return `admite hasta ${allowedDecimals} decimales.`;
    return "";
  }
  if (type === "tel") {
    const digits = text.replace(/\D/g, "");
    if (!/^\+?[\d\s().-]+$/.test(text) || digits.length < 7 || digits.length > 15) return `ingresa un teléfono válido de 7 a 15 dígitos.`;
    if (/^([0-9])\1+$/.test(digits)) return `no uses el mismo dígito repetido.`;
    return "";
  }

  if (target.pattern && !target.checkValidity()) return `revisa el formato permitido.`;

  const narrative = /nombre|raz[oó]n social|contacto|descrip|detalle|concepto|motivo|observaci|direcci[oó]n|marca|modelo|equipo|falla|solicitud|compatib|notas|comentario/.test(normalizedLabel);
  if (isRequired) {
    const minimum = /concepto/.test(normalizedLabel) ? 1
      : /nombre/.test(normalizedLabel) && !/raz[oó]n social/.test(normalizedLabel) ? 3
        : /detalle|descrip|motivo|observaci|falla|solicitud/.test(normalizedLabel) ? 5
          : /raz[oó]n social/.test(normalizedLabel) ? 2 : 2;
    if (text.length < minimum) return `ingresa al menos ${minimum} ${minimum === 1 ? "carácter" : "caracteres"}.`;
  }
  if (narrative && isNonsensicalText(text)) return `evita caracteres repetidos, secuencias o texto de prueba.`;
  return "";
}
