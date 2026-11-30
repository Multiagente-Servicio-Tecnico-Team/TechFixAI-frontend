const EVENT_LABELS = {
  CREATED: "Registro creado",
  UPDATED: "Datos actualizados",
  STATUS_CHANGED: "Estado actualizado",
  CANCELLED: "Registro cancelado",
  QUOTE_CREATED: "Cotización registrada",
  PAYMENT_STATUS_CHANGED: "Estado de pago actualizado",
  RECEIPT_CONFIRMED: "Recepción confirmada",
  ISSUED: "Orden emitida",
  ENTRY_CREATED: "Asiento registrado",
  ENTRY_REVERSED: "Asiento revertido",
  REVERSAL_CREATED: "Asiento compensatorio creado",
  PERIOD_CLOSED: "Periodo cerrado",
  PERIOD_REOPENED: "Periodo reabierto",
  DEFAULT_SET: "Plan predeterminado actualizado",
  DEFAULT_REMOVED: "Plan predeterminado actualizado",
};

export function auditEventLabel(eventType) {
  return EVENT_LABELS[eventType] ?? "Actividad registrada";
}

export function auditActorLabel(event) {
  return event?.actor_name || event?.actor?.display_name || "Personal del taller";
}

export function auditDateLabel(value) {
  if (!value) return "Fecha no disponible";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Fecha no disponible" : date.toLocaleString("es-PE");
}
