"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/loading";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import {
  createAdminEvent,
  listAdminEvents,
  updateAdminEvent,
} from "@/features/event/api";
import { errorMessage } from "@/lib/api/errors";
import type { AdminEvent, CreateEvent } from "@/lib/api/types";
import { formatDateTime } from "@/lib/format";
import { KEYS, readSession } from "@/lib/session";

const POSTERS = [
  { value: "/images/my-dinh-hero.jpg", label: "Mỹ Đình về đêm" },
  { value: "/images/concert-crowd.jpg", label: "Đại nhạc hội" },
  { value: "/images/my-dinh-stands.jpg", label: "Khán đài" },
  { value: "/images/my-dinh-exterior.jpg", label: "Sân vận động" },
];

function localInput(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function statusLabel(status: string) {
  if (status === "published") return "Đang bán";
  if (status === "archived") return "Đã kết thúc";
  return "Bản nháp";
}

export default function StaffEventsPage() {
  const router = useRouter();
  const token = readSession(KEYS.staffToken);
  const role = readSession(KEYS.staffRole);

  const defaults = useMemo(() => {
    const starts = new Date();
    starts.setDate(starts.getDate() + 30);
    starts.setHours(20, 0, 0, 0);
    const sale = new Date();
    sale.setMinutes(sale.getMinutes() - 1);
    const reveal = new Date(sale);
    reveal.setMinutes(reveal.getMinutes() + 1);
    return {
      starts_at: localInput(starts),
      sale_opens_at: localInput(sale),
      qr_reveal_at: localInput(reveal),
    };
  }, []);

  const [mounted, setMounted] = useState(false);
  const [events, setEvents] = useState<AdminEvent[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    category: "Âm nhạc",
    poster_url: POSTERS[0]?.value ?? "/images/my-dinh-hero.jpg",
    description: "",
    starts_at: defaults.starts_at,
    sale_opens_at: defaults.sale_opens_at,
    qr_reveal_at: defaults.qr_reveal_at,
    status: "published",
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!token) {
      router.replace("/staff/login");
      return;
    }
    if (role !== "admin") return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role, router, token]);

  async function load() {
    if (!token) return;
    try {
      const result = await listAdminEvents(token);
      setEvents(result);
      setError("");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function submit() {
    if (!token) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const body: CreateEvent = {
        name: form.name.trim(),
        category: form.category.trim() || "Âm nhạc",
        poster_url: form.poster_url,
        description: form.description.trim(),
        starts_at: new Date(form.starts_at).toISOString(),
        sale_opens_at: new Date(form.sale_opens_at).toISOString(),
        qr_reveal_at: new Date(form.qr_reveal_at).toISOString(),
        status: form.status as CreateEvent["status"],
      };
      const created = await createAdminEvent(token, body);
      setNotice(`Đã tạo sự kiện “${created.name}”.`);
      setForm((current) => ({ ...current, name: "", description: "" }));
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function toggleStatus(event: AdminEvent) {
    if (!token) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const status = event.status === "published" ? "draft" : "published";
      await updateAdminEvent(token, event.id, { status });
      setNotice(
        status === "published"
          ? `Đã đăng bán “${event.name}”.`
          : `Đã tạm ẩn “${event.name}”.`,
      );
      await load();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!mounted) {
    return (
      <section className="tile tile-parchment min-h-[60vh]">
        <div className="container-wide" aria-busy="true">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="mt-4 h-12 w-1/2" />
          <div className="mt-8 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-56 w-full rounded-card" />
              ))}
            </div>
            <Skeleton className="h-[520px] w-full rounded-card" />
          </div>
        </div>
      </section>
    );
  }

  if (role !== "admin") {
    return (
      <section className="tile tile-parchment">
        <div className="container-text">
          <Alert tone="error">
            Trang này chỉ dành cho tài khoản quản trị. Tài khoản cổng chỉ được
            soát vé.
          </Alert>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="tile bg-[#0B1B2B] text-[#FBF7EF]">
        <div className="container-wide">
          <p className="eyebrow text-[#D4AF37]">Quản trị sự kiện</p>
          <h1 className="display-lg mt-3 text-white">Danh sách sự kiện</h1>
          <p className="mt-3 max-w-[680px] text-[17px] leading-[1.47] text-[#F4DFC4]">
            Tạo sự kiện mới, đăng bán hoặc tạm ẩn. Mỗi sự kiện được tạo sẵn sơ đồ
            6 khu vé và kho chỗ riêng tại Mỹ Đình.
          </p>
        </div>
      </section>

      <section className="tile tile-parchment">
        <div className="container-wide">
          {error && (
            <div className="mb-6">
              <Alert tone="error">{error}</Alert>
            </div>
          )}
          {notice && (
            <div className="mb-6">
              <Alert tone="success">{notice}</Alert>
            </div>
          )}

          <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
            <div>
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-[24px] font-semibold">Sự kiện tại Mỹ Đình</h2>
                <span className="rounded-full border border-hairline bg-white px-3 py-1 text-xs font-semibold text-[#3b4a5a]">
                  {events?.length ?? 0} sự kiện
                </span>
              </div>

              <div className="mt-5 space-y-4">
                {!events ? (
                  error ? (
                    <button
                      type="button"
                      className="focus-ring inline-flex min-h-11 items-center rounded-full border border-action px-5 text-sm font-semibold text-action"
                      onClick={() => {
                        setError("");
                        void load();
                      }}
                    >
                      Thử tải lại
                    </button>
                  ) : (
                    <div className="space-y-4" aria-busy="true">
                      {Array.from({ length: 3 }).map((_, index) => (
                        <Skeleton key={index} className="h-56 w-full rounded-card" />
                      ))}
                    </div>
                  )
                ) : events.length === 0 ? (
                  <Alert tone="info">Chưa có sự kiện nào. Tạo sự kiện đầu tiên.</Alert>
                ) : (
                  events.map((event) => (
                    <article
                      key={event.id}
                      className="rounded-card border border-hairline bg-white p-5 sm:p-6"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${
                                event.status === "published"
                                  ? "bg-[#E8F5E9] text-[#1d5b34]"
                                  : event.status === "archived"
                                    ? "bg-[#F3E7D3] text-[#5F6B76]"
                                    : "bg-[#FBF3D9] text-[#8A6500]"
                              }`}
                            >
                              {statusLabel(event.status)}
                            </span>
                            <span className="text-xs text-[#5f6b76]">
                              {event.category ?? "Sự kiện"}
                            </span>
                          </div>
                          <h3 className="mt-3 text-[21px] font-semibold leading-tight">
                            {event.name}
                          </h3>
                          <p className="mt-1 text-sm text-[#3b4a5a]">
                            {formatDateTime(event.starts_at)} · {event.venue}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs uppercase tracking-[0.12em] text-[#5f6b76]">
                            Đã bán
                          </p>
                          <p className="mt-1 text-[21px] font-semibold tabular-nums">
                            {event.sold.toLocaleString("vi-VN")}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-hairline pt-4 text-sm">
                        <Stat label="Khu vé" value={event.zones.toLocaleString("vi-VN")} />
                        <Stat
                          label="Còn lại"
                          value={event.available.toLocaleString("vi-VN")}
                        />
                        <Stat
                          label="Mở bán"
                          value={formatDateTime(event.sale_opens_at)}
                        />
                      </div>

                      <div className="mt-5 flex flex-wrap gap-2">
                        <Link
                          href={`/events/${event.id}`}
                          className="focus-ring inline-flex min-h-11 items-center rounded-full border border-action px-4 text-sm font-semibold text-action transition-colors hover:bg-[#F0F4F8]"
                        >
                          Xem trang
                        </Link>
                        <Link
                          href={`/staff/events/${event.id}`}
                          className="focus-ring inline-flex min-h-11 items-center rounded-full border border-hairline px-4 text-sm text-[#3b4a5a] transition-colors hover:bg-parchment"
                        >
                          Sửa
                        </Link>
                        <Link
                          href={`/staff/stats?event=${event.id}`}
                          className="focus-ring inline-flex min-h-11 items-center rounded-full border border-hairline px-4 text-sm text-[#3b4a5a] transition-colors hover:bg-parchment"
                        >
                          Doanh số
                        </Link>
                        <Button
                          variant="secondary"
                          className="min-h-11 px-4 text-sm"
                          disabled={busy}
                          onClick={() => void toggleStatus(event)}
                        >
                          {event.status === "published" ? "Tạm ẩn" : "Đăng bán"}
                        </Button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>

            <aside className="lg:sticky lg:top-24 lg:h-fit">
              <div className="rounded-card border border-hairline bg-white p-6 sm:p-7">
                <p className="eyebrow text-[#5f6b76]">Sự kiện mới</p>
                <h2 className="mt-2 text-[24px] font-semibold">Tạo sự kiện</h2>
                <p className="mt-2 text-sm leading-[1.5] text-[#3b4a5a]">
                  Điền thông tin cơ bản. Hệ thống tạo sẵn sơ đồ chỗ ngồi và kho
                  vé cho sự kiện.
                </p>

                <div className="mt-5 space-y-4">
                  <Field label="Tên sự kiện" htmlFor="event-name">
                    <Input
                      id="event-name"
                      value={form.name}
                      placeholder="Ví dụ: Đêm nhạc Mỹ Đình"
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          name: event.target.value,
                        }))
                      }
                    />
                  </Field>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Loại" htmlFor="event-category">
                      <Input
                        id="event-category"
                        value={form.category}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            category: event.target.value,
                          }))
                        }
                      />
                    </Field>
                    <Field label="Ảnh bìa" htmlFor="event-poster">
                      <select
                        id="event-poster"
                        className="min-h-11 w-full rounded-utility border border-hairline bg-white px-3 text-[15px]"
                        value={form.poster_url}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            poster_url: event.target.value,
                          }))
                        }
                      >
                        {POSTERS.map((poster) => (
                          <option key={poster.value} value={poster.value}>
                            {poster.label}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <Field label="Mô tả" htmlFor="event-description">
                    <Textarea
                      id="event-description"
                      className="min-h-[96px]"
                      value={form.description}
                      placeholder="Giới thiệu ngắn về sự kiện"
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          description: event.target.value,
                        }))
                      }
                    />
                  </Field>

                  <Field label="Bắt đầu" htmlFor="event-starts">
                    <Input
                      id="event-starts"
                      type="datetime-local"
                      value={form.starts_at}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          starts_at: event.target.value,
                        }))
                      }
                    />
                  </Field>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Mở bán" htmlFor="event-sale">
                      <Input
                        id="event-sale"
                        type="datetime-local"
                        value={form.sale_opens_at}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            sale_opens_at: event.target.value,
                          }))
                        }
                      />
                    </Field>
                    <Field label="Mở QR" htmlFor="event-reveal">
                      <Input
                        id="event-reveal"
                        type="datetime-local"
                        value={form.qr_reveal_at}
                        onChange={(event) =>
                          setForm((current) => ({
                            ...current,
                            qr_reveal_at: event.target.value,
                          }))
                        }
                      />
                    </Field>
                  </div>

                  <Field label="Trạng thái" htmlFor="event-status">
                    <select
                      id="event-status"
                      className="min-h-11 w-full rounded-utility border border-hairline bg-white px-3 text-[15px]"
                      value={form.status}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          status: event.target.value,
                        }))
                      }
                    >
                      <option value="published">Đăng bán ngay</option>
                      <option value="draft">Lưu bản nháp</option>
                    </select>
                  </Field>

                  <Button
                    className="w-full"
                    disabled={busy || form.name.trim().length === 0}
                    onClick={() => void submit()}
                  >
                    {busy ? "Đang tạo sự kiện…" : "Tạo sự kiện"}
                  </Button>

                  <p className="fine-print text-[#5f6b76]">
                    Sự kiện mới dùng sơ đồ mặc định 6 khu: A, B, C, D, VIP và GA.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-2 block text-sm font-semibold" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#5f6b76]">
        {label}
      </p>
      <p className="mt-1 text-sm text-[#0B1B2B]">{value}</p>
    </div>
  );
}
