import { expect, test } from "@playwright/test";

const API = process.env.E2E_API_URL ?? "http://127.0.0.1:8080/api/v1";
const MAILPIT = process.env.E2E_MAILPIT_URL ?? "http://127.0.0.1:8025";
const STAFF_PASSWORD = process.env.E2E_STAFF_PASSWORD ?? "admin123";
const MAILPIT_AUTH = process.env.E2E_MAILPIT_AUTH;

function mailpitHeaders(): Record<string, string> {
  return MAILPIT_AUTH
    ? { authorization: `Basic ${Buffer.from(MAILPIT_AUTH).toString("base64")}` }
    : {};
}

async function otpFor(email: string): Promise<string> {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const response = await fetch(`${MAILPIT}/api/v1/messages?limit=50`, { headers: mailpitHeaders() });
    const data = (await response.json()) as {
      messages?: Array<{ To: Array<{ Address: string }>; Snippet?: string }>;
    };
    const message = data.messages?.find((item) =>
      item.To.some((to) => to.Address === email),
    );
    const match = message?.Snippet?.match(/\b(\d{6})\b/);
    if (match?.[1]) return match[1];
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("OTP email not found");
}

async function ticketEmail(email: string): Promise<{
  HTML?: string;
  Inline?: Array<{ ContentType: string; ContentID: string }>;
}> {
  for (let attempt = 0; attempt < 30; attempt += 1) {
    const response = await fetch(`${MAILPIT}/api/v1/messages?limit=50`, { headers: mailpitHeaders() });
    const data = (await response.json()) as {
      messages?: Array<{
        ID: string;
        Subject?: string;
        To: Array<{ Address: string }>;
      }>;
    };
    const message = data.messages?.find(
      (item) =>
        item.Subject?.startsWith("Vé của bạn") &&
        item.To.some((to) => to.Address === email),
    );
    if (message) {
      const detail = await fetch(`${MAILPIT}/api/v1/message/${message.ID}`, { headers: mailpitHeaders() });
      return (await detail.json()) as {
        HTML?: string;
        Inline?: Array<{ ContentType: string; ContentID: string }>;
      };
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Ticket email not found");
}

test("mua vé, xem QR và soát vé hai lần", async ({ page, request }) => {
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto("/queue");
  await expect(page.getByRole("heading", { name: "Phòng chờ" })).toBeVisible();
  await page.waitForURL("**/verify", { timeout: 30_000 });

  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Gửi mã xác thực" }).click();
  const code = await otpFor(email);
  await page.getByLabel("Mã 6 số").fill(code);
  await page.getByRole("button", { name: "Xác thực" }).click();
  await page.waitForURL("**/seats", { timeout: 20_000 });

  const admission = await page.evaluate(() =>
    sessionStorage.getItem("ticketing.admissionToken"),
  );
  expect(admission).toBeTruthy();
  const seatResponse = await request.get(`${API}/zones/1/seats`, {
    headers: { "x-admission-token": admission! },
  });
  expect(seatResponse.ok()).toBeTruthy();
  const seatMap = (await seatResponse.json()) as {
    seats: Array<[number, string, number, number]>;
  };
  const available = seatMap.seats.find((seat) => seat[3] === 1);
  expect(available).toBeTruthy();

  await page.getByRole("main").getByRole("link", { name: "Chọn", exact: true }).first().click();
  await page.waitForURL(/\/seats\/\d+/);

  await page
    .getByRole("textbox", { name: "Hàng", exact: true })
    .fill(available![1]);
  await page
    .getByRole("textbox", { name: "Số ghế", exact: true })
    .fill(String(available![2]));
  await page.getByRole("button", { name: "Thêm ghế" }).click();
  await page.getByRole("textbox", { name: "Số điện thoại" }).fill("0912345678");
  await page.getByRole("button", { name: "Giữ chỗ" }).click();
  await page.waitForURL(/\/checkout\/[0-9a-f-]+/, { timeout: 20_000 });

  await page.getByRole("button", { name: "Thanh toán", exact: true }).click();
  await page.waitForURL("**/mock-gateway**");
  await page.getByRole("button", { name: "Thanh toán thành công" }).click();
  await page.waitForURL(/\/checkout\/[0-9a-f-]+/, { timeout: 20_000 });
  await expect(page.getByText("Thanh toán thành công")).toBeVisible({
    timeout: 20_000,
  });

  const ticketEmailMessage = await ticketEmail(email);
  expect(ticketEmailMessage.HTML).toContain("cid:qr-");
  expect(
    ticketEmailMessage.Inline?.some(
      (part) => part.ContentType === "image/png" && part.ContentID === "qr-0",
    ),
  ).toBeTruthy();

  await page.getByRole("link", { name: "Xem vé và mã QR" }).click();
  await page.waitForURL(/\/tickets\/[0-9a-f-]+/);
  await expect(page.getByRole("heading", { name: "Vé của bạn" })).toBeVisible();
  await expect(page.locator("svg").first()).toBeVisible();

  const orderId = page.url().split("/").pop();
  const buyer = await page.evaluate(() =>
    sessionStorage.getItem("ticketing.buyerToken"),
  );
  expect(buyer).toBeTruthy();
  const ticketResponse = await request.get(`${API}/orders/${orderId}/tickets`, {
    headers: { authorization: `Bearer ${buyer}` },
  });
  expect(ticketResponse.ok()).toBeTruthy();
  const tickets = (await ticketResponse.json()) as Array<{ qr: string }>;
  const qr = tickets[0]?.qr;
  expect(qr).toBeTruthy();

  await page.goto("/staff/login");
  await page.getByLabel("Mật khẩu").fill(STAFF_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  await page.waitForURL("**/staff/stats", { timeout: 20_000 });

  await page.goto("/staff/scan");
  const manual = page.getByLabel("Dán mã QR");
  await manual.fill(qr!);
  await page.getByRole("button", { name: "Soát vé" }).click();
  await expect(page.getByText("Hợp lệ")).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(3200);

  await manual.fill(qr!);
  await page.getByRole("button", { name: "Soát vé" }).click();
  await expect(page.getByText("Vé đã được soát")).toBeVisible({
    timeout: 10_000,
  });

  await page.goto("/staff/stats");
  await expect(page.getByRole("heading", { name: "Doanh số" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Check-in" })).toBeVisible();
});
