import { describe, expect, it, vi } from "vitest";
import { SESSION_EXPIRED_EVENT, sessionAwareFetch } from "../../src/shared/api/sessionExpiry.js";

describe("sessionAwareFetch", () => {
  it("dispatches the shared expiry event when the API returns 401", async () => {
    const dispatch = vi.spyOn(window, "dispatchEvent");
    const response = { status: 401 };
    const fetch = sessionAwareFetch(vi.fn().mockResolvedValue(response));

    await expect(fetch("/protected")).resolves.toBe(response);

    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(dispatch.mock.calls[0][0].type).toBe(SESSION_EXPIRED_EVENT);
    dispatch.mockRestore();
  });

  it("does not dispatch the expiry event for a successful response", async () => {
    const dispatch = vi.spyOn(window, "dispatchEvent");
    const response = { status: 200 };
    const fetch = sessionAwareFetch(vi.fn().mockResolvedValue(response));

    await expect(fetch("/public")).resolves.toBe(response);

    expect(dispatch).not.toHaveBeenCalled();
    dispatch.mockRestore();
  });
});
