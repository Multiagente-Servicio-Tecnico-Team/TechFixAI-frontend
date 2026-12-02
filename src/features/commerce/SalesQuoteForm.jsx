import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field } from "../../shared/ui/ui.jsx";
import { inventoryApi } from "../workshop/inventoryApi.js";
import { formatPEN } from "../../domain/money.js";
import CustomerPicker from "../customers/CustomerPicker.jsx";
import { commerceApi as defaultApi } from "./commerceApi.js";

const expiryDefault = () => new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16);

export default function SalesQuoteForm({ api = defaultApi, onCreated, onCancel }) {
  const [customer, setCustomer] = useState(null);
  const [parts, setParts] = useState([]);
  const [lines, setLines] = useState([{ kind: "catalog", spare_part_id: "", description: "", unit_price: "", quantity: "1" }]);
  const [expiresAt, setExpiresAt] = useState(expiryDefault);
  const [observations, setObservations] = useState("");
  const [loadingParts, setLoadingParts] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (inventoryApi.mode !== "api") { setError("La cotización requiere el inventario real del backend; no se usarán artículos de demostración."); setLoadingParts(false); return undefined; }
    inventoryApi.list().then((items) => { if (active) setParts(items); }).catch((e) => { if (active) setError(e.message || "No se pudo cargar el inventario."); }).finally(() => { if (active) setLoadingParts(false); });
    return () => { active = false; };
  }, []);

  const updateLine = (index, field, value) => setLines((current) => current.map((line, i) => i === index ? { ...line, [field]: value } : line));
  const submit = async (event) => {
    event.preventDefault(); setError("");
    if (!customer?.id) { setError("Selecciona un cliente comercial."); return; }
    const mapped = [];
    for (const line of lines) {
      const quantity = Number(line.quantity);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) { setError("Ingresa una cantidad válida para cada línea."); return; }
      if (line.kind === "custom") {
        const description = line.description.trim(); const unit_price = Number(line.unit_price);
        if (!description || description.length > 150 || !Number.isFinite(unit_price) || unit_price <= 0) { setError("Completa la descripción y un precio positivo para cada concepto libre."); return; }
        mapped.push({ spare_part_id: null, description, unit_price: unit_price.toFixed(2), quantity });
      } else {
        const spare_part_id = Number(line.spare_part_id);
        if (!Number.isInteger(spare_part_id) || spare_part_id < 1) { setError("Selecciona un repuesto o elimina la línea incompleta."); return; }
        mapped.push({ spare_part_id, quantity });
      }
    }
    const expiry = new Date(expiresAt);
    if (Number.isNaN(expiry.getTime()) || expiry <= new Date()) { setError("La fecha de vencimiento debe ser futura."); return; }
    setSaving(true);
    try {
      const quote = await api.createAdminSalesQuote({ customer_id: customer.id, lines: mapped, expires_at: expiry.toISOString(), observations: observations.trim() || null });
      onCreated?.(quote);
    } catch (e) { setError(e.message || "No se pudo registrar la cotización."); }
    finally { setSaving(false); }
  };

  return <form className="jobtag commerce-card commerce-form" onSubmit={submit}>
    <div className="commerce-card__head"><h2 className="subtitle">Nueva cotización de venta</h2>{onCancel && <button type="button" className="btn btn--sm" onClick={onCancel}>Cerrar</button>}</div>
    <CustomerPicker value={customer} onChange={setCustomer} label="Cliente de la venta" />
    <section className="commerce-form__lines" aria-label="Artículos de la cotización">
      <div className="commerce-card__head"><h3 className="subtitle">Artículos y conceptos</h3><div className="btn-row"><button type="button" className="btn btn--sm" onClick={() => setLines((current) => [...current, { kind: "catalog", spare_part_id: "", quantity: "1" }])}><Plus size={14} aria-hidden="true" /> Añadir repuesto</button><button type="button" className="btn btn--sm" onClick={() => setLines((current) => [...current, { kind: "custom", description: "", unit_price: "", quantity: "1" }])}><Plus size={14} aria-hidden="true" /> Añadir concepto libre</button></div></div>
      {lines.map((line, index) => <div className="grid-2 commerce-line-form" key={index}>
        {line.kind === "custom" ? <><Field label={`Concepto ${index + 1}`} htmlFor={`sale-concept-${index}`} required><input id={`sale-concept-${index}`} className="input" maxLength={150} value={line.description} onChange={(e) => updateLine(index, "description", e.target.value)} /></Field><Field label="Precio unitario (S/)" htmlFor={`sale-concept-price-${index}`} required><input id={`sale-concept-price-${index}`} className="input" type="number" min="0.01" step="0.01" value={line.unit_price} onChange={(e) => updateLine(index, "unit_price", e.target.value)} /></Field></> : <Field label={`Repuesto ${index + 1}`} htmlFor={`sale-part-${index}`} required><select id={`sale-part-${index}`} className="input" value={line.spare_part_id} onChange={(e) => updateLine(index, "spare_part_id", e.target.value)} disabled={loadingParts}><option value="">{loadingParts ? "Cargando inventario…" : "Selecciona un repuesto"}</option>{parts.map((part) => <option key={part.id} value={part.id}>{part.name} · {part.stock} disponibles · {formatPEN(part.price)}</option>)}</select></Field>}
        <div className="commerce-line-form__quantity"><Field label="Cantidad" htmlFor={`sale-quantity-${index}`} required><input id={`sale-quantity-${index}`} className="input" type="number" min="1" max="1000" value={line.quantity} onChange={(e) => updateLine(index, "quantity", e.target.value)} /></Field>{lines.length > 1 && <button type="button" className="btn btn--sm" aria-label={`Quitar línea ${index + 1}`} onClick={() => setLines((current) => current.filter((_, i) => i !== index))}><Trash2 size={15} aria-hidden="true" /></button>}</div>
      </div>)}
    </section>
    <Field label="Vencimiento de la oferta" htmlFor="sale-expires" required><input id="sale-expires" className="input" type="datetime-local" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} /></Field>
    <Field label="Observaciones" htmlFor="sale-observations"><textarea id="sale-observations" className="input textarea" maxLength={2000} value={observations} onChange={(e) => setObservations(e.target.value)} /></Field>
    {error && <p className="form-alert" role="alert">{error}</p>}
    <p className="small muted">El backend calcula el total y reserva inventario al aceptar la oferta. El navegador no modifica stock ni confirma pagos.</p>
    <button className="btn btn--primary" type="submit" disabled={saving || loadingParts}>{saving ? "Guardando…" : "Crear cotización"}</button>
  </form>;
}
