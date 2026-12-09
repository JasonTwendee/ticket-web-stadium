"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api/client";
import { ApiError, errorMessage } from "@/lib/api/errors";
import { EVENT_ID } from "@/lib/config";
import { KEYS, readSession, writeSession } from "@/lib/session";

type QueueStatus =
  | { state: "waiting"; position: number; poll_after_ms?: number }
  | {
      state: "admitted";
      admission_token: string;
      admission_expires_at: string;
    };

export function useQueue() {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "waiting" | "admitted" | "error">(
    "loading",
  );
  const [position, setPosition] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const stopped = useRef(false);
  const eventId = useRef(EVENT_ID);
  const failures = useRef(0);

  const join = useCallback(async (): Promise<string> => {
    const existing = readSession(KEYS.sid);
    const body = {
      event_id: eventId.current,
      ...(existing ? { sid: existing } : {}),
    };
    const result = await api<{ sid: string }>("/queue/join", {
      method: "POST",
      body: JSON.stringify(body),
    });
    writeSession(KEYS.sid, result.sid);
    return result.sid;
  }, []);

  useEffect(() => {
    stopped.current = false;
    let timer: number | undefined;

    const params = new URLSearchParams(window.location.search);
    const requestedEvent = params.get("event");
    const selectedEvent =
      requestedEvent ?? readSession(KEYS.eventId) ?? EVENT_ID;
    eventId.current = selectedEvent;
    writeSession(KEYS.eventId, selectedEvent);

    const poll = async (sid: string, delayMs: number) => {
      if (stopped.current) return;
      timer = window.setTimeout(async () => {
        try {
          const status = await api<QueueStatus>(
            `/queue/status?event_id=${encodeURIComponent(
              eventId.current,
            )}&sid=${encodeURIComponent(sid)}`,
          );
          if (status.state === "admitted") {
            writeSession(KEYS.admissionToken, status.admission_token);
            setState("admitted");
            router.push("/verify");
            return;
          }
          failures.current = 0;
          setMessage("");
          setState("waiting");
          setPosition(status.position);
          await poll(sid, status.poll_after_ms ?? 5000);
        } catch (error) {
          if (error instanceof ApiError && error.status === 404) {
            try {
              const fresh = await join();
              await poll(fresh, 1000);
            } catch (joinError) {
              setState("error");
              setMessage(errorMessage(joinError));
            }
            return;
          }
          failures.current += 1;
          if (failures.current >= 2) {
            setState("error");
            setMessage(errorMessage(error));
          }
          await poll(sid, failures.current >= 2 ? 10000 : 2500);
        }
      }, delayMs);
    };

    const start = async () => {
      try {
        const sid = readSession(KEYS.sid) ?? (await join());
        await poll(sid, 800);
      } catch (error) {
        setState("error");
        setMessage(errorMessage(error));
      }
    };

    void start();
    return () => {
      stopped.current = true;
      if (timer) window.clearTimeout(timer);
    };
  }, [join, router]);

  return { state, position, message };
}
