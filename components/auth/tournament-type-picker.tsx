"use client";

import { CheckCircleFilled, ShopOutlined, TeamOutlined, TrophyOutlined } from "@ant-design/icons";
import type { ComponentType, CSSProperties } from "react";

import { BRAND } from "@/constants/brand";
import { GROUPING_MODE, type GroupingMode } from "@/lib/api/grouping-mode";

type Option = {
  value: GroupingMode;
  title: string;
  hint: string;
  icon: ComponentType;
};

const OPTIONS: Option[] = [
  {
    value: GROUPING_MODE.SCHOOL,
    title: "National Sports Festival",
    hint: "Players grouped by province",
    icon: TrophyOutlined,
  },
  {
    value: GROUPING_MODE.CLUB,
    title: "Club Tournament",
    hint: "Players grouped by club",
    icon: ShopOutlined,
  },
  {
    value: GROUPING_MODE.AGE_GROUP,
    title: "Age Group Tournament",
    hint: "Club players ranked by age group",
    icon: TeamOutlined,
  },
];

type TournamentTypePickerProps = {
  /** Injected by antd Form.Item. */
  value?: GroupingMode;
  onChange?: (value: GroupingMode) => void;
};

/**
 * A compact row of selectable tiles for the tournament type (kept short so
 * the login form fits on laptop screens without scrolling). Each tile wraps a
 * real (visually hidden) radio input, so arrow keys, focus and screen readers
 * behave like a normal radio group. The selected option's hint shows below.
 */
export const TournamentTypePicker = ({ value, onChange }: TournamentTypePickerProps) => {
  const selectedOption = OPTIONS.find((o) => o.value === value);
  return (
    <div>
      <div role="radiogroup" aria-label="Tournament type" className="grid grid-cols-3 gap-2">
        {OPTIONS.map(({ value: optionValue, title, hint, icon: Icon }) => {
          const selected = value === optionValue;
          return (
            <label
              key={optionValue}
              title={hint}
              className={[
                "group relative flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-1.5 py-2.5 text-center transition-all",
                "has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-300 has-[:focus-visible]:ring-offset-1",
                selected
                  ? "border-[color:var(--brand)] bg-blue-50/70 shadow-sm"
                  : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50",
              ].join(" ")}
              style={{ "--brand": BRAND.primary } as CSSProperties}
            >
              <input
                type="radio"
                name="tournament-type"
                value={optionValue}
                checked={selected}
                onChange={() => onChange?.(optionValue)}
                className="sr-only"
              />
              <CheckCircleFilled
                aria-hidden
                className={[
                  "absolute right-1.5 top-1.5 text-sm transition-opacity",
                  selected ? "opacity-100" : "opacity-0",
                ].join(" ")}
                style={{ color: BRAND.primary }}
              />
              <span
                className={[
                  "grid h-8 w-8 place-items-center rounded-lg text-base transition-colors",
                  selected ? "text-white" : "bg-slate-100 text-slate-500 group-hover:text-slate-700",
                ].join(" ")}
                style={selected ? { backgroundColor: BRAND.primary } : undefined}
              >
                <Icon />
              </span>
              <span
                className={[
                  "text-xs font-semibold leading-tight",
                  selected ? "text-[color:var(--brand)]" : "text-slate-700",
                ].join(" ")}
              >
                {title}
              </span>
            </label>
          );
        })}
      </div>
      {selectedOption ? (
        <p className="mt-1.5 text-xs text-slate-500">{selectedOption.hint}</p>
      ) : null}
    </div>
  );
};
