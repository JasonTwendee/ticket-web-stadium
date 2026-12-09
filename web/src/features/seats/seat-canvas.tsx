"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import type { SeatTuple } from "@/lib/api/types";

const COLORS = {
  available: "#F3E7D3",
  unavailable: "#5B6B7A",
  selected: "#D4AF37",
  selectedRing: "#1E3A5F",
  rowLabel: "#D8C3A5",
};

type SeatHit = {
  id: number;
  x: number;
  y: number;
  r: number;
  available: boolean;
};

type ViewMode = "3d" | "flat";

export function SeatCanvas({
  seats,
  selected,
  onToggle,
}: {
  seats: SeatTuple[];
  selected: Set<number>;
  onToggle: (seat: SeatTuple) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const hitAreas = useRef<SeatHit[]>([]);
  const autoZoomed = useRef(false);
  const [view, setView] = useState<ViewMode>("3d");
  const [zoom, setZoom] = useState(1);

  const rows = useMemo(() => {
    const map = new Map<string, SeatTuple[]>();
    for (const seat of seats) {
      const row = map.get(seat[1]) ?? [];
      row.push(seat);
      map.set(seat[1], row);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([label, row]) => ({
        label,
        seats: row.sort((a, b) => a[2] - b[2]),
      }));
  }, [seats]);

  const maxSeats = useMemo(
    () => rows.reduce((max, row) => Math.max(max, row.seats.length), 0),
    [rows],
  );

  useEffect(() => {
    if (autoZoomed.current || seats.length <= 5_000) return;
    autoZoomed.current = true;
    const desktop = window.matchMedia("(min-width: 640px)").matches;
    setZoom(desktop && seats.length > 8_000 ? 3 : 1);
  }, [seats.length]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const frame = window.requestAnimationFrame(() => {
      element.scrollLeft = Math.max(
        0,
        (element.scrollWidth - element.clientWidth) / 2,
      );
      element.scrollTop = 0;
    });
    return () => window.cancelAnimationFrame(frame);
  }, [view, zoom]);

  const layout = useMemo(() => {
    if (view === "flat") {
      const cell = Math.max(6, 10 * zoom);
      const width = Math.max(320, maxSeats * cell + 8);
      const height = Math.max(120, rows.length * cell + 8);
      return { width, height, cell, perspective: false };
    }

    const width = Math.round(900 * zoom);
    const height = Math.round(620 * zoom);
    return {
      width,
      height,
      cell: (width - 150) / Math.max(maxSeats, 1),
      perspective: true,
    };
  }, [maxSeats, rows.length, view, zoom]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const { width, height } = layout;
    canvas.width = width;
    canvas.height = height;

    const background = context.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, "#07121C");
    background.addColorStop(1, "#0B1B2B");
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);

    const hits: SeatHit[] = [];

    if (layout.perspective) {
      const stageWidth = width * 0.56;
      const stageHeight = Math.max(26, 54 * zoom);
      context.fillStyle = "#0B1B2B";
      context.strokeStyle = "rgba(212,175,55,0.55)";
      context.lineWidth = Math.max(1, 1.5 * zoom);
      context.beginPath();
      context.rect((width - stageWidth) / 2, 12 * zoom, stageWidth, stageHeight);
      context.fill();
      context.stroke();
      context.fillStyle = "#D4AF37";
      context.font = `600 ${Math.max(9, 11 * zoom)}px Inter, system-ui, sans-serif`;
      context.textAlign = "center";
      context.fillText(
        "SÂN KHẤU",
        width / 2,
        12 * zoom + stageHeight * 0.62,
      );

      context.strokeStyle = "rgba(212,175,55,0.22)";
      context.lineWidth = 1;
      context.beginPath();
      context.ellipse(
        width / 2,
        height * 0.46,
        width * 0.43,
        height * 0.38,
        0,
        0,
        Math.PI * 2,
      );
      context.stroke();
      context.fillStyle = "rgba(15,61,46,0.55)";
      context.beginPath();
      context.ellipse(
        width / 2,
        height * 0.47,
        width * 0.3,
        height * 0.27,
        0,
        0,
        Math.PI * 2,
      );
      context.fill();
    }

    const top = layout.perspective ? 105 * zoom : 4;
    const bottomPadding = layout.perspective ? 48 * zoom : 4;
    const rowDepth = Math.max(
      2,
      (height - top - bottomPadding) / Math.max(rows.length, 1),
    );

    rows.forEach((row, rowIndex) => {
      const t = rows.length <= 1 ? 0 : rowIndex / (rows.length - 1);
      const scale = layout.perspective ? 0.5 + 0.5 * t : 1;
      const spacing = layout.cell * scale;
      const rowWidth = spacing * row.seats.length;
      const startX = (width - rowWidth) / 2;
      const y = top + rowDepth * (rowIndex + 0.5);
      const radius = Math.max(
        0.7,
        Math.min(7 * zoom, spacing * (layout.perspective ? 0.32 : 0.36)),
      );

      if (layout.perspective && (rowIndex === 0 || (rowIndex + 1) % 5 === 0)) {
        context.fillStyle = COLORS.rowLabel;
        context.font = `500 ${Math.max(8, 9 * zoom)}px Inter, system-ui, sans-serif`;
        context.textAlign = "left";
        context.fillText(row.label, 10 * zoom, y + 3);
      }

      row.seats.forEach((seat, seatIndex) => {
        const x = startX + spacing * (seatIndex + 0.5);
        const available = seat[3] === 1;
        const isSelected = selected.has(seat[0]);

        context.beginPath();
        context.arc(x, y, radius, 0, Math.PI * 2);
        context.fillStyle = isSelected
          ? COLORS.selected
          : available
            ? COLORS.available
            : COLORS.unavailable;
        context.fill();

        if (isSelected) {
          context.beginPath();
          context.arc(x, y, Math.max(1.2, radius * 0.38), 0, Math.PI * 2);
          context.fillStyle = COLORS.selectedRing;
          context.fill();
        }

        hits.push({ id: seat[0], x, y, r: radius, available });
      });
    });

    hitAreas.current = hits;
  }, [layout, rows, selected, zoom]);

  function handleClick(event: MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (event.clientX - rect.left) * scaleX;
    const y = (event.clientY - rect.top) * scaleY;

    let nearest: SeatHit | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const hit of hitAreas.current) {
      const distance = Math.hypot(hit.x - x, hit.y - y);
      if (distance < bestDistance) {
        bestDistance = distance;
        nearest = hit;
      }
    }

    if (!nearest) return;
    if (bestDistance > Math.max(5, nearest.r + 3)) return;
    const seat = seats.find((item) => item[0] === nearest?.id);
    if (seat && (nearest.available || selected.has(seat[0]))) {
      onToggle(seat);
    }
  }

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-full border border-[#C99700]/40 bg-cream p-1">
          <button
            type="button"
            aria-pressed={view === "3d"}
            className={`focus-ring min-h-9 rounded-full px-3 text-sm font-semibold transition-colors ${
              view === "3d"
                ? "bg-tile-1 text-gold"
                : "text-[#3B4A5A] hover:bg-white"
            }`}
            onClick={() => setView("3d")}
          >
            Sơ đồ 3D
          </button>
          <button
            type="button"
            aria-pressed={view === "flat"}
            className={`focus-ring min-h-9 rounded-full px-3 text-sm font-semibold transition-colors ${
              view === "flat"
                ? "bg-tile-1 text-gold"
                : "text-[#3B4A5A] hover:bg-white"
            }`}
            onClick={() => setView("flat")}
          >
            Sơ đồ 2D
          </button>
        </div>

        <button
          type="button"
          className="focus-ring active-scale flex h-11 w-11 items-center justify-center rounded-full border border-[#C99700]/40 bg-cream text-lg text-ink hover:border-[#C99700]"
          onClick={() => setZoom((value) => Math.max(1, value - 1))}
          aria-label="Thu nhỏ sơ đồ"
        >
          −
        </button>
        <button
          type="button"
          className="focus-ring active-scale flex h-11 w-11 items-center justify-center rounded-full border border-[#C99700]/40 bg-cream text-lg text-ink hover:border-[#C99700]"
          onClick={() => setZoom((value) => Math.min(4, value + 1))}
          aria-label="Phóng to sơ đồ"
        >
          +
        </button>
        <span className="ml-auto text-xs text-[#3B4A5A]">
          {rows.length} hàng · {seats.length.toLocaleString("vi-VN")} ghế
        </span>
      </div>

      <div className="flex flex-wrap gap-4 text-xs text-ink-soft">
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-[#F3E7D3] ring-1 ring-[#CDBBA0]" />{" "}
          Trống
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-[#D4AF37] ring-1 ring-[#1E3A5F]" />{" "}
          Đang chọn
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-full bg-[#5B6B7A]" /> Không còn
        </span>
      </div>

      <p className="fine-print text-[#3B4A5A]">
        Kéo trong khung để xem toàn bộ sơ đồ. Dùng nút + / − để phóng to.
      </p>

      <div
        ref={scrollRef}
        className="max-h-[46vh] max-w-full overflow-auto rounded-card border border-[#C99700]/40 bg-[#07121C] p-3 sm:max-h-[62vh]"
      >
        <canvas
          ref={canvasRef}
          onClick={handleClick}
          className="block cursor-crosshair rounded-[6px]"
          style={{ width: layout.width, height: layout.height }}
          aria-label="Sơ đồ ghế 3D. Dùng ô nhập hàng và số ghế nếu không dùng được sơ đồ."
        />
      </div>
    </div>
  );
}
