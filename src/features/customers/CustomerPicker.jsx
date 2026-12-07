import { useState } from "react";
import { Search, UserRoundPlus } from "lucide-react";
import { Field } from "../../shared/ui/ui.jsx";
import { customersApi as defaultApi } from "./customersApi.js";
import { digitsInput, EMAIL_RE, isMobilePhone, textFieldError } from "../../domain/validation.js";
import { toE164 } from "../../domain/user.js";

const emptyDraft = { display_name: "", prefix: "+51", phone: "", email: "" };

export default function CustomerPicker({ value, onChange, api = defaultApi, label = "Cliente comercial" }) {
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [draft, setDraft] = useState(emptyDraft);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const searchCustomers = async () => {
    if (search.trim().length < 3) {
      setResults([]);
      setError("Escribe al menos 3 caracteres para buscar clientes.");
      return;
    }
    setLoading(true); setError("");
    try {
      const page = await api.list({ search: search.trim(), limit: 50, offset: 0 });
      setResults(page.items);
    } catch (e) { setError(e.message || "No se pudo buscar clientes."); }
    finally { setLoading(false); }
  };

  const select = (customer) => {
    onChange(customer);
    setCreating(false);
    setError("");
  };

  const create = async () => {
    const display_name = draft.display_name.trim();
    const phone = toE164(draft.prefix, draft.phone);
    const email = draft.email.trim();
    const next = {};
    const nameError = textFieldError(display_name, { label: "El nombre", min: 3, max: 200, required: true });
    if (nameError) next.display_name = nameError;
    if (!isMobilePhone(draft.phone)) next.phone = "Ingresa un número móvil de 9 dígitos.";
    if (email && (!EMAIL_RE.test(email) || email.length > 255)) next.email = "Ingresa un correo electrónico válido (máximo 255 caracteres).";
    setFieldErrors(next);
    if (Object.keys(next).length) return;    setLoading(true); setError("");
    try {
      const customer = await api.create({ display_name, phone, email: email || null });
      setDraft(emptyDraft);
      select(customer);
    } catch (e) { setError(e.message || "No se pudo registrar el cliente."); }
    finally { setLoading(false); }
  };

  return (
    <div className="customer-picker" aria-label={label}>
      <h3 className="subtitle">{label}</h3>
      {value ? (
        <div className="customer-picker__selected" role="status">
          <div><strong>{value.name ?? value.display_name}</strong><span>{value.phone} · {value.email || "Sin correo"}</span><small>{value.originLabel ?? "Cliente seleccionado"}</small></div>
          <button className="btn btn--sm" type="button" onClick={() => onChange(null)}>Cambiar cliente</button>
        </div>
      ) : (
        <>
          <div className="customer-picker__search">
            <Field label="Buscar por nombre, correo o teléfono" htmlFor="customer-search" hint="Escribe al menos 3 caracteres.">
              <input id="customer-search" className="input" value={search} onChange={(event) => { setSearch(event.target.value); setResults([]); setError(""); }} maxLength={200} />
            </Field>
            <button type="button" className="btn" disabled={loading || search.trim().length < 3} onClick={searchCustomers}><Search size={16} aria-hidden="true" />{loading ? "Buscando…" : "Buscar"}</button>
          </div>
          {results.length > 0 && <ul className="customer-picker__results" aria-label="Resultados de clientes">{results.map((customer) => (
            <li key={customer.id}><button type="button" className="customer-picker__option" disabled={customer.active === false} onClick={() => select(customer)}>
              <span><strong>{customer.name}</strong><small>{customer.phone} · {customer.email || "Sin correo"}</small></span><small>{customer.originLabel}{customer.accountLinked ? " · Cuenta vinculada" : " · Sin cuenta"}</small>
              {!customer.active && <small>Cliente inactivo</small>}
            </button></li>
          ))}</ul>}
          {search.trim().length >= 3 && !loading && results.length === 0 && !error && <p className="small muted">No se encontraron coincidencias. Confirma los datos antes de crear un cliente manual.</p>}
          <button type="button" className="btn btn--sm" onClick={() => { setCreating((current) => !current); setError(""); }}><UserRoundPlus size={15} aria-hidden="true" />{creating ? "Cancelar alta manual" : "Registrar cliente sin cuenta"}</button>
          {creating && <div className="customer-picker__create">
            <p className="small muted">Se crea un perfil comercial sin cuenta de acceso ni contraseña.</p>
            <Field label="Nombre o razón social" htmlFor="customer-name" required error={fieldErrors.display_name}><input id="customer-name" className="input" maxLength={200} required value={draft.display_name} onChange={(event) => { setDraft({ ...draft, display_name: event.target.value }); setFieldErrors((current) => ({ ...current, display_name: "" })); setError(""); }} /></Field>
            <Field label="Teléfono Móvil" htmlFor="customer-phone" required error={fieldErrors.phone}><div className="phone-row"><select className="input" value={draft.prefix} onChange={(event) => setDraft({ ...draft, prefix: event.target.value })} aria-label="Código de país"><option value="+51">PE +51</option><option value="+56">CL +56</option><option value="+57">CO +57</option><option value="+52">MX +52</option></select><input id="customer-phone" className="input" type="tel" inputMode="numeric" maxLength={9} placeholder="987654321" required value={draft.phone} onChange={(event) => { setDraft({ ...draft, phone: digitsInput(event.target.value, 9) }); setFieldErrors((current) => ({ ...current, phone: "" })); setError(""); }} /></div></Field>
            <Field label="Correo (opcional)" htmlFor="customer-email" error={fieldErrors.email}><input id="customer-email" className="input" type="email" maxLength={255} value={draft.email} onChange={(event) => { setDraft({ ...draft, email: event.target.value }); setFieldErrors((current) => ({ ...current, email: "" })); setError(""); }} /></Field>
            <button type="button" className="btn btn--primary" disabled={loading} onClick={create}>{loading ? "Guardando…" : "Crear y seleccionar"}</button>
          </div>}
          {error && <p className="form-alert" role="alert">{error}</p>}
        </>
      )}
    </div>
  );
}
