"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Alert } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/loading";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { listAdminEvents, updateAdminEvent } from "@/features/event/api";
import { errorMessage } from "@/lib/api/errors";
import type { AdminEvent, UpdateEvent } from "@/lib/api/types";
import { KEYS, readSession } from "@/lib/session";

const POSTERS = [
  { value: "/images/my-dinh-hero.jpg", label: "Mỹ Đình về đêm" },
  { value: "/images/concert-crowd.jpg", label: "Đại nhạc hội" },
  { value: "/images/my-dinh-stands.jpg", label: "Khán đài" },
  { value: "/images/my-dinh-exterior.jpg", label: "Sân vận động" },
];

function localInput(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function lines(value: string): string[] {
  return value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

function parseLineup(value: string) {
  return lines(value).map((line) => {
    const [name = "", role = "", image = ""] = line
      .split("|")
      .map((part) => part.trim());
    return {
      name,
      role,
      image: image || undefined,
    };
  });
}

function parseGallery(value: string) {
  return lines(value).map((line) => {
    const [url = "", alt = ""] = line
      .split("|")
      .map((part) => part.trim());
    return { url, alt };
  });
}

function parseFaq(value: string) {
  return lines(value).map((line) => {
    const [question = "", answer = ""] = line
      .split("|")
      .map((part) => part.trim());
    return { question, answer };
  });
}

export default function StaffEventEditPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;
  const token = readSession(KEYS.staffToken);
  const role = readSession(KEYS.staffRole);
  const [mounted, setMounted] = useState(false);
  const [event, setEvent] = useState<AdminEvent | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "",
    poster_url: POSTERS[0]?.value ?? "",
    venue: "",
    starts_at: "",
    sale_opens_at: "",
    qr_reveal_at: "",
    status: "draft",
    lineup: "",
    gallery: "",
    faq: "",
    organizer: "",
    doors_open_at: "",
    duration_minutes: "",
    age_limit: "",
    terms: "",
  });

  const canSubmit = useMemo(
    () => Boolean(form.name.trim() && form.venue.trim() && form.starts_at),
    [form.name, form.starts_at, form.venue],
  );

  useEffect(() => {
    setMounted(true);
    if (!token) {
      router.replace("/staff/login");
      return;
    }
    if (role !== "admin") return;
    listAdminEvents(token)
      .then((rows) => {
        const found = rows.find((row) => row.id === id) ?? null;
        if (!found) {
          setError("Không tìm thấy sự kiện.");
          return;
        }
        setEvent(found);
        setForm({
          name: found.name,
          description: found.description ?? "",
          category: found.category ?? "",
          poster_url: found.poster_url ?? POSTERS[0]?.value ?? "",
          venue: found.venue,
          starts_at: localInput(found.starts_at),
          sale_opens_at: localInput(found.sale_opens_at),
          qr_reveal_at: localInput(found.qr_reveal_at),
          status: found.status,
          lineup: (found.lineup ?? [])
            .map((item) =>
              [item.name, item.role, item.image ?? ""].join(" | "),
            )
            .join("\n"),
          gallery: (found.gallery ?? [])
            .map((item) => [item.url, item.alt].join(" | "))
            .join("\n"),
          faq: (found.faq ?? [])
            .map((item) => [item.question, item.answer].join(" | "))
            .join("\n"),
          organizer: found.organizer ?? "",
          doors_open_at: localInput(found.doors_open_at),
          duration_minutes: found.duration_minutes?.toString() ?? "",
          age_limit: found.age_limit?.toString() ?? "",
          terms: found.terms ?? "",
        });
      })
      .catch((err) => setError(errorMessage(err)));
  }, [id, role, router, token]);

  async function submit() {
    if (!token || !event) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const body: UpdateEvent = {
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category.trim(),
        poster_url: form.poster_url,
        venue: form.venue.trim(),
        starts_at: new Date(form.starts_at).toISOString(),
        sale_opens_at: new Date(form.sale_opens_at).toISOString(),
        qr_reveal_at: new Date(form.qr_reveal_at).toISOString(),
        status: form.status as UpdateEvent["status"],
        lineup: parseLineup(form.lineup),
        gallery: parseGallery(form.gallery),
        faq: parseFaq(form.faq),
        organizer: form.organizer.trim(),
        terms: form.terms.trim(),
        ...(form.doors_open_at
          ? { doors_open_at: new Date(form.doors_open_at).toISOString() }
          : {}),
        ...(form.duration_minutes
          ? { duration_minutes: Number(form.duration_minutes) }
          : {}),
        ...(form.age_limit ? { age_limit: Number(form.age_limit) } : {}),
      };
      await updateAdminEvent(token, event.id, body);
      setNotice("Đã lưu thay đổi.");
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
          <div className="mt-8 grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
            <Skeleton className="h-[620px] w-full rounded-card" />
            <div className="space-y-5">
              <Skeleton className="h-52 w-full rounded-card" />
              <Skeleton className="h-40 w-full rounded-card" />
              <Skeleton className="h-52 w-full rounded-card" />
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (role !== "admin") {
    return (
      <section className="tile tile-parchment">
        <div className="container-text">
          <Alert tone="error">Trang này chỉ dành cho tài khoản quản trị.</Alert>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="tile bg-[#0B1B2B] text-[#FBF7EF]">
        <div className="container-wide">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="eyebrow text-[#D4AF37]">Quản trị sự kiện</p>
            <Link
              href="/staff/events"
              className="focus-ring inline-flex min-h-9 items-center rounded-full border border-[#C99700]/50 px-4 text-xs font-semibold text-[#E8C86A] transition-colors hover:bg-white/10"
            >
              Quay lại danh sách
            </Link>
          </div>
          <h1 className="display-lg mt-3 text-white">
            {event?.name ?? "Sửa sự kiện"}
          </h1>
          <p className="mt-2 text-sm text-[#D8C3A5]">
            Cập nhật nội dung hiển thị trên trang bán vé.
          </p>
        </div>
      </section>

      <section className="tile tile-parchment">
        <div className="container-wide">
          {error && (
            <div className="mb-5">
              <Alert tone="error">{error}</Alert>
            </div>
          )}
          {notice && (
            <div className="mb-5">
              <Alert tone="success">{notice}</Alert>
            </div>
          )}

          {event && (
            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="space-y-5 rounded-card border border-hairline bg-white p-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Tên sự kiện" htmlFor="edit-name">
                    <Input
                      id="edit-name"
                      value={form.name}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, name: event.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Loại" htmlFor="edit-category">
                    <Input
                      id="edit-category"
                      value={form.category}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, category: event.target.value }))
                      }
                    />
                  </Field>
                </div>

                <Field label="Mô tả" htmlFor="edit-description">
                  <Textarea
                    id="edit-description"
                    className="min-h-[100px]"
                    value={form.description}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, description: event.target.value }))
                    }
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Ảnh bìa" htmlFor="edit-poster">
                    <select
                      id="edit-poster"
                      className="min-h-11 w-full rounded-utility border border-hairline bg-white px-3 text-[15px]"
                      value={form.poster_url}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, poster_url: event.target.value }))
                      }
                    >
                      {POSTERS.map((poster) => (
                        <option key={poster.value} value={poster.value}>
                          {poster.label}
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Field label="Địa điểm" htmlFor="edit-venue">
                    <Input
                      id="edit-venue"
                      value={form.venue}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, venue: event.target.value }))
                      }
                    />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Bắt đầu" htmlFor="edit-starts">
                    <Input
                      id="edit-starts"
                      type="datetime-local"
                      value={form.starts_at}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, starts_at: event.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Mở bán" htmlFor="edit-sale">
                    <Input
                      id="edit-sale"
                      type="datetime-local"
                      value={form.sale_opens_at}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, sale_opens_at: event.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Mở QR" htmlFor="edit-reveal">
                    <Input
                      id="edit-reveal"
                      type="datetime-local"
                      value={form.qr_reveal_at}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, qr_reveal_at: event.target.value }))
                      }
                    />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <Field label="Mở cổng" htmlFor="edit-doors">
                    <Input
                      id="edit-doors"
                      type="datetime-local"
                      value={form.doors_open_at}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, doors_open_at: event.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Thời lượng (phút)" htmlFor="edit-duration">
                    <Input
                      id="edit-duration"
                      type="number"
                      min={1}
                      value={form.duration_minutes}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, duration_minutes: event.target.value }))
                      }
                    />
                  </Field>
                  <Field label="Độ tuổi tối thiểu" htmlFor="edit-age">
                    <Input
                      id="edit-age"
                      type="number"
                      min={0}
                      value={form.age_limit}
                      onChange={(event) =>
                        setForm((current) => ({ ...current, age_limit: event.target.value }))
                      }
                    />
                  </Field>
                </div>

                <Field label="Ban tổ chức" htmlFor="edit-organizer">
                  <Input
                    id="edit-organizer"
                    value={form.organizer}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, organizer: event.target.value }))
                    }
                  />
                </Field>

                <Field label="Điều khoản / lưu ý" htmlFor="edit-terms">
                  <Textarea
                    id="edit-terms"
                    className="min-h-[80px]"
                    value={form.terms}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, terms: event.target.value }))
                    }
                  />
                </Field>

                <Button className="w-full" disabled={busy || !canSubmit} onClick={() => void submit()}>
                  {busy ? "Đang lưu…" : "Lưu thay đổi"}
                </Button>
              </div>

              <div className="space-y-5">
                <div className="rounded-card border border-hairline bg-white p-6">
                  <p className="eyebrow text-[#5f6b76]">Nội dung</p>
                  <h2 className="mt-2 text-[22px] font-semibold">Lineup</h2>
                  <p className="mt-1 text-xs leading-[1.5] text-[#5f6b76]">
                    Mỗi dòng: Tên | Vai trò | Đường dẫn ảnh
                  </p>
                  <Textarea
                    className="mt-3 min-h-[120px] font-mono text-xs"
                    value={form.lineup}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, lineup: event.target.value }))
                    }
                    placeholder={"Mỹ Tâm | Headliner | /images/concert-crowd.jpg"}
                  />
                </div>

                <div className="rounded-card border border-hairline bg-white p-6">
                  <h2 className="text-[22px] font-semibold">Thư viện ảnh</h2>
                  <p className="mt-1 text-xs leading-[1.5] text-[#5f6b76]">
                    Mỗi dòng: Đường dẫn ảnh | Mô tả
                  </p>
                  <Textarea
                    className="mt-3 min-h-[100px] font-mono text-xs"
                    value={form.gallery}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, gallery: event.target.value }))
                    }
                    placeholder={"/images/my-dinh-hero.jpg | Sân Mỹ Đình"}
                  />
                </div>

                <div className="rounded-card border border-hairline bg-white p-6">
                  <h2 className="text-[22px] font-semibold">Hỏi đáp</h2>
                  <p className="mt-1 text-xs leading-[1.5] text-[#5f6b76]">
                    Mỗi dòng: Câu hỏi | Câu trả lời
                  </p>
                  <Textarea
                    className="mt-3 min-h-[120px] font-mono text-xs"
                    value={form.faq}
                    onChange={(event) =>
                      setForm((current) => ({ ...current, faq: event.target.value }))
                    }
                    placeholder={"Mấy giờ mở cổng? | Cổng mở lúc 18:00"}
                  />
                </div>
              </div>
            </div>
          )}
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
