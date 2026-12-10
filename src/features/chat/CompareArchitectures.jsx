import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Bot, Database, Network, Play, Square, Trophy, Wrench } from "lucide-react";
import { FormAlert } from "../../shared/ui/FormAlert.jsx";
import {
  applyEvent, formatMs, initialComparison, PATTERNS, startComparison, STATUS_LABELS, stopComparison, summaryRows,
} from "../../domain/comparison.js";
import { compareApi as defaultApi } from "./compareApi.js";

const EXAMPLE = "Hola, mi laptop se apaga sola cuando juego. ¿Qué puede ser?";
const STATUS_STAMP = { ok: "stamp--ok", error: "stamp--danger", timeout: "stamp--warn", cancelled: "stamp--warn", running: "stamp--info", idle: "" };
const STEP_ICON = { node: Network, llm: Bot, tool_call: Wrench, tool_result: Database };
const STEP_KIND = { node: "Agente", llm: "Modelo", tool_call: "Herramienta", tool_result: "Resultado" };

function Step({ step }) {
  const Icon = STEP_ICON[step.kind] || Network;
  return (
    <li className={`compare-step compare-step--${step.kind}${step.simulated ? " is-simulated" : ""}${step.ok ? "" : " is-error"}`}>
      <span className="compare-step__time">{formatMs(step.t)}</span>
      <span className="compare-step__icon" aria-hidden="true"><Icon size={14} /></span>
      <span className="compare-step__body">
        <span className="compare-step__kind">{STEP_KIND[step.kind] || step.kind}</span>
        <strong>{step.title}</strong>
        {step.detail && <span className="compare-step__detail">{step.detail}</span>}
        {step.simulated && <span className="compare-step__badge">Simulado · no se guarda</span>}
      </span>
    </li>
  );
}

function Column({ column, elapsed, winners }) {
  const finishedMs = column.metrics?.total_ms;
  const clock = finishedMs ?? (column.status === "running" ? elapsed : null);
  const isFastest = winners?.fastest === column.id;
  const isFewest = winners?.fewest_steps === column.id;
  const headingId = `compare-col-${column.id}`;
  return (
    <section className={`jobtag compare-col${isFastest ? " is-winner" : ""}`} aria-labelledby={headingId}>
      <header className="compare-col__head">
        <h2 id={headingId} className="compare-col__title">{column.name}</h2>
        <span className={`stamp ${STATUS_STAMP[column.status] || ""}`}>{STATUS_LABELS[column.status] || column.status}</span>
      </header>
      <p className="compare-col__clock" aria-label={`Tiempo de ${column.name}`}>{formatMs(clock)}</p>
      {(isFastest || isFewest) && (
        <p className="compare-col__awards">
          {isFastest && <span><Trophy size={13} aria-hidden="true" /> Más rápida</span>}
          {isFewest && <span><Trophy size={13} aria-hidden="true" /> Menos pasos</span>}
        </p>
      )}
      <ol className="compare-timeline" aria-live="polite" aria-label={`Pasos de ${column.name}`}>
        {column.steps.map((step) => <Step key={step.id} step={step} />)}
        {column.status === "running" && <li className="compare-step compare-step--wait">Esperando el siguiente paso…</li>}
        {column.status === "idle" && <li className="compare-step compare-step--wait">Escribe un mensaje y pulsa Comparar.</li>}
      </ol>
      {column.error && <p className="form-alert" role="alert">{column.error}</p>}
      {column.reply !== null && (
        <div className="compare-col__reply">
          <p className="kicker">Respuesta final</p>
          {column.reply.split("\n").filter(Boolean).map((line, index) => <p key={index}>{line}</p>)}
          {column.quote && (
            <p className="small muted">Cotización propuesta: S/ {column.quote.total} (simulada, no se guarda)</p>
          )}
          {column.ticket && <p className="small muted">Ticket {column.ticket.code} (simulado, no se guarda)</p>}
        </div>
      )}
    </section>
  );
}

function SummaryTable({ state }) {
  const rows = summaryRows(state);
  const { fastest, fewest_steps: fewest } = state.winners || {};
  return (
    <section className="jobtag compare-summary" aria-labelledby="compare-summary-title">
      <h2 id="compare-summary-title" className="subtitle">Resumen de la comparación</h2>
      <div className="table-scroll">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Arquitectura</th>
              <th scope="col">Estado</th>
              <th scope="col">Tiempo total</th>
              <th scope="col">Primer paso</th>
              <th scope="col">Pasos (agentes)</th>
              <th scope="col">Consultas al modelo</th>
              <th scope="col">Herramientas</th>
              <th scope="col">Escrituras simuladas</th>
              <th scope="col">Tokens (entrada → salida)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className={row.id === fastest ? "is-winner" : undefined}>
                <th scope="row">{row.name}</th>
                <td>{STATUS_LABELS[row.status] || row.status}</td>
                <td className={row.id === fastest ? "compare-best" : undefined}>{formatMs(row.totalMs)}{row.id === fastest ? " · más rápida" : ""}</td>
                <td>{formatMs(row.firstEventMs)}</td>
                <td className={row.id === fewest ? "compare-best" : undefined}>{row.steps}{row.id === fewest ? " · menos pasos" : ""}</td>
                <td>{row.llmCalls}</td>
                <td>{row.toolCalls}</td>
                <td>{row.simulatedWrites}</td>
                <td>{row.inputTokens} → {row.outputTokens}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small muted">Las tres arquitecturas corren a la vez y comparten la cuota del modelo, así que los tiempos incluyen esa competencia. Ninguna escritura se guarda: tickets y cotizaciones se deshacen al terminar.</p>
    </section>
  );
}

export default function CompareArchitectures({ api = defaultApi }) {
  const [message, setMessage] = useState(EXAMPLE);
  const [state, setState] = useState(() => initialComparison());
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const controller = useRef(null);
  const startedAt = useRef(0);
  const running = state.status === "running";

  useEffect(() => {
    if (!running) return undefined;
    const timer = setInterval(() => setElapsed(performance.now() - startedAt.current), 100);
    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => () => controller.current?.abort(), []);

  async function submit(event) {
    event.preventDefault();
    const text = message.trim();
    if (!text || running) return;
    setError("");
    setState(startComparison());
    startedAt.current = performance.now();
    setElapsed(0);
    const abort = new AbortController();
    controller.current = abort;
    try {
      await api.stream({ message: text, signal: abort.signal, onEvent: (item) => setState((current) => applyEvent(current, item)) });
    } catch (err) {
      setError(err?.message || "No se pudo completar la comparación.");
    } finally {
      controller.current = null;
      setState((current) => (current.status === "running" ? stopComparison(current) : current));
    }
  }

  function stop() {
    controller.current?.abort();
    setState((current) => stopComparison(current));
  }

  return (
    <div className="page compare-page">
      <div className="page-head">
        <div>
          <p className="kicker">ASISTENTE · COMPARACIÓN EN VIVO</p>
          <h1 className="title">Comparar arquitecturas</h1>
          <p className="muted">El mismo mensaje se envía a la vez a las tres arquitecturas de agentes. Cada columna muestra en tiempo real qué agente actúa, qué decide, qué consulta y cuánto tarda. Es una simulación: nada se guarda en la base.</p>
        </div>
        <Link to="/taller/asistente" className="btn btn--sm"><ArrowLeft size={14} aria-hidden="true" /> Volver al asistente</Link>
      </div>

      <form className="jobtag compare-form" onSubmit={submit} aria-busy={running}>
        <label htmlFor="compare-message" className="compare-form__label">Mensaje del cliente</label>
        <textarea
          id="compare-message"
          className="input compare-form__input"
          rows={2}
          maxLength={2000}
          value={message}
          disabled={running}
          onChange={(e) => setMessage(e.target.value)}
        />
        <div className="btn-row">
          <button type="submit" className="btn btn--primary" disabled={running || !message.trim()}>
            <Play size={15} aria-hidden="true" /> {running ? "Comparando…" : "Comparar"}
          </button>
          {running && <button type="button" className="btn" onClick={stop}><Square size={14} aria-hidden="true" /> Detener</button>}
          {running && <span className="small muted" role="status">Tiempo transcurrido: {formatMs(elapsed)}</span>}
        </div>
        {error && <FormAlert>{error}</FormAlert>}
      </form>

      <div className="compare-grid">
        {PATTERNS.map((pattern) => (
          <Column key={pattern.id} column={state.columns[pattern.id]} elapsed={elapsed} winners={state.winners} />
        ))}
      </div>

      {state.status === "done" && <SummaryTable state={state} />}
    </div>
  );
}
