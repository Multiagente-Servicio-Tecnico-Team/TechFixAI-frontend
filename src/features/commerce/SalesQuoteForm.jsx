import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field } from "../../shared/ui/ui.jsx";
import { inventoryApi } from "../workshop/inventoryApi.js";
import { formatPEN } from "../../domain/money.js";
import CustomerPicker from "../customers/CustomerPicker.jsx";
import { commerceApi as defaultApi } from "./commerceApi.js";

const expiryDefault = () => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);
const catalogLine = () => ({ kind: "catalog", spare_part_id: "", quantity: "1" });
const customLine = () => ({ kind: "custom", description: "", unit_price: "", quantity: "1" });

export default function SalesQuoteForm({ api = defaultApi, onCreated, onCancel }) {
  const [customer, setCustomer] = useState(null);
  const [parts, setParts] = useState([]);
  const [lines, setLines] = useState([]);
  const [expiresAt, setExpiresAt] = useState(expiryDefault);
  const [observations, setObservations] = useState("");
  const [loadingParts, setLoadingParts] = useState(inventoryApi.mode === "api");
  const [inventoryAvailable, setInventoryAvailable] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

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

  const updateLine = (index, field, value) => setLines((current) => current.map((line, i) => i === index ? { ...line, [field]: value } : line));
  const submit = async (event) => {
    event.preventDefault();
    setError("");
    if (!customer?.id) { setError("Selecciona un cliente comercial."); return; }
    if (!lines.length) { setError("Agrega al menos un repuesto o concepto libre."); return; }
    const mapped = [];
    for (const line of lines) {
      const quantity = Number(line.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) { setError("Ingresa una cantidad valida para cada linea."); return; }
      if (line.kind === "custom") {
        const description = line.description.trim();
        const unitPrice = Number(line.unit_price);
        if (!description || description.length > 150 || !Number.isFinite(unitPrice) || unitPrice <= 0) {
          setError("Completa la descripcion y un precio positivo para cada concepto libre."); return;
        }
        mapped.push({ spare_part_id: null, description, unit_price: unitPrice.toFixed(2), quantity });
      } else {
        const spare_part_id = Number(line.spare_part_id);
        if (!inventoryAvailable || !Number.isInteger(spare_part_id) || spare_part_id < 1) {
          setError("Selecciona un repuesto valido del inventario o elimina la linea incompleta."); return;
        }
        mapped.push({ spare_part_id, quantity });
      }
    }
    const expiry = new Date(expiresAt);
    if (Number.isNaN(expiry.getTime()) || expiry <= new Date()) { setError("La fecha de vencimiento debe ser futura."); return; }
    setSaving(true);
    try {
      const quote = await api.createAdminSalesQuote({
        customer_id: customer.id,
        lines: mapped,
        expires_at: expiry.toISOString(),
        observations: observations.trim() || null,
      });
      onCreated?.(quote);
    } catch (apiError) {
      setError(apiError.message || "No se pudo registrar la cotizacion.");
    } finally {
      setSaving(false);
    }
  };

  return <form className="jobtag commerce-card commerce-form" onSubmit={submit}>
    <div className="commerce-card__head"><h2 className="subtitle">Datos de la cotizacion</h2></div>
    <CustomerPicker value={customer} onChange={setCustomer} label="Cliente de la venta" />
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
      {!lines.length && <p className="empty">Agrega repuestos o conceptos libres para iniciar la cotizacion.</p>}
      {lines.map((line, index) => <div className="grid-2 commerce-line-form" key={index}>
        {line.kind === "custom" ? <>
          <Field label={`Concepto ${index + 1}`} htmlFor={`sale-concept-${index}`} required><input id={`sale-concept-${index}`} className="input" maxLength={150} value={line.description} onChange={(event) => updateLine(index, "description", event.target.value)} /></Field>
          <Field label="Precio unitario (S/)" htmlFor={`sale-concept-price-${index}`} required><input id={`sale-concept-price-${index}`} className="input" type="number" min="0.01" step="0.01" value={line.unit_price} onChange={(event) => updateLine(index, "unit_price", event.target.value)} /></Field>
        </> : <Field label={`Repuesto ${index + 1}`} htmlFor={`sale-part-${index}`} required><select id={`sale-part-${index}`} className="input" value={line.spare_part_id} onChange={(event) => updateLine(index, "spare_part_id", event.target.value)} disabled={loadingParts || !inventoryAvailable}><option value="">Selecciona un repuesto</option>{parts.map((part) => <option key={part.id} value={part.id}>{part.name} - {part.stock} disponibles - {formatPEN(part.price)}</option>)}</select></Field>}
        <div className="commerce-line-form__quantity">
          <Field label="Cantidad" htmlFor={`sale-quantity-${index}`} required><input id={`sale-quantity-${index}`} className="input" type="number" min="1" max="1000" value={line.quantity} onChange={(event) => updateLine(index, "quantity", event.target.value)} /></Field>
          <button type="button" className="btn btn--sm" aria-label={`Quitar linea ${index + 1}`} onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}><Trash2 size={15} aria-hidden="true" /> Quitar</button>
        </div>
      </div>)}
    </section>
    <Field label="Vencimiento de la oferta" htmlFor="sale-expires" required><input id="sale-expires" className="input" type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} /></Field>
    <Field label="Observaciones" htmlFor="sale-observations"><textarea id="sale-observations" className="input textarea" maxLength={2000} value={observations} onChange={(event) => setObservations(event.target.value)} /></Field>
    {error && <p className="form-alert" role="alert">{error}</p>}
    <p className="small muted">El backend calcula el total y valida el stock al registrar el pago. La cotizacion no descuenta inventario por si sola.</p>
    <div className="btn-row">{onCancel && <button className="btn" type="button" onClick={onCancel} disabled={saving}>Cancelar</button>}<button className="btn btn--primary" type="submit" disabled={saving || loadingParts}>{saving ? "Guardando..." : "Crear cotizacion"}</button></div>
  </form>;
}
