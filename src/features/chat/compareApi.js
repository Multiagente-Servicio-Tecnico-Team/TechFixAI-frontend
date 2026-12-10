import { resolveApiBaseUrl } from "../../shared/api/baseUrl.js";
import { sessionAwareFetch } from "../../shared/api/sessionExpiry.js";
import { ChatError } from "./chatApi.js";

const MESSAGES = {
  unconfigured: "El servicio de comparación no está configurado en este entorno.",
  unavailable: "No se pudo completar la comparación. Inténtalo de nuevo.",
  session: "Tu sesión terminó. Inicia sesión otra vez para continuar.",
  forbidden: "Solo una cuenta ADMIN puede comparar las arquitecturas.",
  invalid: "Escribe un mensaje de hasta 2000 caracteres.",
  busy: "Ya tienes una comparación en curso. Espera a que termine.",
};

function errorFor(status, data) {
  if (status === 401) return new ChatError(MESSAGES.session, { status, code: "session_required" });
  if (status === 403) return new ChatError(MESSAGES.forbidden, { status, code: "forbidden" });
  if (status === 422) return new ChatError(MESSAGES.invalid, { status, code: "invalid" });
  if (status === 429) return new ChatError(MESSAGES.busy, { status, code: data?.code || "comparison_busy" });
  return new ChatError(MESSAGES.unavailable, { status, code: data?.code || "unavailable" });
}

/** Separa los eventos SSE completos (`data: {...}` + línea en blanco) del resto aún incompleto. */
export function parseSse(buffer) {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const rest = blocks.pop() ?? "";
  const events = [];
  for (const block of blocks) {
    const data = block.split("\n").filter((line) => line.startsWith("data:")).map((line) => line.slice(5).trimStart()).join("\n");
    if (!data) continue;
    try { events.push(JSON.parse(data)); } catch { /* bloque dañado: se ignora */ }
  }
  return { events, rest };
}

const isAbort = (error) => error?.name === "AbortError";

export function createCompareApi({ baseUrl = "", fetchImpl } = {}) {
  const base = String(baseUrl).trim().replace(/\/+$/, "");
  const doFetch = sessionAwareFetch(fetchImpl);

  return {
    mode: base ? "api" : "unconfigured",
    /** Envía el mensaje y llama a `onEvent` con cada evento en cuanto llega. */
    async stream({ message, signal, onEvent }) {
      if (!base) throw new ChatError(MESSAGES.unconfigured, { code: "unconfigured" });
      let response;
      try {
        response = await doFetch(`${base}/api/admin/chat/compare/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
          body: JSON.stringify({ message }),
          credentials: "include",
          signal,
        });
      } catch (error) {
        if (isAbort(error)) return;
        throw new ChatError(MESSAGES.unavailable, { code: "network" });
      }
      if (!response.ok) {
        let data = null;
        try { data = await response.json(); } catch { data = null; }
        throw errorFor(response.status, data);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const parsed = parseSse(buffer);
          buffer = parsed.rest;
          parsed.events.forEach(onEvent);
        }
      } catch (error) {
        if (isAbort(error)) return;
        throw new ChatError(MESSAGES.unavailable, { code: "stream" });
      }
    },
  };
}

export const compareApi = createCompareApi({
  baseUrl: resolveApiBaseUrl(
    import.meta.env?.VITE_API_URL ?? "",
    "/backend",
    import.meta.env?.PROD === true,
  ),
});
