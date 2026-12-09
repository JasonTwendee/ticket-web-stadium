import { API_BASE, INTERNAL_API_BASE } from "@/lib/config";
import { ApiError } from "./errors";

type ApiInit = RequestInit & {
  token?: string;
  admission?: string;
  idempotencyKey?: string;
};

async function parseError(response: Response): Promise<ApiError> {
  let code = "INTERNAL";
  let message = "Có lỗi xảy ra, vui lòng thử lại.";
  let details: Record<string, unknown> | undefined;
  try {
    const body = (await response.json()) as {
      error?: { code?: string; message?: string; details?: Record<string, unknown> };
    };
    if (body.error?.code) code = body.error.code;
    if (body.error?.message) message = body.error.message;
    details = body.error?.details;
  } catch {
    // keep fallback
  }
  return new ApiError(response.status, code, message, details);
}

export async function api<T>(path: string, init: ApiInit = {}): Promise<T> {
  const { token, admission, idempotencyKey, headers, ...rest } = init;
  const finalHeaders = new Headers(headers);
  if (rest.body && !finalHeaders.has("content-type")) {
    finalHeaders.set("content-type", "application/json");
  }
  if (token) finalHeaders.set("authorization", `Bearer ${token}`);
  if (admission) finalHeaders.set("x-admission-token", admission);
  if (idempotencyKey) finalHeaders.set("idempotency-key", idempotencyKey);

  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers: finalHeaders,
    cache: "no-store",
  });
  if (!response.ok) throw await parseError(response);
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export async function serverFetch<T>(
  path: string,
  revalidateSeconds = 5,
): Promise<T> {
  const response = await fetch(`${INTERNAL_API_BASE}/api/v1${path}`, {
    next: { revalidate: revalidateSeconds },
  });
  if (!response.ok) throw await parseError(response);
  return (await response.json()) as T;
}
