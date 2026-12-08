import { describe, expect, it, vi } from "vitest";
import { createIdentityLookupApi } from "../../src/shared/api/identityLookup.js";

const response = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

describe("identity lookup API", () => {
  it("sends authenticated DNI lookup to the backend proxy", async () => {
    const dto = { document_type: "DNI", document_number: "46027897", display_name: "ROXANA DELGADO" };
    const fetchImpl = vi.fn().mockResolvedValue(response(200, dto));
    const api = createIdentityLookupApi({ baseUrl: "https://api.test", fetchImpl });
    await expect(api.lookup({ document_type: "DNI", document_number: "46027897" })).resolves.toEqual(dto);
    expect(fetchImpl.mock.calls[0][0]).toContain("/api/admin/identity-lookup?");
    expect(fetchImpl.mock.calls[0][0]).toContain("document_type=DNI");
    expect(fetchImpl.mock.calls[0][1].credentials).toBe("include");
  });

  it("rejects malformed identifiers without calling the server", async () => {
    const fetchImpl = vi.fn();
    const api = createIdentityLookupApi({ baseUrl: "https://api.test", fetchImpl });
    await expect(api.lookup({ document_type: "DNI", document_number: "123AB" }))
      .rejects.toMatchObject({ status: 422 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("uses the backend error message when the provider cannot find the document", async () => {
    const fetchImpl = vi.fn().mockResolvedValue(response(404, { detail: "No se encontraron datos para ese documento." }));
    const api = createIdentityLookupApi({ baseUrl: "https://api.test", fetchImpl });
    await expect(api.lookup({ document_type: "RUC", document_number: "20601030013" }))
      .rejects.toMatchObject({ status: 404, message: "No se encontraron datos para ese documento." });
  });
});
