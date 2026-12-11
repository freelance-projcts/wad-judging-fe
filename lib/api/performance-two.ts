import type { Student } from "./students";
import { apiFetch } from "./client";

/** A student sent through to Performance 2 for an event (age-grouped club mode). */
export type PerformanceTwoSelection = {
  id: string;
  studentId: string;
  eventId: string;
  selectedById: string;
  createdAt: string;
  student: Student & {
    club: { id: string; name: string } | null;
    ageGroup: { id: string; name: string; isDefault: boolean } | null;
  };
  event: { id: string; name: string; gender: Student["gender"]; ageGroupId: string | null };
  selectedBy: { id: string; name: string };
};

export type PerformanceTwoSelectionQuery = {
  eventId?: string;
  ageGroupId?: string;
  clubId?: string;
};

export const listPerformanceTwoSelections = (query: PerformanceTwoSelectionQuery = {}) =>
  apiFetch<{ selections: PerformanceTwoSelection[] }>("/performance-two/selections", { query }).then(
    (r) => r.selections,
  );

/** Safe to repeat - already-selected students are skipped by the backend. */
export const selectForPerformanceTwo = (input: { eventId: string; studentIds: string[] }) =>
  apiFetch<{ selections: PerformanceTwoSelection[] }>("/performance-two/selections", {
    method: "POST",
    body: input,
  }).then((r) => r.selections);

/** Blocked (409) once the student has Performance 2 marks for the event. */
export const removePerformanceTwoSelection = (id: string) =>
  apiFetch<{ ok: true }>(`/performance-two/selections/${id}`, { method: "DELETE" });

/** eventId is required by the backend (400 "Please select an event" without it). */
export type AgeGroupSelectionInput = { ageGroupId: string; studentIds: string[]; eventId: string };

/** Sends students to Performance 2 for the given event of their age group. Safe to repeat. */
export const selectAgeGroupForPerformanceTwo = (input: AgeGroupSelectionInput) =>
  apiFetch<{ ageGroupId: string; created: number; selections: { id: string; studentId: string; eventId: string }[] }>(
    "/performance-two/age-group-selections",
    { method: "POST", body: input },
  );

/** Removes students from Performance 2 for the given event. 409 once any of them has P2 marks. */
export const removeAgeGroupFromPerformanceTwo = (input: AgeGroupSelectionInput) =>
  apiFetch<{ ageGroupId: string; removed: number }>("/performance-two/age-group-selections", {
    method: "DELETE",
    body: input,
  });
