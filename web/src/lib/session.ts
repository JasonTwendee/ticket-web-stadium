const PREFIX = "ticketing.";

export const KEYS = {
  sid: `${PREFIX}sid`,
  admissionToken: `${PREFIX}admissionToken`,
  buyerToken: `${PREFIX}buyerToken`,
  idempotencyKey: `${PREFIX}idempotencyKey`,
  eventId: `${PREFIX}eventId`,
  staffToken: `${PREFIX}staffToken`,
  customerToken: `${PREFIX}customerToken`,
  customerEmail: `${PREFIX}customerEmail`,
  staffRole: `${PREFIX}staffRole`,
  gate: `${PREFIX}gate`,
  deviceId: `${PREFIX}deviceId`,
  orderId: `${PREFIX}orderId`,
  viewToken: `${PREFIX}viewToken`,
  viewTokenOrderId: `${PREFIX}viewTokenOrderId`,
} as const;

export function readSession(key: string): string | null {
  if (typeof window === "undefined") return null;
  return window.sessionStorage.getItem(key);
}

export function writeSession(key: string, value: string): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(key, value);
}

export function removeSession(key: string): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(key);
}

export function clearBuyerSession(): void {
  removeSession(KEYS.admissionToken);
  removeSession(KEYS.buyerToken);
  removeSession(KEYS.idempotencyKey);
}

export function ensureDeviceId(): string {
  const existing = readSession(KEYS.deviceId);
  if (existing) return existing;
  const id =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `dev-${Date.now()}`;
  writeSession(KEYS.deviceId, id);
  return id;
}
