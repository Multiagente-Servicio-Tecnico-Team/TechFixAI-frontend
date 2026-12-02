import { useEffect, useId, useRef } from "react";
import { Field } from "../../shared/ui/ui.jsx";
import { formatPEN, parseMoney } from "../../domain/money.js";

const methods = [
  ["CASH", "Efectivo"],
  ["BANK_TRANSFER", "Transferencia bancaria"],
  ["CREDIT_CARD", "Credito"],
  ["DEBIT_CARD", "Debito"],
  ["PAYMENT_GATEWAY", "Pasarela de pago"],
];
const amount = (value) => value == null ? "Importe no disponible" : formatPEN(parseMoney(value));

export default function SalesPaymentDialog({ quote, confirmation, setConfirmation, error, busy, onClose, onSubmit }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const returnFocus = useRef(null);

  useEffect(() => {
    returnFocus.current = document.activeElement;
    cancelRef.current?.focus();
    return () => (returnFocus.current?.isConnected ? returnFocus.current : document.querySelector("main"))?.focus?.();
  }, []);

  const onKeyDown = (event) => {
    if (event.key === "Escape" && !busy) { onClose(); return; }
    if (event.key !== "Tab") return;
    const focusable = [...dialogRef.current.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled])')];
    const first = focusable[0]; const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };

  return <div className="dialog-backdrop" onMouseDown={(event) => event.target === event.currentTarget && !busy && onClose()}>
    <section ref={dialogRef} className="dialog sales-payment-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} onKeyDown={onKeyDown}>
      <h2 id={titleId} className="dialog__title">Registrar pago - Oferta #{quote.id}</h2>
      <p>Importe total recibido: <strong>{amount(quote.totalAmount)}</strong>. Al confirmar, se acepta la cotizacion y se finaliza la venta. No se permiten abonos ni se genera comprobante.</p>
      <form onSubmit={onSubmit}>
        <Field label="Metodo de pago" htmlFor={`payment-method-${quote.id}`} required><select id={`payment-method-${quote.id}`} className="input" value={confirmation.method} onChange={(event) => setConfirmation({ ...confirmation, method: event.target.value })} disabled={busy}>{methods.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></Field>
        <Field label="Referencia de transaccion (opcional)" htmlFor={`payment-reference-${quote.id}`}><input id={`payment-reference-${quote.id}`} className="input" maxLength={100} value={confirmation.transaction_reference} onChange={(event) => setConfirmation({ ...confirmation, transaction_reference: event.target.value })} disabled={busy} /></Field>
        <Field label="Notas (opcional)" htmlFor={`payment-notes-${quote.id}`}><textarea id={`payment-notes-${quote.id}`} className="input textarea" maxLength={1000} value={confirmation.notes} onChange={(event) => setConfirmation({ ...confirmation, notes: event.target.value })} disabled={busy} /></Field>
        {error && <p className="dialog__error" role="alert">{error}</p>}
        <div className="dialog__actions"><button ref={cancelRef} className="btn" type="button" onClick={onClose} disabled={busy}>Cancelar</button><button className="btn btn--primary" type="submit" disabled={busy}>{busy ? "Registrando..." : "Registrar pago y finalizar venta"}</button></div>
      </form>
    </section>
  </div>;
}
