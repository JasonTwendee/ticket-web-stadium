"use client";

import { useEffect, useRef, useState } from "react";

type Controls = { stop: () => void };

export function Scanner({ onResult }: { onResult: (text: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<Controls | null>(null);
  const [active, setActive] = useState(false);
  const [error, setError] = useState("");
  const callbackRef = useRef(onResult);

  async function start() {
    setError("");
    if (!videoRef.current) return;
    try {
      const { BrowserQRCodeReader } = await import("@zxing/browser");
      const reader = new BrowserQRCodeReader();
      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result) => {
          if (result) callbackRef.current(result.getText());
        },
      );
      controlsRef.current = controls;
      setActive(true);
    } catch {
      setError("Không mở được camera. Kiểm tra quyền truy cập và HTTPS.");
    }
  }

  function stop() {
    controlsRef.current?.stop();
    controlsRef.current = null;
    setActive(false);
  }

  useEffect(() => {
    callbackRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    return () => {
      controlsRef.current?.stop();
    };
  }, []);

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        {active ? (
          <button
            type="button"
            className="focus-ring active-scale inline-flex min-h-11 items-center rounded-full bg-white px-5 text-[17px] font-normal text-ink transition-colors hover:bg-parchment"
            onClick={stop}
          >
            Tắt camera
          </button>
        ) : (
          <button
            type="button"
            className="focus-ring active-scale inline-flex min-h-11 items-center rounded-full bg-gold px-5 text-[17px] font-semibold text-[#0B1B2B] transition-colors hover:bg-[#C9A227]"
            onClick={start}
          >
            Bật camera
          </button>
        )}
      </div>
      <div className="relative overflow-hidden rounded-card bg-black">
        <video
          ref={videoRef}
          className="aspect-[4/3] w-full object-cover"
          muted
          playsInline
        />
        {!active && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-white/50">
            Camera đang tắt
          </div>
        )}
      </div>
      {error && <p className="text-sm text-[#ffb4ab]">{error}</p>}
    </div>
  );
}
