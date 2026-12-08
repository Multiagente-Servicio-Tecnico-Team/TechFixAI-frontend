import { resolveApiBaseUrl } from "./baseUrl.js";
import { sessionAwareFetch } from "./sessionExpiry.js";

export class IdentityLookupError extends Error {
  constructor(message, { status = 0, code = "unavailable" } = {}) {
    super(message);
    this.name = "IdentityLookupError";
    this.status = status;
    this.code = code;
  }
}

const messages = {
  401: "Tu sesión terminó. Inicia sesión otra vez.",
  403: "Solo ADMIN puede consultar documentos.",
  404: "No se encontraron datos para ese documento.",
  422: "Ingresa un DNI de 8 dígitos o un RUC de 11 dígitos.",
  503: "La consulta no está disponible. Puedes completar los datos manualmente.",
  504: "La consulta demoró demasiado. Inténtalo de nuevo.",
  0: "No se pudo consultar el documento. Puedes completar los datos manualmente.",
};

export function createIdentityLookupApi({ baseUrl = "", fetchImpl } = {}) {
  const base = String(baseUrl).trim().replace(/\/+$/, "");
  const doFetch = sessionAwareFetch(fetchImpl);
  return {
    async lookup({ document_type, document_number }) {
      const length = document_type === "DNI" ? 8 : document_type === "RUC" ? 11 : 0;
      if (!length || !new RegExp(`^\\d{${length}}$`).test(String(document_number ?? ""))) {
        throw new IdentityLookupError("Ingresa un DNI de 8 dígitos o un RUC de 11 dígitos.", { status: 422, code: "invalid_document" });
      }
      if (!base) throw new IdentityLookupError("La consulta de documentos no está configurada.", { code: "unconfigured" });
      const query = new URLSearchParams({ document_type, document_number });
      let response;
      try {
        response = await doFetch(`${base}/api/admin/identity-lookup?${query}`, {
          headers: { Accept: "application/json" }, credentials: "include",
        });
      } catch {
        throw new IdentityLookupError(messages[0], { code: "network" });
      }
      let data = null;
      try { data = await response.json(); } catch { data = null; }
      if (!response.ok) {
        const status = response.status;
        const detail = typeof data?.detail === "string" ? data.detail : messages[status] ?? messages[0];
        throw new IdentityLookupError(detail, {
          status,
          code: data?.code ?? (status === 401 ? "session_required" : status === 403 ? "forbidden" : "lookup_failed"),
        });
      }
      if (data?.document_type !== document_type || data?.document_number !== document_number || !data?.display_name) {
        throw new IdentityLookupError(messages[0], { code: "invalid_response" });
      }
      return data;
    },
  };
}

const baseUrl = resolveApiBaseUrl(import.meta.env?.VITE_API_URL ?? "", "/backend", import.meta.env?.PROD === true);
export const identityLookupApi = createIdentityLookupApi({ baseUrl });
