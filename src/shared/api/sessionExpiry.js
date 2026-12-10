import { SESSION_EXPIRED_EVENT } from "../../domain/sessionEvents.js";

/** Clears the stale browser session when a protected API rejects its cookie. */
export function sessionAwareFetch(fetchImpl = (...args) => globalThis.fetch(...args)) {
  return async (...args) => {
    const response = await fetchImpl(...args);
    if (response.status === 401 && typeof window !== "undefined") {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    return response;
  };
}

export { SESSION_EXPIRED_EVENT };
