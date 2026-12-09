import http from "k6/http";
import { check, sleep } from "k6";

export const BASE = __ENV.BASE_URL || "http://127.0.0.1:8080";
export const EVENT_ID =
  __ENV.EVENT_ID || "00000000-0000-7000-8000-000000000001";
export const API = `${BASE}/api/v1`;

export function jsonHeaders(extra = {}) {
  return { "content-type": "application/json", ...extra };
}

export function joinQueue(sid) {
  const response = http.post(
    `${API}/queue/join`,
    JSON.stringify({ event_id: EVENT_ID, ...(sid ? { sid } : {}) }),
    { headers: jsonHeaders() },
  );
  check(response, { "queue join 200": (r) => r.status === 200 });
  return response.json("sid");
}

export function waitForAdmission(sid, maxPolls = 60) {
  for (let i = 0; i < maxPolls; i += 1) {
    const response = http.get(
      `${API}/queue/status?event_id=${EVENT_ID}&sid=${sid}`,
    );
    if (response.status === 200) {
      const body = response.json();
      if (body.state === "admitted") return body.admission_token;
    }
    sleep(1);
  }
  return null;
}

export function buyerToken(email, admission) {
  const headers = jsonHeaders({ "x-admission-token": admission });
  http.post(`${API}/auth/otp`, JSON.stringify({ email }), { headers });
  const verify = http.post(
    `${API}/auth/verify`,
    JSON.stringify({ email, code: "000000" }),
    { headers },
  );
  check(verify, { "buyer token 200": (r) => r.status === 200 });
  return verify.json("token");
}

export function seats(zoneId, admission) {
  const response = http.get(`${API}/zones/${zoneId}/seats`, {
    headers: { "x-admission-token": admission },
  });
  check(response, { "seat map 200": (r) => r.status === 200 });
  return response.json("seats") || [];
}

export function createOrder(payload, admission, token, key) {
  return http.post(`${API}/orders`, JSON.stringify(payload), {
    headers: jsonHeaders({
      "x-admission-token": admission,
      authorization: `Bearer ${token}`,
      "idempotency-key": key,
    }),
  });
}

export function randomEmail(prefix) {
  return `${prefix}-${__VU}-${__ITER}-${Date.now()}@example.com`;
}
