import type { components } from "./schema";

export type Event = components["schemas"]["Event"];
export type EventSummary = components["schemas"]["EventSummary"];
export type EventList = components["schemas"]["EventList"];
export type AdminEvent = components["schemas"]["AdminEvent"];
export type CreateEvent = components["schemas"]["CreateEvent"];
export type UpdateEvent = components["schemas"]["UpdateEvent"];
export type Zone = components["schemas"]["Zone"];
export type Order = components["schemas"]["Order"];
export type Ticket = components["schemas"]["Ticket"];
export type SeatMap = components["schemas"]["SeatMap"];
export type CreateOrder = components["schemas"]["CreateOrder"];
export type CustomerTicket = components["schemas"]["CustomerTicket"];
export type CustomerOrder = components["schemas"]["CustomerOrder"];

export type SeatTuple = SeatMap["seats"][number];

export type PendingOrder = Order & {
  items: NonNullable<Order["items"]>;
};
