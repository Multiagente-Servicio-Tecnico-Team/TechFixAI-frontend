import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, Building2 } from "lucide-react";
import { Field } from "../../shared/ui/ui.jsx";
import { FormAlert } from "../../shared/ui/FormAlert.jsx";
import { accountingApi } from "./accountingApi.js";

export default function CompanyProfile() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ legal_name: "", ruc: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    accountingApi.getCompanyProfile().then((data) => {
      if (active) setForm({ legal_name: data.legal_name ?? "", ruc: data.ruc ?? "" });
    }).catch((e) => {
      if (!active) return;
      if (e.code === "session_required") navigate("/taller/acceso", { replace: true, state: { from: "/taller/empresa" } });
      else setError(e.message || "No se pudieron cargar los datos de empresa.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [navigate]);

  const submit = async (event) => {
    event.preventDefault(); setSaving(true); setError(""); setSaved(false);
    try {
      const result = await accountingApi.saveCompanyProfile({ legal_name: form.legal_name.trim(), ruc: form.ruc });
      setForm({ legal_name: result.legal_name, ruc: result.ruc }); setSaved(true);
    } catch (e) { setError(e.message || "No se pudieron guardar los datos de empresa."); }
    finally { setSaving(false); }
  };

  return <div className="page accounting-page">
    <Link className="back-link" to="/taller/contabilidad"><ArrowLeft size={16} aria-hidden="true" /> Contabilidad</Link>
    <div className="page-head"><div><p className="kicker">CONFIGURACIÓN DE EMPRESA</p><h1 className="title">Datos de empresa</h1><p className="muted">La razón social y el RUC se usan al validar y nombrar el archivo PLE.</p></div><Building2 size={28} aria-hidden="true" /></div>
    <form className="jobtag accounting-filters" onSubmit={submit}>
      {error && <FormAlert>{error}</FormAlert>}
      {saved && <p className="muted" role="status">Datos de empresa guardados.</p>}
      {loading ? <p role="status" className="muted">Cargando datos…</p> : <>
        <Field label="Razón social" htmlFor="company-legal-name"><input className="input" id="company-legal-name" autoComplete="organization" maxLength={200} minLength={2} required value={form.legal_name} onChange={(e) => setForm({ ...form, legal_name: e.target.value })} /></Field>
        <Field label="RUC" htmlFor="company-ruc"><input className="input" id="company-ruc" inputMode="numeric" autoComplete="off" pattern="[0-9]{11}" maxLength={11} minLength={11} required value={form.ruc} onChange={(e) => setForm({ ...form, ruc: e.target.value.replace(/\D/g, "").slice(0, 11) })} aria-describedby="company-ruc-help" /><small id="company-ruc-help" className="muted">Ingresa los 11 dígitos que aparecerán en el nombre del archivo PLE.</small></Field>
        <div className="btn-row"><button type="submit" className="btn btn--primary" disabled={saving}>{saving ? "Guardando…" : "Guardar datos"}</button></div>
      </>}
    </form>
  </div>;
}
