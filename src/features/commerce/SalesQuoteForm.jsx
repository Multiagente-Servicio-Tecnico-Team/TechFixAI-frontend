import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field } from "../../shared/ui/ui.jsx";
import { inventoryApi } from "../workshop/inventoryApi.js";
import { formatPEN } from "../../domain/money.js";
import CustomerPicker, { emptyCustomerDraft } from "../customers/CustomerPicker.jsx";
import { customersApi as defaultCustomersApi } from "../customers/customersApi.js";
import { resolveCustomerForOperation } from "../customers/customerResolution.js";
import { commerceApi as defaultApi } from "./commerceApi.js";
import { decimalFieldError, decimalInput, digitsInput, integerFieldError, textFieldError } from "../../domain/validation.js";

const expiryDefault = () => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
const catalogLine = () => ({ kind: "catalog", spare_part_id: "", quantity: "1" });
const customLine = () => ({ kind: "custom", description: "", unit_price: "", quantity: "1" });

export default function SalesQuoteForm({ api = defaultApi, customersApi = defaultCustomersApi, onCreated, onCancel }) {
  const [customerDraft, setCustomerDraft] = useState({ ...emptyCustomerDraft });
  const [customerError, setCustomerError] = useState(null);
  const [parts, setParts] = useState([]);
  const [lines, setLines] = useState([]);
  const [expiresAt, setExpiresAt] = useState(expiryDefault);
  const [observations, setObservations] = useState("");
  const [loadingParts, setLoadingParts] = useState(inventoryApi.mode === "api");
  const [inventoryAvailable, setInventoryAvailable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    let active = true;
    if (inventoryApi.mode !== "api") {
      setLoadingParts(false);
      setInventoryAvailable(false);
      return undefined;
    }
    inventoryApi.list().then((items) => {
      if (!active) return;
      setParts(items);
      setInventoryAvailable(true);
    }).catch((apiError) => {
      if (active) setInventoryAvailable(false);
    }).finally(() => { if (active) setLoadingParts(false); });
    return () => { active = false; };
  }, []);

  const updateLine = (index, field, rawValue) => {
    const value = field === "unit_price" ? decimalInput(rawValue, { maxFractionDigits: 2 })
      : field === "quantity" ? digitsInput(rawValue, 4) : rawValue;
    setLines((current) => current.map((line, i) => i === index ? { ...line, [field]: value } : line));
    setFieldErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith(`lines.${index}.`))));
  };
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    const next = {};
    if (!lines.length) next.lines = "Agrega al menos un repuesto o concepto libre.";
    const mapped = [];
    for (const [index, line] of lines.entries()) {
      const quantity = Number(line.quantity);
      const quantityError = integerFieldError(line.quantity, { label: "La cantidad", min: 1, max: 1000 });
      if (quantityError) next[`lines.${index}.quantity`] = quantityError;
      if (line.kind === "custom") {
        const description = line.description.trim();
        const unitPrice = Number(line.unit_price);
        const descriptionError = textFieldError(line.description, { label: "El concepto", min: 1, max: 150, required: true });
        if (descriptionError) next[`lines.${index}.description`] = descriptionError;
        const priceError = decimalFieldError(line.unit_price, { label: "El precio unitario", min: 0.01, max: 9999.99 });
        if (priceError) next[`lines.${index}.unit_price`] = priceError;
        if (quantityError || descriptionError || priceError) continue;
        mapped.push({ spare_part_id: null, description, unit_price: unitPrice.toFixed(2), quantity });
      } else {
        const spare_part_id = Number(line.spare_part_id);
        if (!inventoryAvailable || !Number.isInteger(spare_part_id) || spare_part_id < 1) {
          next[`lines.${index}.spare_part_id`] = "Selecciona un repuesto válido del inventario.";
          continue;
        }
        mapped.push({ spare_part_id, quantity });
      }
    }
    const expiry = new Date(expiresAt);
    if (Number.isNaN(expiry.getTime()) || expiry <= new Date()) next.expires_at = "La fecha y hora de vencimiento deben ser futuras.";
    const observationsError = textFieldError(observations, { label: "Las observaciones", max: 2000 });
    if (observationsError) next.observations = observationsError;
    setFieldErrors(next);
    if (Object.keys(next).length) return;
    setSaving(true);
    setCustomerError(null);
    try {
      const customer = await resolveCustomerForOperation(customersApi, customerDraft);
      const quote = await api.createAdminSalesQuote({
        customer_id: customer.id,
        lines: mapped,
        expires_at: expiry.toISOString(),
        observations: observations.trim() || null,
      });
      onCreated?.(quote);
    } catch (apiError) {
      if (apiError.field) setCustomerError({ field: apiError.field, message: apiError.message });
      else setError(apiError.message || "No se pudo registrar la cotización.");
    } finally {
      setSaving(false);
    }
  };

  return <form className="jobtag commerce-card commerce-form" onSubmit={submit}>
    <div className="commerce-card__head"><h2 className="subtitle">Datos de la cotizacion</h2></div>
    <CustomerPicker draft={customerDraft} onDraftChange={(draft) => { setCustomerDraft(draft); setCustomerError(null); }} error={customerError} label="Cliente de la venta" />
    <section className="commerce-form__lines" aria-label="Articulos de la cotizacion">
      <div className="commerce-card__head">
        <h3 className="subtitle">Articulos y conceptos</h3>
        <div className="btn-row">
          <button type="button" className="btn btn--sm" disabled={!inventoryAvailable || loadingParts} onClick={() => setLines((current) => [...current, catalogLine()])}><Plus size={14} aria-hidden="true" /> Agregar repuesto</button>
          <button type="button" className="btn btn--sm" onClick={() => setLines((current) => [...current, customLine()])}><Plus size={14} aria-hidden="true" /> Agregar concepto libre</button>
        </div>
      </div>
      {loadingParts && <p className="small muted" role="status">Cargando inventario...</p>}
      {!loadingParts && !inventoryAvailable && <p className="small muted">Inventario no disponible. Puedes cotizar conceptos libres.</p>}
      {fieldErrors.lines && <p className="field__error" role="alert">{fieldErrors.lines}</p>}
      {!lines.length && <p className="empty">Agrega repuestos o conceptos libres para iniciar la cotizacion.</p>}
      {lines.map((line, index) => <div className="grid-2 commerce-line-form" key={index}>
        {line.kind === "custom" ? <>
          <Field label={`Concepto ${index + 1}`} htmlFor={`sale-concept-${index}`} required error={fieldErrors[`lines.${index}.description`]}><input id={`sale-concept-${index}`} className="input" maxLength={150} value={line.description} aria-invalid={Boolean(fieldErrors[`lines.${index}.description`])} onChange={(event) => updateLine(index, "description", event.target.value)} /></Field>
          <Field label="Precio unitario (S/)" htmlFor={`sale-concept-price-${index}`} required error={fieldErrors[`lines.${index}.unit_price`]}><input id={`sale-concept-price-${index}`} className="input" inputMode="decimal" min="0.01" max="9999.99" step="0.01" value={line.unit_price} aria-invalid={Boolean(fieldErrors[`lines.${index}.unit_price`])} onChange={(event) => updateLine(index, "unit_price", event.target.value)} /></Field>
        </> : <Field label={`Repuesto ${index + 1}`} htmlFor={`sale-part-${index}`} required error={fieldErrors[`lines.${index}.spare_part_id`]}><select id={`sale-part-${index}`} className="input" value={line.spare_part_id} onChange={(event) => updateLine(index, "spare_part_id", event.target.value)} disabled={loadingParts || !inventoryAvailable}><option value="">Selecciona un repuesto</option>{parts.map((part) => <option key={part.id} value={part.id}>{part.name} - {part.stock} disponibles - {formatPEN(part.price)}</option>)}</select></Field>}
        <div className="commerce-line-form__quantity">
          <Field label="Cantidad" htmlFor={`sale-quantity-${index}`} required error={fieldErrors[`lines.${index}.quantity`]}><input id={`sale-quantity-${index}`} className="input" type="number" min="1" max="1000" step="1" value={line.quantity} aria-invalid={Boolean(fieldErrors[`lines.${index}.quantity`])} onChange={(event) => updateLine(index, "quantity", event.target.value)} /></Field>
          <button type="button" className="btn btn--sm" aria-label={`Quitar linea ${index + 1}`} onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}><Trash2 size={15} aria-hidden="true" /> Quitar</button>
        </div>
      </div>)}
    </section>
    <Field label="Vencimiento de la oferta" htmlFor="sale-expires" required error={fieldErrors.expires_at}><input id="sale-expires" className="input" type="datetime-local" value={expiresAt} aria-invalid={Boolean(fieldErrors.expires_at)} onChange={(event) => setExpiresAt(event.target.value)} /></Field>
    <Field label="Observaciones" htmlFor="sale-observations" error={fieldErrors.observations}><textarea id="sale-observations" className="input textarea" maxLength={2000} value={observations} aria-invalid={Boolean(fieldErrors.observations)} onChange={(event) => setObservations(event.target.value)} /></Field>
    {error && <p className="form-alert" role="alert">{error}</p>}
    <p className="small muted">El backend calcula el total y valida el stock al registrar el pago. La cotizacion no descuenta inventario por si sola.</p>
    <div className="btn-row">{onCancel && <button className="btn" type="button" onClick={onCancel} disabled={saving}>Cancelar</button>}<button className="btn btn--primary" type="submit" disabled={saving || loadingParts}>{saving ? "Guardando..." : "Crear cotizacion"}</button></div>
  </form>;
}
