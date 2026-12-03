import { apiFetch } from "./client";

// Mirrors wad-judging-be `/api/age-groups` (feature/age-groups).

export type AgeGroup = {
  id: string;
  name: string;
  /** The built-in "Open" group: listed first, cannot be deleted. */
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AgeGroupInput = { name: string };

/** The backend has no search param here - the default "Open" group is always first. */
export const listAgeGroups = () =>
  apiFetch<{ ageGroups: AgeGroup[] }>("/age-groups").then((res) => res.ageGroups);

export const createAgeGroup = (input: AgeGroupInput) =>
  apiFetch<{ ageGroup: AgeGroup }>("/age-groups", {
    method: "POST",
    body: input,
  }).then((res) => res.ageGroup);

export const updateAgeGroup = (id: string, input: AgeGroupInput) =>
  apiFetch<{ ageGroup: AgeGroup }>(`/age-groups/${id}`, {
    method: "PATCH",
    body: input,
  }).then((res) => res.ageGroup);

export const deleteAgeGroup = (id: string) =>
  apiFetch<{ ok: true }>(`/age-groups/${id}`, { method: "DELETE" });
