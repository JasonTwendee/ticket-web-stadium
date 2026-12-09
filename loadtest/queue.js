import http from "k6/http";
import { check, sleep } from "k6";
import { API, EVENT_ID } from "./lib.js";

export const options = {
  scenarios: {
    queue: {
      executor: "constant-vus",
      vus: 10000,
      duration: "10m",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.005"],
    http_req_duration: ["p(95)<300"],
  },
};

export default function () {
  const join = http.post(
    `${API}/queue/join`,
    JSON.stringify({ event_id: EVENT_ID }),
    { headers: { "content-type": "application/json" } },
  );
  check(join, { "join 200": (r) => r.status === 200 });
  const sid = join.json("sid");
  const status = http.get(
    `${API}/queue/status?event_id=${EVENT_ID}&sid=${sid}`,
  );
  check(status, {
    "status 200": (r) => r.status === 200,
    "state present": (r) => Boolean(r.json("state")),
  });
  sleep(5);
}
