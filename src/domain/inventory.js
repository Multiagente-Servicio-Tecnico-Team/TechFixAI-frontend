// Reglas del inventario de repuestos. Sin React ni navegador.
import { parseMoney } from "./money.js";
import { isNonsensicalText } from "./validation.js";

export const PART_CATEGORIES = [
  "Memorias RAM",
  "Almacenamiento SSD / HDD",
  "Pantallas",
  "Baterías",
  "Cargadores",
];

/** Mayúsculas, números y guiones: SSD-NVME-2TB-KC. */
export const SKU_RE = /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/;

const WHOLE = /^\d{1,6}$/;

/** Stock crítico: quedan tantas unidades como el mínimo de alerta, o menos. */
export const isLowStock = (part) => part.stock <= part.min;

/**
 * Valida el formulario de un repuesto. Devuelve los errores por campo y, si no hay, el repuesto listo
 * para guardar con el precio en céntimos.
 * @param form valores de texto del formulario: sku, name, category, compat, stock, min, price
 * @param options.editing al editar no se valida el SKU (no se puede cambiar)
 * @param options.existingSkus SKU ya registrados, para evitar duplicados al crear
 */
export function validatePart(form, { editing = false, existingSkus = [] } = {}) {
  const errors = {};
  const sku = String(form.sku ?? "").trim().toUpperCase();
  if (!editing) {
    if (!SKU_RE.test(sku) || sku.length > 50) errors.sku = "Usa mayúsculas, números y guiones (ej. SSD-NVME-2TB-KC).";
    else if (existingSkus.includes(sku)) errors.sku = "Este SKU ya existe en el inventario.";
  }
  const name = String(form.name ?? "").trim();
  if (name.length < 3 || name.length > 150) errors.name = "Ingresa el nombre del componente (3 a 150 caracteres).";
  else if (isNonsensicalText(name)) errors.name = "Ingresa un nombre legible, no una repetición o secuencia de caracteres.";
  const category = String(form.category ?? "");
  if (!category.trim() || category.length > 50) errors.category = "Ingresa una categoría de hasta 50 caracteres.";
  else if (isNonsensicalText(category)) errors.category = "Ingresa una categoría legible.";
  const compat = String(form.compat ?? "").trim();
  if (compat && isNonsensicalText(compat)) errors.compat = "Ingresa modelos compatibles legibles.";
  const stockText = String(form.stock ?? "").trim();
  const minText = String(form.min ?? "").trim();
  if (!WHOLE.test(stockText) || Number(stockText) < 1) errors.stock = "Ingresa una cantidad entera entre 1 y 999999.";
  if (!WHOLE.test(minText) || Number(minText) < 1) errors.min = "Ingresa un mínimo entero entre 1 y 999999.";
  const price = parseMoney(form.price ?? "");
  if (price === null || price === 0 || price > 999999) errors.price = "Ingresa un precio entre 0.01 y 9999.99 (máximo 2 decimales).";

  if (Object.keys(errors).length) return { errors, part: null };
  return {
    errors,
    part: {
      sku,
      name,
      category,
      compat,
      stock: Number(stockText),
      min: Number(minText),
      price,
    },
  };
}
