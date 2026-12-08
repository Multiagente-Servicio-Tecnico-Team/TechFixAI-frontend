import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { digitsInput } from "../../domain/validation.js";
import { identityLookupApi as defaultApi } from "../api/identityLookup.js";
import { Field } from "./ui.jsx";

export default function IdentityLookupFields({
  documentType,
  documentNumber,
  onDocumentTypeChange,
  onDocumentNumberChange,
  onResult,
  api = defaultApi,
  idPrefix = "identity",
  fixedType = false,
  label = "Documento",
  validationError = "",
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const activeDocument = useRef("");
  const requestKey = `${documentType}:${documentNumber}`;
  activeDocument.current = requestKey;
  useEffect(() => { setError(""); setNotice(""); }, [requestKey]);
  const expectedLength = documentType === "DNI" ? 8 : documentType === "RUC" ? 11 : 0;
  const valid = new RegExp(`^\\d{${expectedLength}}$`).test(String(documentNumber ?? ""));

  const lookup = async () => {
    if (!valid || loading) return;
    const requestedDocument = requestKey;
    setLoading(true); setError(""); setNotice("");
    try {
      const result = await api.lookup({ document_type: documentType, document_number: documentNumber });
      if (activeDocument.current !== requestedDocument) return;
      onResult?.(result);
      setNotice(result.status || result.condition
        ? `Datos consultados. Estado: ${result.status || "sin dato"} · Condición: ${result.condition || "sin dato"}. Revisa antes de guardar.`
        : "Datos consultados. Revisa el nombre antes de guardar; teléfono y correo se ingresan manualmente.");
    } catch (lookupError) {
      if (activeDocument.current !== requestedDocument) return;
      setError(lookupError.message || "No se pudo consultar. Puedes completar los datos manualmente.");
    } finally { setLoading(false); }
  };

  return <div className="identity-lookup">
    {!fixedType && <fieldset className="identity-lookup__types" aria-label="Tipo de documento">
        <legend>Tipo de documento</legend>
        <label className={documentType === "DNI" ? "is-selected" : ""}>
          <input type="radio" name={`${idPrefix}-type`} value="DNI" checked={documentType === "DNI"} onChange={() => { onDocumentTypeChange("DNI"); setError(""); setNotice(""); }} /> DNI
        </label>
        <label className={documentType === "RUC" ? "is-selected" : ""}>
          <input type="radio" name={`${idPrefix}-type`} value="RUC" checked={documentType === "RUC"} onChange={() => { onDocumentTypeChange("RUC"); setError(""); setNotice(""); }} /> RUC
        </label>
    </fieldset>}
    <div className="identity-lookup__row">
        <Field label={fixedType ? label : `${label} (${documentType})`} htmlFor={`${idPrefix}-number`}>
          <input id={`${idPrefix}-number`} className="input mono" inputMode="numeric" autoComplete="off" maxLength={expectedLength} value={documentNumber}
            onChange={(event) => { onDocumentNumberChange(digitsInput(event.target.value, expectedLength)); setError(""); setNotice(""); }} />
        </Field>
        <button type="button" className="btn btn--sm" disabled={!valid || loading} onClick={lookup}>
          <Search size={15} aria-hidden="true" />{loading ? "Consultando…" : `Consultar ${documentType === "DNI" ? "RENIEC" : "SUNAT"}`}
        </button>
    </div>
    <p className="field__hint">Ingresa {expectedLength} dígitos.</p>
    {validationError && <p className="field__error" role="alert">{validationError}</p>}
    {error && <p className="field__error" role="alert">{error}</p>}
    {notice && <p className="small muted" role="status">{notice}</p>}
  </div>;
}
