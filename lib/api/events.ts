import type { Gender } from "@/lib/domain";
import { apiFetch } from "./client";

export type EventStatus = "OPEN" | "PERFORMANCE_1_COMPLETE" | "PERFORMANCE_2_COMPLETE";

export type WadEvent = {
  id: string;
  name: string;
  gender: Gender;
  status: EventStatus;
  supportsMultipleRounds: boolean;
  /** "Open" (the default group) means the event is open to every age group. */
  ageGroupId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type EventInput = {
  name: string;
  gender: Gender;
  supportsMultipleRounds: boolean;
  /** Omitted on create = "Open". */
  ageGroupId?: string | null;
};

export type EventListQuery = { search?: string; gender?: Gender; ageGroupId?: string };

export const listEvents = (query: EventListQuery = {}) =>
  apiFetch<{ events: WadEvent[] }>("/events", { query }).then(
    (res) => res.events,
  );

export const createEvent = (input: EventInput) =>
  apiFetch<{ event: WadEvent }>("/events", {
    method: "POST",
    body: input,
  }).then((res) => res.event);

export const updateEvent = (id: string, input: EventInput) =>
  apiFetch<{ event: WadEvent }>(`/events/${id}`, {
    method: "PATCH",
    body: input,
  }).then((res) => res.event);

export const deleteEvent = (id: string) =>
  apiFetch<{ ok: true }>(`/events/${id}`, { method: "DELETE" });

export const updateEventStatus = (id: string, status: EventStatus) =>
  apiFetch<{ event: WadEvent }>(`/events/${id}/status`, {
    method: "PUT",
    body: { status },
  }).then((res) => res.event);
