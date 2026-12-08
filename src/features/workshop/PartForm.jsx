import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Barcode, ChevronDown, Laptop, Lock, Save, Trash2, X } from "lucide-react";
import { BackLink, Field, InputIcon } from "../../shared/ui/ui.jsx";
import { ConfirmDialog } from "../../shared/ui/ConfirmDialog.jsx";
import { FormAlert } from "../../shared/ui/FormAlert.jsx";
import { centsToInput } from "../../domain/money.js";
import { decimalInput, digitsInput, isNonsensicalText } from "../../domain/validation.js";
import { PART_CATEGORIES, validatePart } from "../../domain/inventory.js";
import { createIdempotencyKey } from "./inventoryApi.js";
import { useInventory } from "./useInventory.js";

const BACK = "/taller/inventario";

function CategorySelect({ id, value, options, disabled, invalid, onChange }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);

  useEffect(() => {
    if (!open) return undefined;
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", closeOutside);
    optionRefs.current[Math.max(0, options.indexOf(value))]?.focus();
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open, options, value]);

  const choose = (category) => {
    onChange(category);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const moveFocus = (event, index) => {
    let next = null;
    if (event.key === "ArrowDown") next = (index + 1) % options.length;
    if (event.key === "ArrowUp") next = (index - 1 + options.length) % options.length;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = options.length - 1;
    if (next !== null) {
      event.preventDefault();
      optionRefs.current[next]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
  };

  return (
    <div className="category-select" ref={rootRef} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        className="input category-select__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid || undefined}
        disabled={disabled || options.length === 0}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span>{value || "Selecciona una categoría"}</span><ChevronDown size={17} aria-hidden="true" />
      </button>
      {open && <div className="category-select__menu" role="listbox" aria-labelledby={id}>
        {options.map((category, index) => <button
          key={category}
          ref={(element) => { optionRefs.current[index] = element; }}
          type="button"
          role="option"
          aria-selected={value === category}
          className={`category-select__option${value === category ? " is-selected" : ""}`}
          onClick={() => choose(category)}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              choose(category);
            } else moveFocus(event, index);
          }}
        >{category}</button>)}
      </div>}
    </div>
  );
}

/** Alta/edición de catálogo. Las existencias se crean o ajustan con operaciones separadas. */
export default function PartForm({ api }) {
  const { sku } = useParams();
  const inventory = useInventory(api);
  const editing = Boolean(sku);
  const existing = editing ? inventory.parts.find((p) => p.sku === sku) : null;

  if (editing && inventory.status === "loading") {
    return <div className="page"><BackLink to={BACK}>Volver a Inventario de Repuestos</BackLink><p className="empty" role="status">Cargando repuesto…</p></div>;
  }
  if (editing && !existing) {
    return (
      <div className="page">
        <BackLink to={BACK}>Volver a Inventario de Repuestos</BackLink>
        <div className="jobtag jobtag--lg">
          <h1 className="title">Repuesto no encontrado</h1>
          <p>No existe el SKU <strong>{sku}</strong>.</p>
          {inventory.error && <FormAlert>{inventory.error}</FormAlert>}
          <Link to={BACK} className="btn btn--primary">Volver al inventario</Link>
        </div>
      </div>
    );
  }
  return <PartEditor key={existing?.sku ?? "nuevo"} existing={existing} inventory={inventory} />;
}

function PartEditor({ existing, inventory }) {
  const navigate = useNavigate();
  const editing = Boolean(existing);
  const [form, setForm] = useState(() => ({
    sku: existing?.sku ?? "",
    name: existing?.name ?? "",
    category: existing ? (existing.category ?? "") : (inventory.categories[0] ?? PART_CATEGORIES[0]),
    compat: existing?.compat ?? "",
    stock: existing ? String(existing.stock) : "",
    openingReason: "",
    min: existing ? String(existing.min) : "",
    price: existing ? centsToInput(existing.price) : "",
  }));
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState("");
  const [pendingOpening, setPendingOpening] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const categories = useMemo(() => [...new Set([
    ...(inventory.categories.length ? inventory.categories : PART_CATEGORIES),
    ...(form.category ? [form.category] : []),
  ])], [inventory.categories, form.category]);
  const set = (key) => (e) => {
    const raw = e.target.value;
    const value = key === "sku" ? raw.toUpperCase()
      : ["stock", "min"].includes(key) ? digitsInput(raw, 6)
        : key === "price" ? decimalInput(raw, { maxWholeDigits: 8, maxFractionDigits: 2 }) : raw;
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setServerError("");
    if (pendingOpening) {
      setSaving(true);
      try {
        await inventory.recordOpening(pendingOpening.part.id, pendingOpening.payload, pendingOpening.idempotencyKey);
        navigate(BACK);
      } catch (err) {
        setServerError(err.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    const { errors: next, part } = validatePart(editing ? { ...form, sku: existing.sku } : form, {
      editing,
      existingSkus: inventory.parts.map((p) => p.sku),
    });
    const openingReason = form.openingReason.trim();
    if (!editing && Number(part?.stock) > 0 && !openingReason) next.openingReason = "Indica el motivo del saldo inicial.";
    if (!editing && openingReason.length > 500) next.openingReason = "El motivo debe tener como máximo 500 caracteres.";
    if (!editing && openingReason && !next.openingReason && isNonsensicalText(openingReason)) next.openingReason = "Describe un motivo legible para el saldo inicial.";
    setErrors(next);
    if (!part || Object.values(next).some(Boolean)) return;

    setSaving(true);
    try {
      const saved = await inventory.save({ ...existing, ...part, stock: editing || !inventory.live ? part.stock : 0 }, { editing });
      if (!editing && inventory.live && part.stock > 0) {
        const draft = {
          part: saved,
          payload: { counted_stock: part.stock, reason: openingReason },
          idempotencyKey: createIdempotencyKey(),
        };
        setPendingOpening(draft);
        setForm((current) => ({ ...current, stock: "0" }));
        await inventory.recordOpening(saved.id, draft.payload, draft.idempotencyKey);
        setPendingOpening(null);
      }
      navigate(BACK);
    } catch (err) {
      setServerError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    setDeleteError("");
    try {
      await inventory.remove(existing.sku);
      navigate(BACK, { state: { retiredPart: { id: existing.id, sku: existing.sku, name: existing.name } } });
    } catch (err) {
      setDeleteError(err.message);
      setDeleting(false);
    }
  };

  return (
    <div className="page">
      <BackLink to={BACK}>Volver a Inventario de Repuestos</BackLink>
      <h1 className="title">{editing ? "Editar Repuesto" : "Registrar Nuevo Repuesto (SKU)"}</h1>
      {!inventory.live && <p className="inventory-demo-note" role="note">Modo demostración: estos cambios se conservan solo en memoria y no se guardan en el backend.</p>}
      {pendingOpening && <FormAlert role="status">El repuesto ya existe con saldo cero. La apertura inicial no se confirmó; reintenta con los mismos datos para evitar duplicarla.</FormAlert>}

      <form onSubmit={submit} noValidate className="intake">
        <div className="intake__main">
          <section className="intake__section">
            <div className="intake__head">
              <h2 className="subtitle">{editing ? "Datos del Repuesto" : "1. Identificación y Categoría"}</h2>
              <p>Especificaciones técnicas, catalogación y compatibilidad del componente</p>
            </div>
            <div className="grid-2">
              <Field label="Código SKU" htmlFor="pf-sku" required={!editing} error={errors.sku} aside={editing && <span className="muted small">Identificador único</span>}>
                <InputIcon icon={editing ? null : Barcode} suffix={editing ? <Lock size={16} aria-label="No editable" /> : null}>
                  <input id="pf-sku" className={`input mono${editing ? " input--locked" : " input--icon"}`} placeholder="SSD-NVME-2TB-KC" maxLength={50} value={form.sku} onChange={set("sku")} readOnly={editing} disabled={Boolean(pendingOpening)} />
                </InputIcon>
              </Field>
              <Field label="Categoría de Componente" htmlFor="pf-cat" required error={errors.category}>
                <CategorySelect id="pf-cat" value={form.category} options={categories} disabled={Boolean(pendingOpening)} invalid={Boolean(errors.category)} onChange={(category) => {
                  setForm((current) => ({ ...current, category }));
                  setErrors((current) => ({ ...current, category: undefined }));
                }} />
              </Field>
            </div>
            <Field label="Nombre del Componente" htmlFor="pf-name" required error={errors.name}>
              <input id="pf-name" className="input" minLength={3} maxLength={150} placeholder="SSD NVMe M.2 2TB Kingston KC3000 PCIe 4.0" value={form.name} onChange={set("name")} disabled={Boolean(pendingOpening)} />
            </Field>
              <Field label="Equipos y Modelos Compatibles" htmlFor="pf-compat" error={errors.compat}>
              <InputIcon icon={Laptop}><input id="pf-compat" className="input input--icon" placeholder="Dell XPS 13/15, ThinkPad X1 Carbon, Universales NVMe M.2 2280" value={form.compat} onChange={set("compat")} disabled={Boolean(pendingOpening)} /></InputIcon>
            </Field>
          </section>

          <section className="intake__section">
            <div className="intake__head">
              <h2 className="subtitle">{editing ? "Stock disponible y precios" : "2. Conteo inicial y precios"}</h2>
              <p>{editing ? "El stock se cambia desde la acción de ajuste por conteo físico." : "El repuesto se crea con saldo cero; un conteo positivo se registra como apertura con motivo."}</p>
            </div>
            <div className="grid-3">
              {editing ? (
                <Field label="Stock confirmado" htmlFor="pf-stock-confirmed">
                  <output id="pf-stock-confirmed" className="input input--locked" aria-live="polite">{existing.stock} unidades</output>
                </Field>
              ) : (
                <Field label="Cantidad inicial" htmlFor="pf-stock" required error={errors.stock}>
                  <InputIcon suffix="Unid."><input id="pf-stock" type="number" inputMode="numeric" min="1" max="999999" step="1" className="input" placeholder="1" value={form.stock} onChange={set("stock")} disabled={Boolean(pendingOpening)} /></InputIcon>
                </Field>
              )}
              <Field label="Stock Mínimo de Alerta" htmlFor="pf-min" required error={errors.min}>
                <InputIcon suffix="Unid."><input id="pf-min" type="number" inputMode="numeric" min="1" max="999999" step="1" className="input" placeholder="1" value={form.min} onChange={set("min")} disabled={Boolean(pendingOpening)} /></InputIcon>
              </Field>
              <Field label="Precio de Venta / Cotización (PEN)" htmlFor="pf-price" required error={errors.price}>
                <div className="input-prefix"><span>S/.</span><input id="pf-price" inputMode="decimal" min="0.01" max="9999.99" step="0.01" className="input mono" placeholder="0.00" value={form.price} onChange={set("price")} disabled={Boolean(pendingOpening)} /></div>
              </Field>
            </div>
            {!editing && Number(form.stock) > 0 && (
              <Field label="Motivo del saldo inicial" htmlFor="pf-opening-reason" required error={errors.openingReason}>
                <textarea id="pf-opening-reason" className="input" maxLength={500} rows={3} placeholder="Por ejemplo: conteo físico al iniciar el control de inventario" value={form.openingReason} onChange={set("openingReason")} disabled={Boolean(pendingOpening)} />
              </Field>
            )}
          </section>
        </div>

        <aside className="intake__side" aria-label="Etiqueta del repuesto">
          <div className="jobtag jobtag--lg">
            <p className="kicker">{form.sku || "SKU por indicar"}</p>
            <strong className="subtitle">{form.name || "Repuesto sin nombre"}</strong>
            <div className="tagfield"><span>Categoría</span>{form.category}</div>
            <div className={`tagfield${(editing ? existing.stock : Number(form.stock)) ? "" : " tagfield--wait"}`}>
              <span>{pendingOpening ? "Saldo confirmado" : editing ? "Stock confirmado" : "Conteo inicial"}</span>
              {pendingOpening ? "0 unidades; apertura pendiente" : editing ? `${existing.stock} unidades` : Number(form.stock) > 0 ? `${form.stock} unidades por registrar` : "0 unidades"}
            </div>
            <div className={`tagfield${form.price ? "" : " tagfield--wait"}`}><span>Precio</span>{form.price ? `S/. ${form.price}` : "Por indicar"}</div>
            <FormAlert>{serverError}</FormAlert>
            <div className="intake__actions">
              {editing && <button type="button" className="btn btn--danger-ghost" onClick={() => { setDeleteError(""); setConfirming(true); }} disabled={saving}><Trash2 size={17} aria-hidden="true" /> Retirar del catálogo</button>}
              <Link to={BACK} className="btn"><X size={17} aria-hidden="true" /> Cancelar</Link>
              <button type="submit" className="btn btn--primary btn--lg" disabled={saving}>
                <Save size={18} aria-hidden="true" /> {saving ? "Guardando…" : pendingOpening ? "Reintentar apertura" : editing ? "Guardar Cambios" : "Guardar Repuesto"}
              </button>
            </div>
          </div>
        </aside>
      </form>

      {editing && (
        <ConfirmDialog open={confirming} title="¿Retirar este repuesto del catálogo?" confirmLabel="Retirar" busyLabel="Retirando…" busy={deleting} error={deleteError} onConfirm={confirmDelete} onCancel={() => setConfirming(false)}>
          <p>Se retirará <strong>{existing.name}</strong> (SKU <span className="mono">{existing.sku}</span>) del catálogo activo. Si tiene movimientos, el historial se conservará.</p>
        </ConfirmDialog>
      )}
    </div>
  );
}
