import { digitsInput, EMAIL_RE, isMobilePhone, phoneDigitsLimit, textFieldError } from "../../domain/validation.js";
import { toE164 } from "../../domain/user.js";

const PAGE_SIZE = 50;

export class CustomerResolutionError extends Error {
  constructor(message, field = null) {
    super(message);
    this.name = "CustomerResolutionError";
    this.field = field;
  }
}

async function findCustomerByIdentity(api, documentType, documentNumber) {
  let offset = 0;
  let total = Infinity;
  while (offset < total) {
    const page = await api.list({ search: documentNumber, limit: PAGE_SIZE, offset });
    const found = page.items.find((customer) => customer.document_type === documentType && customer.document_number === documentNumber);
    if (found) return found;
    total = Number(page.total) || 0;
    offset += page.items.length;
    if (!page.items.length) break;
  }
  return null;
}

function validateDraft(draft) {
  const expectedLength = draft.document_type === "DNI" ? 8 : 11;
  const documentNumber = String(draft.document_number ?? "").trim();
  if (!new RegExp(`^\\d{${expectedLength}}$`).test(documentNumber)) {
    throw new CustomerResolutionError(draft.document_type === "DNI" ? "Ingresa un DNI de 8 dígitos." : "Ingresa un RUC de 11 dígitos.", "document_number");
  }

  const name = String(draft.display_name ?? "").trim();
  const nameError = textFieldError(name, { min: 3, max: 100, required: true });
  if (nameError) throw new CustomerResolutionError(nameError, "display_name");
  const phone = digitsInput(draft.phone, phoneDigitsLimit(draft.prefix));
  if (!isMobilePhone(phone, draft.prefix)) {
    throw new CustomerResolutionError("Ingresa un número de teléfono válido para el prefijo seleccionado.", "phone");
  }
  const email = String(draft.email ?? "").trim();
  if (email && (!EMAIL_RE.test(email) || email.length > 50)) {
    throw new CustomerResolutionError("Ingresa un correo electrónico válido (máximo 50 caracteres).", "email");
  }
  return { documentNumber, name, phone: toE164(draft.prefix, phone), email };
}

/** Reuses an exact DNI/RUC match or creates a customer only when none exists. */
export async function resolveCustomerForOperation(api, draft) {
  const expectedLength = draft.document_type === "DNI" ? 8 : 11;
  const documentNumber = String(draft.document_number ?? "").trim();
  if (!new RegExp(`^\\d{${expectedLength}}$`).test(documentNumber)) {
    throw new CustomerResolutionError(draft.document_type === "DNI" ? "Ingresa un DNI de 8 dígitos." : "Ingresa un RUC de 11 dígitos.", "document_number");
  }

  const existing = await findCustomerByIdentity(api, draft.document_type, documentNumber);
  if (existing) {
    if (!existing.active) throw new CustomerResolutionError("Ya existe un cliente con este documento, pero está inactivo. Actívalo desde Clientes antes de usarlo.", "document_number");
    return existing;
  }

  const valid = validateDraft(draft);
  try {
    return await api.create({ display_name: valid.name, phone: valid.phone, email: valid.email || null,
      document_type: draft.document_type, document_number: valid.documentNumber,
      address: draft.document_type === "RUC" ? String(draft.address ?? "").trim() || null : null });
  } catch (error) {
    // If a concurrent request won the unique-document race, reuse its customer.
    if (error.status === 409 || error.status === 422) {
      const concurrent = await findCustomerByIdentity(api, draft.document_type, documentNumber);
      if (concurrent?.active) return concurrent;
    }
    throw error;
  }
}
