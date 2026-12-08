import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { RotateCcw, Search, UserRoundPlus } from "lucide-react";
import { Field, Pagination } from "../../shared/ui/ui.jsx";
import { customersApi as defaultApi } from "./customersApi.js";
import { digitsInput, EMAIL_RE, isMobilePhone, isNonsensicalText, phoneDigitsLimit } from "../../domain/validation.js";
import { toE164 } from "../../domain/user.js";
import IdentityLookupFields from "../../shared/ui/IdentityLookupFields.jsx";

const PAGE_SIZE = 25;

export default function CustomerManager({ api = defaultApi }) {
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [origin, setOrigin] = useState("");
  const [appliedOrigin, setAppliedOrigin] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState({ display_name: "", prefix: "+51", phone: "", email: "", document_type: "DNI", document_number: "", address: "" });
  const [formErrors, setFormErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [identityLocked, setIdentityLocked] = useState(false);

  const load = useCallback(async (term = appliedSearch, nextPage = page, nextOrigin = appliedOrigin) => {
    setLoading(true); setError("");
    try {
      const data = await api.list({ search: term, origin: nextOrigin || undefined, limit: PAGE_SIZE, offset: (nextPage - 1) * PAGE_SIZE });
      setResult(data);
    } catch (e) { setResult({ items: [], total: 0 }); setError(e.message || "No se pudieron cargar los clientes."); }
    finally { setLoading(false); }
  }, [api, appliedSearch, appliedOrigin, page]);

  useEffect(() => { load(); }, [load]);

  const applySearch = (event) => { event.preventDefault(); setPage(1); setAppliedSearch(search.trim()); setAppliedOrigin(origin); };
  const create = async (event) => {
    event.preventDefault(); setError(""); setNotice("");
    const errors = {};
    if (draft.display_name.trim().length < 3 || draft.display_name.trim().length > 100) errors.display_name = "Ingresa un nombre de 3 a 100 caracteres.";
    else if (isNonsensicalText(draft.display_name)) errors.display_name = "Ingresa un nombre legible, sin repetir el mismo carácter.";
    if (draft.document_number && draft.document_number.length !== (draft.document_type === "DNI" ? 8 : 11)) errors.document_number = "El DNI debe tener 8 dígitos o el RUC 11.";
    if (!isMobilePhone(draft.phone, draft.prefix)) errors.phone = "Ingresa un número de teléfono válido para el prefijo seleccionado.";
    if (draft.email.trim() && (!EMAIL_RE.test(draft.email.trim()) || draft.email.trim().length > 50)) errors.email = "Ingresa un correo electrónico válido de hasta 50 caracteres.";
    setFormErrors(errors);
    if (Object.keys(errors).length) return;
    setSaving(true);
    try {
      await api.create({ display_name: draft.display_name.trim(), phone: toE164(draft.prefix, draft.phone), email: draft.email.trim() || null,
        document_type: draft.document_number ? draft.document_type : null, document_number: draft.document_number || null,
        address: draft.document_type === "RUC" ? draft.address.trim() || null : null });
      setDraft({ display_name: "", prefix: "+51", phone: "", email: "", document_type: "DNI", document_number: "", address: "" }); setIdentityLocked(false); setFormErrors({}); setFormOpen(false); setNotice("Cliente comercial registrado.");
      await load(appliedSearch, page, appliedOrigin);
    } catch (e) { setError(e.message || "No se pudo registrar el cliente."); }
    finally { setSaving(false); }
  };

  const pages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));
  return (
    <div className="page commerce-page">
      <Link className="back-link" to="/taller">Volver al Banco</Link>
      <div className="page-head"><div><p className="kicker">Administración</p><h1 className="title">Clientes comerciales</h1></div><button className="btn btn--primary" type="button" onClick={() => setFormOpen((value) => !value)}><UserRoundPlus size={16} aria-hidden="true" />{formOpen ? "Cerrar formulario" : "Registrar cliente"}</button></div>
      <p className="muted">Los clientes presenciales pueden registrarse sin crear cuenta ni credenciales. Las coincidencias de contacto no se enlazan automáticamente.</p>
      {notice && <p className="form-alert" role="status">{notice}</p>}
      {formOpen && <form className="jobtag commerce-card commerce-form" onSubmit={create} noValidate>
        <h2 className="subtitle">Nuevo cliente comercial</h2>
        <IdentityLookupFields documentType={draft.document_type} documentNumber={draft.document_number}
          onDocumentTypeChange={(document_type) => { setIdentityLocked(false); setDraft((current) => ({ ...current, document_type, document_number: "", display_name: "", address: document_type === "RUC" ? current.address : "" })); setFormErrors((current) => ({ ...current, document_number: "", display_name: "" })); }}
          onDocumentNumberChange={(document_number) => { setIdentityLocked(false); setDraft((current) => ({ ...current, document_number, display_name: "", address: "" })); setFormErrors((current) => ({ ...current, document_number: "", display_name: "" })); }}
          onResult={(result) => { setIdentityLocked(true); setDraft((current) => ({ ...current, display_name: result.display_name, address: result.address || current.address })); setFormErrors((current) => ({ ...current, display_name: "" })); }}
          idPrefix="customer-manager" validationError={formErrors.document_number} />
        <Field label="Nombre o razón social" htmlFor="customer-manager-name" required error={formErrors.display_name}><input id="customer-manager-name" className="input" maxLength={100} readOnly={identityLocked} value={draft.display_name} aria-invalid={Boolean(formErrors.display_name)} onChange={(e) => { setDraft({ ...draft, display_name: e.target.value }); setFormErrors({ ...formErrors, display_name: "" }); }} />{identityLocked && <p className="field__hint">Nombre completado por la consulta.</p>}</Field>
        <Field label="Teléfono Móvil" htmlFor="customer-manager-phone" required error={formErrors.phone}><div className="phone-row"><select className="input" value={draft.prefix} onChange={(e) => setDraft({ ...draft, prefix: e.target.value, phone: digitsInput(draft.phone, phoneDigitsLimit(e.target.value)) })} aria-label="Código de país"><option value="+51">PE +51</option><option value="+56">CL +56</option><option value="+57">CO +57</option><option value="+52">MX +52</option></select><input id="customer-manager-phone" data-phone-prefix={draft.prefix} className="input" type="tel" inputMode="numeric" maxLength={phoneDigitsLimit(draft.prefix)} autoComplete="tel-national" placeholder={draft.prefix === "+57" || draft.prefix === "+52" ? "3001234567" : "987654321"} value={draft.phone} aria-invalid={Boolean(formErrors.phone)} onChange={(e) => { setDraft({ ...draft, phone: digitsInput(e.target.value, phoneDigitsLimit(draft.prefix)) }); setFormErrors({ ...formErrors, phone: "" }); }} /></div></Field>
        <Field label="Correo (opcional)" htmlFor="customer-manager-email" error={formErrors.email}><input id="customer-manager-email" className="input" type="email" maxLength={50} value={draft.email} aria-invalid={Boolean(formErrors.email)} onChange={(e) => { setDraft({ ...draft, email: e.target.value }); setFormErrors({ ...formErrors, email: "" }); }} /></Field>
        {draft.document_type === "RUC" && <Field label="Dirección fiscal (opcional)" htmlFor="customer-manager-address"><textarea id="customer-manager-address" className="input" rows={2} maxLength={500} value={draft.address} readOnly={identityLocked && Boolean(draft.address)} onChange={(e) => setDraft({ ...draft, address: e.target.value })} />{identityLocked && draft.address && <p className="field__hint">Dirección completada por la consulta de SUNAT.</p>}</Field>}
        <button className="btn btn--primary" type="submit" disabled={saving}>{saving ? "Guardando…" : "Guardar cliente"}</button>
      </form>}
      <form className="customer-search" onSubmit={applySearch}><Field label="Buscar clientes" htmlFor="customer-manager-search"><input id="customer-manager-search" className="input" maxLength={200} placeholder="Nombre, correo o teléfono" value={search} onChange={(e) => setSearch(e.target.value)} /></Field><Field label="Origen" htmlFor="customer-manager-origin"><select id="customer-manager-origin" className="input" value={origin} onChange={(e) => setOrigin(e.target.value)}><option value="">Todos</option><option value="PORTAL">Portal</option><option value="MANUAL">Presencial</option></select></Field><button className="btn" type="submit"><Search size={16} aria-hidden="true" /> Buscar</button></form>
      {error && <div className="retry"><p role="alert">{error}</p><button className="btn btn--sm" type="button" onClick={() => load()}><RotateCcw size={14} aria-hidden="true" /> Reintentar</button></div>}
      {loading ? <p className="empty" role="status">Cargando clientes…</p> : !error && result.items.length === 0 ? <p className="empty">No hay clientes que coincidan.</p> : <>
        <div className="commerce-grid">{result.items.map((customer) => <article className="jobtag commerce-card" key={customer.id}>
          <div className="commerce-card__head"><div><p className="kicker">Cliente #{customer.id}</p><h2 className="subtitle">{customer.name}</h2></div><span className="stamp">{customer.originLabel}</span></div>
          <p>{customer.phone}</p><p>{customer.email || "Sin correo"}</p>
          {customer.document_number && <p className="small muted">{customer.document_type}: {customer.document_number}</p>}
          {customer.address && <p className="small muted">{customer.address}</p>}
          <p className="small muted">{customer.accountLinked ? "Cuenta del portal vinculada" : "Sin cuenta de acceso"}</p>
          {!customer.active && <span className="stamp stamp--warn">Inactivo</span>}
        </article>)}</div>
        <Pagination page={page} pages={pages} onChange={setPage} label={`${result.total} clientes`} />
      </>}
    </div>
  );
}
