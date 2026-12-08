import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Mail, Phone, Save, User, X } from "lucide-react";
import { BackLink, Field, InputIcon } from "../../shared/ui/ui.jsx";
import { FormAlert } from "../../shared/ui/FormAlert.jsx";
import { digitsInput, phoneDigitsLimit } from "../../domain/validation.js";
import { emptySupplierDraft, leadTimeLabel, SUPPLIER_LIMITS, supplierToDraft, validateSupplier } from "../../domain/suppliers.js";
import { purchasesApi as defaultApi } from "./purchasesApi.js";
import IdentityLookupFields from "../../shared/ui/IdentityLookupFields.jsx";

const BACK = "/taller/compras/proveedores";
const LOGIN = "/taller/acceso";
const PHONE_PREFIXES = ["+51", "+56", "+57", "+52"];

function supplierPhoneParts(phone = "") {
  const normalized = String(phone);
  const digits = normalized.replace(/\D/g, "");
  const explicitPrefix = PHONE_PREFIXES.find((item) => normalized.startsWith(item));
  const storedPrefix = explicitPrefix || PHONE_PREFIXES.find((item) => {
    const code = item.slice(1);
    const expectedLength = phoneDigitsLimit(item);
    return digits.startsWith(code) && digits.length === code.length + expectedLength;
  });
  const prefix = storedPrefix || "+51";
  const national = explicitPrefix ? normalized.slice(prefix.length) : storedPrefix ? digits.slice(prefix.length - 1) : normalized;
  return { prefix, national: digitsInput(national, phoneDigitsLimit(prefix)) };
}

/** Alta (sin parámetro) o edición (con :id) de un proveedor. */
export default function SupplierForm({ api = defaultApi }) {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const editing = Boolean(id);
  // Desde el listado llega el proveedor en la navegación; si se abre el enlace directo, se consulta al backend.
  const fromList = location.state?.supplier?.id === Number(id) ? location.state.supplier : null;
  const [supplier, setSupplier] = useState(fromList);
  const [state, setState] = useState(api.mode === "unconfigured" ? "unconfigured" : editing && !fromList ? "loading" : "ready");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!editing || fromList || api.mode === "unconfigured") return undefined;
    let alive = true;
    api.getSupplier(id).then(
      (found) => { if (alive) { setSupplier(found); setState("ready"); } },
      (err) => {
        if (!alive) return;
        if (err.code === "session_required") { navigate(LOGIN, { replace: true, state: { from: location.pathname } }); return; }
        setError(err.code === "not_found" ? "Este proveedor no existe o ya no está disponible." : err.message);
        setState(err.code === "not_found" ? "not-found" : "error");
      },
    );
    return () => { alive = false; };
  }, [api, editing, fromList, id, navigate, location.pathname]);

  const title = editing ? "Editar proveedor" : "Registrar proveedor";
  if (state !== "ready") {
    return (
      <div className="page">
        <BackLink to={BACK}>Volver a Proveedores</BackLink>
        <h1 className="title">{title}</h1>
        {state === "loading" && <p className="empty" role="status">Cargando proveedor…</p>}
        {state === "unconfigured" && <FormAlert>El servicio de Compras no está configurado en este entorno.</FormAlert>}
        {(state === "error" || state === "not-found") && (
          <div className="retry">
            <FormAlert>{error}</FormAlert>
            <Link to={BACK} className="btn btn--sm">Volver al listado</Link>
          </div>
        )}
      </div>
    );
  }
  return <SupplierEditor key={supplier?.id ?? "nuevo"} api={api} supplier={supplier} title={title} />;
}

function SupplierEditor({ api, supplier, title }) {
  const navigate = useNavigate();
  const location = useLocation();
  const editing = Boolean(supplier);
  const [phonePrefix, setPhonePrefix] = useState(() => supplierPhoneParts(supplier?.phone).prefix);
  const [draft, setDraft] = useState(() => {
    const initial = supplier ? supplierToDraft(supplier) : emptySupplierDraft();
    return { ...initial, phone: supplierPhoneParts(initial.phone).national };
  });
  const [identityLocked, setIdentityLocked] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [saving, setSaving] = useState(false);

  const set = (key) => (event) => {
    const value = key === "delivery_lead_days" ? digitsInput(event.target.value, 10)
      : key === "phone" ? digitsInput(event.target.value, phoneDigitsLimit(phonePrefix)) : event.target.value;
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current));
  };

  const submit = async (event) => {
    event.preventDefault();
    const { errors: next, payload } = validateSupplier({ ...draft, phone: draft.phone.trim() ? `${phonePrefix} ${draft.phone}` : "" });
    setErrors(next);
    setServerError("");
    if (!payload) {
      document.getElementById(`sf-${Object.keys(next)[0]}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      const saved = editing ? await api.updateSupplier(supplier.id, payload) : await api.createSupplier(payload);
      navigate(BACK, { state: { toast: editing ? `Cambios guardados en ${saved.name}.` : `${saved.name} quedó registrado.` } });
    } catch (err) {
      setSaving(false);
      if (err.code === "session_required") { navigate(LOGIN, { replace: true, state: { from: location.pathname } }); return; }
      // Un RUC repetido llega como conflicto sin campo; se señala en el RUC para corregirlo ahí.
      const field = err.field ?? (err.status === 409 && /tributari/i.test(err.message) ? "tax_id" : null);
      if (field && field in draft) {
        setErrors({ [field]: err.message });
        document.getElementById(`sf-${field}`)?.focus();
      } else {
        setServerError(err.message);
      }
    }
  };

  const input = (key, { icon = false, attrs = {} } = {}) => (
    <input
      id={`sf-${key}`}
      className={`input${icon ? " input--icon" : ""}`}
      value={draft[key]}
      onChange={set(key)}
      maxLength={SUPPLIER_LIMITS[key]}
      aria-invalid={Boolean(errors[key])}
      {...attrs}
    />
  );
  const days = draft.delivery_lead_days.trim();

  return (
    <div className="page">
      <BackLink to={BACK}>Volver a Proveedores</BackLink>
      <h1 className="title">{title}</h1>

      <form onSubmit={submit} noValidate className="intake">
        <div className="intake__main">
          <section className="intake__section">
            <div className="intake__head">
              <h2 className="subtitle">1. Datos legales</h2>
              <p>Así aparecerá el proveedor en los comprobantes de compra</p>
            </div>
            <IdentityLookupFields documentType="RUC" documentNumber={draft.tax_id} fixedType label="RUC"
              onDocumentTypeChange={() => {}} onDocumentNumberChange={(tax_id) => { setIdentityLocked(false); setDraft((current) => ({ ...current, tax_id, name: "", address: "" })); setErrors((current) => ({ ...current, tax_id: undefined, name: undefined })); }}
              onResult={(result) => { setIdentityLocked(true); setDraft((current) => ({ ...current, name: result.display_name, address: result.address || current.address })); setErrors((current) => ({ ...current, name: undefined })); }}
              idPrefix="sf-tax_id" validationError={errors.tax_id} />
            <p className="small muted">Opcional. No puede repetirse entre proveedores.</p>
            <Field label="Razón social" htmlFor="sf-name" required error={errors.name}>
              {input("name", { attrs: { placeholder: "Distribuidora Tech Lima S.A.C.", autoComplete: "organization", readOnly: identityLocked } })}
              {identityLocked && <p className="field__hint">Razón social y dirección fiscal completadas por la consulta.</p>}
            </Field>
          </section>

          <section className="intake__section">
            <div className="intake__head">
              <h2 className="subtitle">2. Contacto</h2>
              <p>Persona y medios para coordinar pedidos y entregas</p>
            </div>
            <Field label="Persona de contacto" htmlFor="sf-contact_name" error={errors.contact_name}>
              <InputIcon icon={User}>{input("contact_name", { icon: true, attrs: { placeholder: "Ana Torres", autoComplete: "name" } })}</InputIcon>
            </Field>
            <div className="grid-2">
              <Field label="Correo" htmlFor="sf-contact_email" error={errors.contact_email}>
                <InputIcon icon={Mail}>{input("contact_email", { icon: true, attrs: { type: "email", placeholder: "ventas@proveedor.pe", autoComplete: "email" } })}</InputIcon>
              </Field>
              <Field label="Teléfono" htmlFor="sf-phone" error={errors.phone}>
                <div className="phone-row">
                  <select className="input" value={phonePrefix} aria-label="Prefijo telefónico" onChange={(event) => { setPhonePrefix(event.target.value); setDraft((current) => ({ ...current, phone: digitsInput(current.phone, phoneDigitsLimit(event.target.value)) })); setErrors((current) => ({ ...current, phone: undefined })); }}>
                    <option value="+51">PE +51</option><option value="+56">CL +56</option><option value="+57">CO +57</option><option value="+52">MX +52</option>
                  </select>
                  <InputIcon icon={Phone}>{input("phone", { icon: true, attrs: { type: "tel", inputMode: "numeric", maxLength: phoneDigitsLimit(phonePrefix), placeholder: phonePrefix === "+57" || phonePrefix === "+52" ? "3001234567" : "987654321", autoComplete: "tel-national" } })}</InputIcon>
                </div>
              </Field>
            </div>
            <Field label="Dirección" htmlFor="sf-address" error={errors.address}>
              <textarea id="sf-address" className="input" rows={2} maxLength={SUPPLIER_LIMITS.address} value={draft.address} readOnly={identityLocked && Boolean(draft.address)} onChange={set("address")} aria-invalid={Boolean(errors.address)} placeholder="Av. Ejemplo 123, Lima" />
            </Field>
          </section>

          <section className="intake__section">
            <div className="intake__head">
              <h2 className="subtitle">3. Entrega</h2>
              <p>Tiempo habitual desde el pedido hasta que llega al taller</p>
            </div>
            <Field label="Plazo estimado de entrega (días)" htmlFor="sf-delivery_lead_days" required error={errors.delivery_lead_days}>
              <InputIcon suffix="días">
                {input("delivery_lead_days", { attrs: { type: "number", inputMode: "numeric", min: 1, max: 999, step: 1, placeholder: "1", maxLength: 3 } })}
              </InputIcon>
            </Field>
          </section>
        </div>

        <aside className="intake__side" aria-label="Ficha del proveedor">
          <div className="jobtag jobtag--lg">
            <p className="kicker">{draft.tax_id.trim() ? `RUC ${draft.tax_id.trim().toUpperCase()}` : "RUC por indicar"}</p>
            <strong className="subtitle">{draft.name.trim() || "Proveedor sin nombre"}</strong>
            {editing && <span className={`stamp ${supplier.active ? "stamp--ok" : "stamp--warn"}`}>{supplier.active ? "Activo" : "Inactivo"}</span>}
            <div className={`tagfield${draft.contact_name.trim() ? "" : " tagfield--wait"}`}><span>Contacto</span>{draft.contact_name.trim() || "Por indicar"}</div>
            <div className={`tagfield${draft.contact_email.trim() || draft.phone.trim() ? "" : " tagfield--wait"}`}>
              <span>Medios</span>{[draft.contact_email.trim(), draft.phone.trim()].filter(Boolean).join(" · ") || "Por indicar"}
            </div>
            <div className={`tagfield${days ? "" : " tagfield--wait"}`}><span>Entrega</span>{/^\d+$/.test(days) ? leadTimeLabel(Number(days)) : "Por indicar"}</div>
            <FormAlert>{serverError}</FormAlert>
            <div className="intake__actions">
              <Link to={BACK} className="btn"><X size={17} aria-hidden="true" /> Cancelar</Link>
              <button type="submit" className="btn btn--primary btn--lg" disabled={saving}>
                <Save size={18} aria-hidden="true" /> {saving ? "Guardando…" : editing ? "Guardar cambios" : "Registrar proveedor"}
              </button>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
