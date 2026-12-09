import { check, sleep } from "k6";
import {
  buyerToken,
  createOrder,
  joinQueue,
  randomEmail,
  seats,
  waitForAdmission,
} from "./lib.js";

export const options = {
  scenarios: {
    onsale: {
      executor: "ramping-arrival-rate",
      startRate: 10,
      timeUnit: "1s",
      preAllocatedVUs: 100,
      maxVUs: 500,
      stages: [
        { target: 100, duration: "2m" },
        { target: 100, duration: "10m" },
      ],
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<500"],
    http_req_failed: ["rate<0.01"],
  },
};

export default function () {
  const sid = joinQueue();
  const admission = waitForAdmission(sid, 120);
  if (!admission) return;
  const email = randomEmail("onsale");
  const token = buyerToken(email, admission);
  const seatMap = seats(1, admission);
  const available = seatMap.filter((item) => item[3] === 1);
  if (available.length === 0) return;
  const seat = available[Math.floor(Math.random() * available.length)];
  const response = createOrder(
    { zone_id: 1, phone: "0912345678", seat_ids: [seat[0]] },
    admission,
    token,
    `onsale-${__VU}-${__ITER}-${Date.now()}`,
  );
  check(response, {
    "created or conflict": (r) => r.status === 201 || r.status === 409,
  });
  sleep(0.2);
}
