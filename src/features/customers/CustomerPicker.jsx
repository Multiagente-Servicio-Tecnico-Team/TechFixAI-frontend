import { useState } from "react";
import { Field } from "../../shared/ui/ui.jsx";
import { digitsInput, phoneDigitsLimit } from "../../domain/validation.js";
import IdentityLookupFields from "../../shared/ui/IdentityLookupFields.jsx";

export const emptyCustomerDraft = Object.freeze({
  display_name: "", prefix: "+51", phone: "", email: "", document_type: "DNI", document_number: "", address: "",
});

export default function CustomerPicker({ draft = emptyCustomerDraft, onDraftChange, label = "Cliente comercial", error = null }) {
  const [identityLocked, setIdentityLocked] = useState(false);
  const update = (patch) => onDraftChange?.({ ...draft, ...patch });

  return (
    <div className="customer-picker" aria-label={label}>
      <h3 className="subtitle">{label}</h3>
      <div className="customer-picker__create">
        <p className="small muted">Ingresa el DNI o RUC y consulta los datos. Al generar la operación se usará el cliente existente si el documento ya está registrado; si no, se creará y vinculará automáticamente.</p>
        <IdentityLookupFields documentType={draft.document_type} documentNumber={draft.document_number}
          onDocumentTypeChange={(document_type) => { setIdentityLocked(false); update({ document_type, document_number: "", display_name: "", address: "" }); }}
          onDocumentNumberChange={(document_number) => { setIdentityLocked(false); update({ document_number, display_name: "", address: "" }); }}
          onResult={(result) => { setIdentityLocked(true); update({ display_name: result.display_name, address: result.address || draft.address }); }}
          idPrefix="customer-picker" validationError={error?.field === "document_number" ? error.message : ""} />
        <Field label="Nombre o razón social" htmlFor="customer-name" required error={error?.field === "display_name" ? error.message : ""}>
          <input id="customer-name" className="input" minLength={3} maxLength={100} required readOnly={identityLocked} value={draft.display_name} onChange={(event) => update({ display_name: event.target.value })} />
          {identityLocked && <p className="field__hint">Nombre completado por la consulta.</p>}
        </Field>
        <Field label="Teléfono móvil" htmlFor="customer-phone" required error={error?.field === "phone" ? error.message : ""}>
          <div className="phone-row">
            <select className="input" value={draft.prefix} onChange={(event) => update({ prefix: event.target.value, phone: digitsInput(draft.phone, phoneDigitsLimit(event.target.value)) })} aria-label="Código de país">
              <option value="+51">PE +51</option><option value="+56">CL +56</option><option value="+57">CO +57</option><option value="+52">MX +52</option>
            </select>
            <input id="customer-phone" data-phone-prefix={draft.prefix} className="input" type="tel" inputMode="numeric" maxLength={phoneDigitsLimit(draft.prefix)} placeholder={draft.prefix === "+57" || draft.prefix === "+52" ? "3001234567" : "987654321"} required value={draft.phone} onChange={(event) => update({ phone: digitsInput(event.target.value, phoneDigitsLimit(draft.prefix)) })} />
          </div>
        </Field>
        <Field label="Correo (opcional)" htmlFor="customer-email" error={error?.field === "email" ? error.message : ""}><input id="customer-email" className="input" type="email" maxLength={50} value={draft.email} onChange={(event) => update({ email: event.target.value })} /></Field>
        {draft.document_type === "RUC" && <Field label="Dirección fiscal (opcional)" htmlFor="customer-address"><textarea id="customer-address" className="input" rows={2} maxLength={500} value={draft.address} readOnly={identityLocked && Boolean(draft.address)} onChange={(event) => update({ address: event.target.value })} />{identityLocked && draft.address && <p className="field__hint">Dirección completada por la consulta de SUNAT.</p>}</Field>}
        {error?.field !== "document_number" && error?.field !== "display_name" && error?.field !== "phone" && error?.field !== "email" && error?.message && <p className="form-alert" role="alert">{error.message}</p>}
      </div>
    </div>
  );
}
