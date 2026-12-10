import { describe, expect, it } from "vitest";
import { applyEvent, formatMs, startComparison, stopComparison, summaryRows } from "../../src/domain/comparison.js";
import { parseSse } from "../../src/features/chat/compareApi.js";

const run = (events) => events.reduce(applyEvent, startComparison());

describe("estado de la comparación de arquitecturas", () => {
  it("agrega cada paso a la columna de su patrón y guarda la respuesta y las métricas", () => {
    const state = run([
      { pattern: "orchestrator", type: "start", t_ms: 0, seq: 1 },
      { pattern: "orchestrator", type: "node", node: "technical_support_agent", path: [], decision: { diagnosis_type: "HARDWARE" }, t_ms: 900, seq: 2 },
      { pattern: "orchestrator", type: "tool_call", tool: "create_ticket", simulated: true, summary: "customer_id=7", t_ms: 950, seq: 3 },
      { pattern: "orchestrator", type: "llm", node: "orchestrator_supervisor", tokens: { input: 1100, output: 200 }, duration_ms: 800, t_ms: 1000, seq: 4 },
      { pattern: "orchestrator", type: "final", reply: "Línea 1\nLínea 2", ticket: { code: "TCK-1", status: "IN_DIAGNOSIS" }, t_ms: 1200, seq: 5 },
      { pattern: "orchestrator", type: "metrics", metrics: { status: "ok", total_ms: 1210, steps: 1, llm_calls: 1, tool_calls: 1 }, t_ms: 1210, seq: 6 },
    ]);
    const column = state.columns.orchestrator;

    expect(column.steps.map((s) => s.kind)).toEqual(["node", "tool_call", "llm"]);
    expect(column.steps[0].title).toBe("Soporte técnico");
    expect(column.steps[0].detail).toBe("diagnosis_type: HARDWARE");
    expect(column.steps[1].simulated).toBe(true);
    expect(column.steps[2].detail).toContain("1100 → 200 tokens");
    expect(column.reply).toBe("Línea 1\nLínea 2");
    expect(column.status).toBe("ok");
    expect(state.columns.hierarchical.status).toBe("running");
  });

  it("marca errores y tiempos agotados sin afectar a las otras columnas", () => {
    const state = run([
      { pattern: "hierarchical", type: "error", summary: "timeout", t_ms: 60000, seq: 1 },
      { pattern: "decentralized", type: "error", summary: "llm", t_ms: 300, seq: 2 },
    ]);
    expect(state.columns.hierarchical.status).toBe("timeout");
    expect(state.columns.decentralized.error).toBe("El modelo no respondió.");
    expect(state.columns.orchestrator.status).toBe("running");
  });

  it("al terminar guarda los ganadores y arma la tabla resumen", () => {
    const state = run([
      { pattern: "hierarchical", type: "metrics", metrics: { status: "ok", total_ms: 9000, steps: 8, input_tokens: 10, output_tokens: 5 } },
      { pattern: "orchestrator", type: "metrics", metrics: { status: "ok", total_ms: 3000, steps: 13 } },
      { pattern: "decentralized", type: "metrics", metrics: { status: "ok", total_ms: 4000, steps: 7 } },
      { type: "done", pattern: null, winners: { fastest: "orchestrator", fewest_steps: "decentralized" } },
    ]);
    expect(state.status).toBe("done");
    expect(state.winners).toEqual({ fastest: "orchestrator", fewest_steps: "decentralized" });
    const rows = summaryRows(state);
    expect(rows.map((r) => r.id)).toEqual(["hierarchical", "orchestrator", "decentralized"]);
    expect(rows[0]).toMatchObject({ totalMs: 9000, steps: 8, inputTokens: 10, outputTokens: 5 });
  });

  it("detener marca como detenidas solo las columnas que seguían en curso", () => {
    const state = stopComparison(run([{ pattern: "orchestrator", type: "metrics", metrics: { status: "ok", total_ms: 1 } }]));
    expect(state.columns.orchestrator.status).toBe("ok");
    expect(state.columns.hierarchical.status).toBe("cancelled");
  });

  it("formatea milisegundos y segundos", () => {
    expect(formatMs(850)).toBe("850 ms");
    expect(formatMs(3608)).toBe("3,6 s");
    expect(formatMs(null)).toBe("—");
  });
});

describe("lectura del stream SSE", () => {
  it("devuelve los eventos completos y conserva el resto incompleto", () => {
    const { events, rest } = parseSse('event: start\ndata: {"type":"start","pattern":"a"}\n\n: comentario\n\nevent: node\ndata: {"type":"no');
    expect(events).toEqual([{ type: "start", pattern: "a" }]);
    expect(rest).toBe('event: node\ndata: {"type":"no');
  });
});
