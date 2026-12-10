import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MemoryRouter } from "react-router-dom";
import App from "../../src/app/App.jsx";
import CompareArchitectures from "../../src/features/chat/CompareArchitectures.jsx";
import { StoreProvider } from "../../src/state/store.jsx";

const future = { v7_startTransition: true, v7_relativeSplatPath: true };

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

/** API falsa: entrega los eventos uno por uno, como el stream real. */
function fakeApi(events) {
  return {
    mode: "api",
    async stream({ onEvent }) {
      for (const event of events) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        onEvent(event);
      }
    },
  };
}

const EVENTS = [
  { pattern: "hierarchical", type: "start", t_ms: 0, seq: 1 },
  { pattern: "orchestrator", type: "start", t_ms: 0, seq: 2 },
  { pattern: "decentralized", type: "start", t_ms: 0, seq: 3 },
  { pattern: "orchestrator", type: "node", node: "orchestrator_supervisor", path: [], decision: { route: "service" }, t_ms: 500, seq: 4 },
  { pattern: "orchestrator", type: "tool_call", tool: "create_ticket", simulated: true, summary: "customer_id=7", t_ms: 600, seq: 5 },
  { pattern: "orchestrator", type: "final", reply: "Respuesta del orquestador", t_ms: 1200, seq: 6 },
  { pattern: "orchestrator", type: "metrics", metrics: { status: "ok", total_ms: 1200, steps: 1, llm_calls: 1, tool_calls: 1, simulated_writes: 1 }, t_ms: 1200, seq: 7 },
  { pattern: "hierarchical", type: "error", summary: "llm", t_ms: 800, seq: 8 },
  { pattern: "hierarchical", type: "metrics", metrics: { status: "error", total_ms: 800, steps: 0 }, t_ms: 800, seq: 9 },
  { pattern: "decentralized", type: "final", reply: "Respuesta descentralizada", t_ms: 2000, seq: 10 },
  { pattern: "decentralized", type: "metrics", metrics: { status: "ok", total_ms: 2000, steps: 2 }, t_ms: 2000, seq: 11 },
  { type: "done", pattern: null, winners: { fastest: "orchestrator", fewest_steps: "orchestrator" }, seq: 12 },
];

describe("pantalla Comparar arquitecturas", () => {
  it("muestra los pasos de cada arquitectura y al final la tabla con la más rápida", async () => {
    render(<MemoryRouter future={future}><CompareArchitectures api={fakeApi(EVENTS)} /></MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: /comparar/i }));

    const orchestrator = await screen.findByRole("region", { name: "Orquestador" });
    await within(orchestrator).findByText("Respuesta del orquestador");
    expect(within(orchestrator).getByText("Herramienta: create_ticket")).toBeInTheDocument();
    expect(within(orchestrator).getByText("Simulado · no se guarda")).toBeInTheDocument();
    expect(await within(screen.getByRole("region", { name: "Jerárquico" })).findByRole("alert")).toHaveTextContent("El modelo no respondió.");

    const summary = await screen.findByRole("region", { name: "Resumen de la comparación" });
    expect(within(summary).getByText(/1,2 s · más rápida/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: /comparar/i })).toBeEnabled());
  });

  it("no envía un mensaje vacío", () => {
    render(<MemoryRouter future={future}><CompareArchitectures api={fakeApi([])} /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText("Mensaje del cliente"), { target: { value: "   " } });
    expect(screen.getByRole("button", { name: /comparar/i })).toBeDisabled();
  });

  it("un técnico que abre la dirección vuelve a Repuestos", () => {
    sessionStorage.setItem("techfix.session", JSON.stringify({ role: "staff", accountRole: "TECHNICIAN", name: "Técnico", email: "tech@demo.test" }));
    render(<MemoryRouter future={future} initialEntries={["/taller/asistente/comparar"]}><StoreProvider><App /></StoreProvider></MemoryRouter>);
    expect(screen.queryByRole("heading", { name: "Comparar arquitecturas" })).not.toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Solo administradores pueden usar el asistente administrativo.");
  });
});
