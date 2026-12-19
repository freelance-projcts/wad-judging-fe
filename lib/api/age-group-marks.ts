import type { MarkEntry } from "./marks";
import type { PagedResult, Student } from "./students";
import { apiFetch } from "./client";

/** Every score averaged across the rounds entered (one round = that round's own scores). */
export type AverageMark = {
  /** How many rounds the averages cover. */
  rounds: number;
  d: number;
  e1: number;
  e2: number;
  e3: number;
  e4: number;
  p: number;
  finalScore: number;
};

export type AgeGroupMarksItem = Student & {
  club: { id: string; name: string } | null;
  ageGroup: { id: string; name: string; isDefault: boolean } | null;
  /** This student's marks for the chosen performance + event (one per round). */
  marks: (MarkEntry & { pendingEditRequest?: boolean })[];
  /** Null until the student has at least one round entered. */
  averageMark: AverageMark | null;
  selectedForPerformanceTwo: boolean;
};

export type AgeGroupMarksResponse = PagedResult<AgeGroupMarksItem> & {
  mode: "EVENT";
  eventId: string;
  eventName: string;
  performanceId: string;
  performanceName: string;
};

export type AgeGroupMarksQuery = {
  performanceId: string;
  eventId: string;
  ageGroupId?: string;
  clubId?: string;
  search?: string;
  page?: number;
  pageSize?: number;
};

/** Marks roster for the Age Group Tournament (x-grouping-mode: 3). */
export const getAgeGroupMarks = (query: AgeGroupMarksQuery) =>
  apiFetch<AgeGroupMarksResponse>("/age-groups/marks", { query });

/** One event's round-averaged final score for a student in the age-group overview. */
export type AgeGroupEventScore = {
  eventId: string;
  finalScore: number | null;
  selectedForPerformanceTwo: boolean;
};

export type AgeGroupOverviewItem = Student & {
  club: { id: string; name: string } | null;
  ageGroup: { id: string; name: string; isDefault: boolean } | null;
  /** Only the age group's events of the student's own gender. */
  eventScores: AgeGroupEventScore[];
  totalScore: number | null;
  scoredEventCount: number;
  eligibleEventCount: number;
  selectedEventCount: number;
  /** Selected for Performance 2 in every one of their eligible events. */
  selectedForPerformanceTwo: boolean;
};

export type AgeGroupOverviewResponse = PagedResult<AgeGroupOverviewItem> & {
  mode: "AGE_GROUP";
  ageGroupId: string;
  ageGroupName: string;
  performanceId: string;
  performanceName: string;
  events: { id: string; name: string; gender: Student["gender"] }[];
};

export type AgeGroupOverviewQuery = {
  performanceId: string;
  /** Omitted = the default "Open" group. */
  ageGroupId?: string;
  clubId?: string;
  gender?: Student["gender"];
  search?: string;
  page?: number;
  pageSize?: number;
};

/**
 * Same endpoint without eventId: every event of one age group side by side,
 * ranked by each student's total across them (high to low).
 */
export const getAgeGroupOverview = (query: AgeGroupOverviewQuery) =>
  apiFetch<AgeGroupOverviewResponse>("/age-groups/marks", { query });
