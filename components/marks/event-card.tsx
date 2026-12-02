"use client";

import { CalendarOutlined } from "@ant-design/icons";

import { TINTS } from "@/constants/brand";
import { genderLabel, type Gender } from "./types";

// Reuses the app's existing tint tokens (navy/magenta/gold) instead of
// inventing new colors, so this matches the Gender tag elsewhere.
const GENDER_TINT: Record<Gender, (typeof TINTS)[number]> = {
  MALE: TINTS[0],
  FEMALE: TINTS[3],
  OTHER: TINTS[4],
};

type EventCardProps = {
  name: string;
  gender: Gender;
  /** Omit for a plain display tile (e.g. a dashboard summary) instead of a selector. */
  onClick?: () => void;
  /** Age Group mode: a coloured badge + top stripe naming the event's age group. */
  badge?: { label: string; color: string; bg: string };
};

export const EventCard = ({ name, gender, onClick, badge }: EventCardProps) => {
  const tint = GENDER_TINT[gender];

  const content = (
    <>
      {badge ? (
        <>
          <span
            aria-hidden
            className="absolute inset-x-0 top-0 h-1"
            style={{ backgroundColor: badge.color }}
          />
          <span
            className="absolute right-4 top-4 rounded-full px-2.5 py-0.5 text-xs font-semibold"
            style={{ color: badge.color, backgroundColor: badge.bg }}
          >
            {badge.label}
          </span>
        </>
      ) : null}
      <span
        className="grid h-12 w-12 place-items-center rounded-xl transition-transform group-hover:scale-110"
        style={{ backgroundColor: tint.bg }}
      >
        <CalendarOutlined style={{ color: tint.color, fontSize: 22 }} />
      </span>
      <div className="min-w-0">
        <p className="truncate text-base font-semibold text-slate-800">{name}</p>
        <p className="mt-0.5 text-sm font-medium" style={{ color: tint.color }}>
          {genderLabel(gender)}
        </p>
      </div>
    </>
  );

  if (!onClick) {
    return (
      <div className="group relative flex flex-col items-start gap-3 overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative flex cursor-pointer flex-col items-start gap-3 overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-slate-300 hover:shadow-md"
    >
      {content}
    </button>
  );
};
