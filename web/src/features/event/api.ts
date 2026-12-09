import { api, serverFetch } from "@/lib/api/client";
import type {
  AdminEvent,
  CreateEvent,
  Event,
  EventList,
  UpdateEvent,
} from "@/lib/api/types";

export async function getEvent(eventId: string): Promise<Event> {
  return serverFetch<Event>(`/events/${eventId}`, 5);
}

export async function listEvents(): Promise<EventList> {
  return serverFetch<EventList>("/events", 5);
}

export async function listAdminEvents(token: string): Promise<AdminEvent[]> {
  return api<AdminEvent[]>("/admin/events", { token });
}

export async function createAdminEvent(
  token: string,
  body: CreateEvent,
): Promise<AdminEvent> {
  return api<AdminEvent>("/admin/events", {
    method: "POST",
    token,
    body: JSON.stringify(body),
  });
}

export async function updateAdminEvent(
  token: string,
  eventId: string,
  body: UpdateEvent,
): Promise<AdminEvent> {
  return api<AdminEvent>(`/admin/events/${eventId}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(body),
  });
}
