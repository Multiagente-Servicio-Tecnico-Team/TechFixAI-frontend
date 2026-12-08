import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { RotateCcw, Search } from "lucide-react";
import { Field } from "../../shared/ui/ui.jsx";
import { formatPEN, parseMoney } from "../../domain/money.js";
import { commerceApi as defaultApi } from "./commerceApi.js";
import SalesPaymentDialog from "./SalesPaymentDialog.jsx";
import { localDateInputValue, MAX_FILTER_DATE } from "../../domain/validation.js";

const amount = (value) => value == null ? "Importe no disponible" : formatPEN(parseMoney(value));

export default function AdminCommerce({ api = defaultApi }) {
  const [quotes, setQuotes] = useState([]);
  const [orders, setOrders] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeQuote, setActiveQuote] = useState(null);
  const [paymentError, setPaymentError] = useState("");
  const [confirmation, setConfirmation] = useState({ method: "CASH", transaction_reference: "", notes: "" });
  const [filterDraft, setFilterDraft] = useState({ search: "", status: "", fromDate: "", toDate: "" });
  const [filters, setFilters] = useState({ search: "", status: "", fromDate: "", toDate: "" });
  const [filterError, setFilterError] = useState("");
  const [working, setWorking] = useState(false);
  const paymentKeys = useRef(new Map());

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const [nextQuotes, nextOrders, nextPayments] = await Promise.all([
        api.listAdminSalesQuotes({ ...filters, limit: 200 }), api.listAdminSalesOrders(), api.listAdminPayments(),
      ]);
      setQuotes(nextQuotes); setOrders(nextOrders); setPayments(nextPayments);
    } catch (e) { setError(e.message || "No se pudo cargar el área comercial."); }
    finally { setLoading(false); }
  }, [api, filters]);
  useEffect(() => { load(); }, [load]);

  const confirmPayment = async (event) => {
    event.preventDefault();
    if (!activeQuote) return;
    const idempotencyKey = paymentKeys.current.get(activeQuote.id) ?? globalThis.crypto?.randomUUID?.() ?? `payment-${activeQuote.id}-${Date.now()}`;
    paymentKeys.current.set(activeQuote.id, idempotencyKey); setWorking(true); setError("");
    try {
      const order = await api.confirmAdminPayment(activeQuote.id, {
        method: confirmation.method,
        transaction_reference: confirmation.transaction_reference.trim() || null,
        notes: confirmation.notes.trim() || null,
      }, { idempotencyKey });
      setOrders((current) => [order, ...current.filter((item) => item.id !== order.id)]);
      paymentKeys.current.delete(activeQuote.id); setActiveQuote(null); setPaymentError(""); setConfirmation({ method: "CASH", transaction_reference: "", notes: "" });
      await load();
    } catch (e) { setPaymentError(e.message || "No se pudo registrar el pago."); }
    finally { setWorking(false); }
  };

  const cancel = async (quote) => {
    setWorking(true); setError("");
    try {
      const updated = await api.cancelAdminSalesQuote(quote.id, "Cancelada por ADMIN.");
      setQuotes((current) => current.map((item) => item.id === quote.id ? updated : item));
    } catch (e) { setError(e.message || "No se pudo cancelar la cotización."); }
    finally { setWorking(false); }
  };
  const quoteCounts = useMemo(() => ({
    total: quotes.length,
    pending: quotes.filter((quote) => quote.status === "PENDING").length,
    payment: quotes.filter((quote) => quote.status === "ACCEPTED" && quote.paymentStatus === "PENDING").length,
    paid: quotes.filter((quote) => quote.paymentStatus === "COMPLETED").length,
  }), [quotes]);
  return <div className="page commerce-page">
    <div className="page-head"><div><p className="kicker">Administración</p><h1 className="title">Ventas y pagos</h1></div><Link className="btn btn--primary" to="/taller/ventas/nueva">Nueva cotizacion de venta</Link></div>
    <p className="muted">Crea la cotización y registra el pago total cuando el cliente confirme la compra. Al registrar el cobro, se acepta la cotización y se registra la venta. El comprobante aún no se genera.</p>
    {error && <div className="retry"><p role="alert">{error}</p><button className="btn btn--sm" type="button" onClick={load}><RotateCcw size={14} aria-hidden="true" /> Actualizar</button></div>}
    {loading ? <p className="empty" role="status">Cargando operaciones comerciales…</p> : <>
      <section className="commerce-section" aria-labelledby="admin-quotes-heading"><h2 id="admin-quotes-heading" className="subtitle">Cotizaciones de venta</h2>
        <form className="commerce-form grid-2" onSubmit={(event) => { event.preventDefault(); if (filterDraft.fromDate && filterDraft.toDate && filterDraft.fromDate > filterDraft.toDate) { setFilterError("La fecha inicial no puede ser posterior a la fecha final."); return; } setFilterError(""); setFilters(filterDraft); }}>
          <Field label="Buscar cliente o número de oferta" htmlFor="sales-filter-search"><input id="sales-filter-search" className="input" maxLength={200} value={filterDraft.search} onChange={(event) => setFilterDraft({ ...filterDraft, search: event.target.value })} placeholder="Nombre del cliente o número" /></Field>
          <Field label="Estado" htmlFor="sales-filter-status"><select id="sales-filter-status" className="input" value={filterDraft.status} onChange={(event) => setFilterDraft({ ...filterDraft, status: event.target.value })}><option value="">Todos</option><option value="PENDING">Pendiente</option><option value="ACCEPTED">Aceptada</option><option value="EXPIRED">Vencida</option><option value="CANCELLED">Cancelada</option><option value="REJECTED">Rechazada</option></select></Field>
          <Field label="Desde" htmlFor="sales-filter-from"><input id="sales-filter-from" className="input" type="date" min={MAX_FILTER_DATE} max={filterDraft.toDate || localDateInputValue()} value={filterDraft.fromDate} onChange={(event) => setFilterDraft({ ...filterDraft, fromDate: event.target.value })} /></Field>
          <Field label="Hasta" htmlFor="sales-filter-to"><input id="sales-filter-to" className="input" type="date" min={filterDraft.fromDate || MAX_FILTER_DATE} max={localDateInputValue()} value={filterDraft.toDate} onChange={(event) => setFilterDraft({ ...filterDraft, toDate: event.target.value })} /></Field>
          {filterError && <p className="field__error" role="alert">{filterError}</p>}
          <div className="btn-row"><button className="btn btn--primary" type="submit"><Search size={15} aria-hidden="true" /> Buscar</button><button className="btn" type="button" onClick={() => { const empty = { search: "", status: "", fromDate: "", toDate: "" }; setFilterDraft(empty); setFilters(empty); setFilterError(""); }}>Limpiar</button></div>
        </form>
        <div className="commerce-statuses" aria-label="Resumen de cotizaciones"><span>Resultados listados: {quoteCounts.total}</span><span>Pendientes de pago: {quoteCounts.pending + quoteCounts.payment}</span><span>Pagadas: {quoteCounts.paid}</span></div>
        {quotes.length ? <div className="commerce-grid">{quotes.map((quote) => <article className="jobtag commerce-card" key={quote.id}>
          <div className="commerce-card__head"><div><p className="kicker">Oferta #{quote.id}</p><h3 className="subtitle">{quote.customer_name || quote.customer?.display_name || `Cliente #${quote.customerId}`}</h3></div><span className="stamp">{quote.statusLabel}</span></div>
          <ul className="commerce-lines">{quote.lines.map((line, index) => <li key={`${line.sparePartId}-${index}`}><span>{line.name} × {line.quantity}</span><span className="mono">{amount(line.subtotal)}</span></li>)}</ul>
          <div className="commerce-card__total"><span>Total</span><strong>{amount(quote.totalAmount)}</strong></div>
          <div className="commerce-statuses"><span>Oferta: {quote.statusLabel}</span>{quote.paymentStatusLabel && <span>Pago: {quote.paymentStatusLabel}</span>}<span>Reserva: {quote.reservationStatusLabel || "No informada"}</span></div>
          <div className="btn-row">
            {(quote.status === "PENDING" || (quote.status === "ACCEPTED" && quote.paymentStatus === "PENDING")) && <button className="btn btn--primary" type="button" disabled={working} onClick={() => { setPaymentError(""); setActiveQuote(quote); }}>Registrar pago</button>}
            {["PENDING", "ACCEPTED"].includes(quote.status) && quote.paymentStatus !== "COMPLETED" && <button className="btn btn--sm" type="button" disabled={working} onClick={() => cancel(quote)}>Cancelar oferta</button>}
          </div>
        </article>)}</div> : <p className="empty">No hay cotizaciones de venta.</p>}
      </section>
      <section className="commerce-section" aria-labelledby="admin-orders-heading"><h2 id="admin-orders-heading" className="subtitle">Ventas confirmadas ({orders.length})</h2>{orders.map((order) => <p className="commerce-row" key={order.id}>Venta #{order.id} · Cotización #{order.quoteId} · {order.statusLabel} · {amount(order.totalAmount)}</p>)}</section>
      <section className="commerce-section" aria-labelledby="admin-payments-heading"><h2 id="admin-payments-heading" className="subtitle">Pagos registrados ({payments.length})</h2>{payments.map((payment) => <p className="commerce-row" key={payment.id}>Pago #{payment.id} · Cotización #{payment.quoteId ?? "—"} · {payment.statusLabel}{payment.paymentMethodLabel ? ` · ${payment.paymentMethodLabel}` : ""} · {amount(payment.amount)}</p>)}</section>
    </>}
    {activeQuote && <SalesPaymentDialog quote={activeQuote} confirmation={confirmation} setConfirmation={setConfirmation} error={paymentError} busy={working} onClose={() => { if (!working) { setActiveQuote(null); setPaymentError(""); } }} onSubmit={confirmPayment} />}
  </div>;
}
