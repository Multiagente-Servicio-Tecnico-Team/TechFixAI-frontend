/**
 * Estado de la pantalla «Comparar arquitecturas» a partir de los eventos del backend.
 * Puro (sin React): cada evento SSE actualiza la columna de su patrón.
 */
export const PATTERNS = [
  { id: "hierarchical", name: "Jerárquico" },
  { id: "orchestrator", name: "Orquestador" },
  { id: "decentralized", name: "Descentralizado" },
];

export const STATUS_LABELS = {
  idle: "En espera",
  running: "Razonando…",
  ok: "Terminó",
  error: "Error",
  timeout: "Tiempo agotado",
  cancelled: "Detenido",
};

const ERROR_LABELS = {
  llm: "El modelo no respondió.",
  database: "La base de datos no está disponible.",
  pattern: "La arquitectura no pudo completar la consulta.",
  timeout: "Superó el tiempo límite.",
};

const AGENT_LABELS = {
  customer_care_supervisor: "Supervisor de atención",
  orchestrator_supervisor: "Supervisor orquestador",
  technical_team_supervisor: "Supervisor técnico",
  commercial_team_supervisor: "Supervisor comercial",
  operations_team_supervisor: "Supervisor de operaciones",
  reception_agent: "Recepción",
  knowledge_retrieval: "Búsqueda en la base de conocimiento",
  technical_support_agent: "Soporte técnico",
  software_support_agent: "Soporte de software",
  faq_agent: "Preguntas frecuentes",
  warehouse_agent: "Almacén",
  sales_agent: "Ventas",
  billing_agent: "Facturación",
  logistics_agent: "Logística",
  warranty_agent: "Garantías",
  refund_agent: "Reembolsos",
  persist_diagnosis: "Registro del diagnóstico",
  quote_suggestion_response: "Propuesta de cotización",
  out_of_scope_agent: "Fuera de alcance",
};

export function agentLabel(id) {
  if (!id) return "";
  return AGENT_LABELS[id] || String(id).replace(/_/g, " ");
}

export function formatMs(ms) {
  if (ms === null || ms === undefined) return "—";
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1).replace(".", ",")} s`;
}

function emptyColumn(pattern) {
  return { id: pattern.id, name: pattern.name, status: "idle", steps: [], reply: null, quote: null, ticket: null, error: null, metrics: null, lastMs: 0 };
}

export function initialComparison(patterns = PATTERNS) {
  return { status: "idle", winners: null, columns: Object.fromEntries(patterns.map((p) => [p.id, emptyColumn(p)])) };
}

export function startComparison(patterns = PATTERNS) {
  const state = initialComparison(patterns);
  for (const column of Object.values(state.columns)) column.status = "running";
  return { ...state, status: "running" };
}

/** Marca como detenidas las columnas que no terminaron (el usuario detuvo o se cortó la conexión). */
export function stopComparison(state) {
  const columns = Object.fromEntries(Object.entries(state.columns).map(([id, column]) => [
    id, column.status === "running" ? { ...column, status: "cancelled" } : column,
  ]));
  return { ...state, status: state.status === "done" ? "done" : "stopped", columns };
}

function describeStep(event) {
  switch (event.type) {
    case "node": {
      const where = [...(event.path || []).map(agentLabel), agentLabel(event.node)].join(" › ");
      const decision = Object.entries(event.decision || {}).map(([key, value]) => `${key}: ${value}`).join(" · ");
      return { title: where, detail: decision };
    }
    case "llm": {
      const parts = [event.node ? `desde ${agentLabel(event.node)}` : null, event.duration_ms != null ? formatMs(event.duration_ms) : null,
        event.tokens ? `${event.tokens.input} → ${event.tokens.output} tokens` : null].filter(Boolean);
      return { title: event.ok === false ? "El modelo falló" : "Consulta al modelo", detail: parts.join(" · ") };
    }
    case "tool_call":
      return { title: `Herramienta: ${event.tool}`, detail: event.summary || "" };
    case "tool_result":
      return { title: `Resultado: ${event.tool}`, detail: event.summary || "" };
    default:
      return { title: event.type, detail: event.summary || "" };
  }
}

export function applyEvent(state, event) {
  if (!event || typeof event !== "object") return state;
  if (event.type === "done") {
    return { ...state, status: "done", winners: event.winners || null };
  }
  const column = state.columns[event.pattern];
  if (!column) return state;
  const next = { ...column, lastMs: event.t_ms ?? column.lastMs };
  switch (event.type) {
    case "start":
      next.status = "running";
      break;
    case "node":
    case "llm":
    case "tool_call":
    case "tool_result":
      next.steps = [...column.steps, {
        id: event.seq ?? column.steps.length + 1,
        kind: event.type,
        t: event.t_ms ?? null,
        simulated: Boolean(event.simulated),
        ok: event.ok !== false,
        ...describeStep(event),
      }];
      break;
    case "final":
      next.reply = event.reply || "";
      next.quote = event.quote || null;
      next.ticket = event.ticket || null;
      break;
    case "error":
      next.error = ERROR_LABELS[event.summary] || ERROR_LABELS.pattern;
      next.status = event.summary === "timeout" ? "timeout" : "error";
      break;
    case "metrics":
      next.metrics = event.metrics || null;
      next.status = event.metrics?.status || next.status;
      break;
    default:
      return state;
  }
  return { ...state, columns: { ...state.columns, [event.pattern]: next } };
}

/** Filas de la tabla resumen, en el orden de las columnas. */
export function summaryRows(state, patterns = PATTERNS) {
  return patterns.map(({ id }) => {
    const column = state.columns[id];
    const m = column?.metrics || {};
    return {
      id,
      name: column?.name || id,
      status: column?.status || "idle",
      totalMs: m.total_ms ?? null,
      firstEventMs: m.first_event_ms ?? null,
      finalMs: m.final_ms ?? null,
      steps: m.steps ?? column?.steps.filter((s) => s.kind === "node").length ?? 0,
      llmCalls: m.llm_calls ?? 0,
      toolCalls: m.tool_calls ?? 0,
      simulatedWrites: m.simulated_writes ?? 0,
      inputTokens: m.input_tokens ?? 0,
      outputTokens: m.output_tokens ?? 0,
    };
  });
}
