import http from "k6/http";
import { check, sleep } from "k6";
import {
  API,
  EVENT_ID,
  createOrder,
  joinQueue,
  jsonHeaders,
  waitForAdmission,
} from "./lib.js";

export const options = {
  scenarios: {
    hot_seat: {
      executor: "shared-iterations",
      vus: 1000,
      iterations: 1000,
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<1000"],
    http_req_failed: ["rate<0.01"],
  },
};

export function setup() {
  const admissionResponse = http.post(
    `${API}/dev/admission`,
    JSON.stringify({ event_id: EVENT_ID }),
    { headers: jsonHeaders() },
  );
  const admission =
    admissionResponse.status === 200
      ? admissionResponse.json("admission_token")
      : waitForAdmission(joinQueue(), 120);
  if (!admission) {
    throw new Error("could not obtain admission token");
  }
  const email = `hot-seat-${Date.now()}@example.com`;
  const otpHeaders = jsonHeaders({ "x-admission-token": admission });
  http.post(`${API}/auth/otp`, JSON.stringify({ email }), {
    headers: otpHeaders,
  });
  const verify = http.post(
    `${API}/auth/verify`,
    JSON.stringify({ email, code: "000000" }),
    { headers: otpHeaders },
  );
  const buyer = verify.json("token");
  const seatMap = http.get(`${API}/zones/1/seats`, {
    headers: { "x-admission-token": admission },
  });
  const seat = seatMap.json("seats").find((item) => item[3] === 1);
  return { admission, buyer, seat: seat[0] };
}

export default function (data) {
  const key = `hot-${__VU}-${__ITER}-${Date.now()}`;
  const response = createOrder(
    { zone_id: 1, phone: "0912345678", seat_ids: [data.seat] },
    data.admission,
    data.buyer,
    key,
  );
  check(response, {
    "created or conflict": (r) => r.status === 201 || r.status === 409,
  });
  sleep(0.1);
}
