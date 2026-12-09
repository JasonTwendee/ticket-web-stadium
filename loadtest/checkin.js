import http from "k6/http";
import { check, sleep } from "k6";
import { API, jsonHeaders } from "./lib.js";

export const options = {
  scenarios: {
    checkin: {
      executor: "constant-arrival-rate",
      rate: 20,
      timeUnit: "1s",
      duration: "2m",
      preAllocatedVUs: 20,
      maxVUs: 50,
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<500"],
  },
};

export function setup() {
  const login = http.post(
    `${API}/staff/login`,
    JSON.stringify({ username: "gate1", password: __ENV.GATE_PASSWORD || "gate123" }),
    { headers: jsonHeaders() },
  );
  return { token: login.json("token"), qr: __ENV.QR || "T1.invalid" };
}

export default function (data) {
  const response = http.post(
    `${API}/checkin`,
    JSON.stringify({
      qr: data.qr,
      gate: "LOAD",
      device_id: `k6-${__VU}`,
    }),
    { headers: jsonHeaders({ authorization: `Bearer ${data.token}` }) },
  );
  check(response, { "checkin 200": (r) => r.status === 200 });
  sleep(0.05);
}
