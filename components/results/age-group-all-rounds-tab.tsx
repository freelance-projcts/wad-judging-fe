"use client";

import {
  CheckCircleFilled,
  CloseOutlined,
  DownloadOutlined,
  FilterOutlined,
  PlusOutlined,
  TrophyFilled,
  UpOutlined,
} from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Empty,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
  Tag,
  Tooltip,
  type TableProps,
} from "antd";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import {
  getAgeGroupMarks,
  getAgeGroupOverview,
  type AgeGroupMarksItem,
  type AgeGroupOverviewItem,
  type AgeGroupOverviewResponse,
} from "@/lib/api/age-group-marks";
import { ApiError } from "@/lib/api/client";
import { listEvents } from "@/lib/api/events";
import type { MarkEntry } from "@/lib/api/marks";
import { listPerformances } from "@/lib/api/performances";
import {
  removeAgeGroupFromPerformanceTwo,
  selectAgeGroupForPerformanceTwo,
} from "@/lib/api/performance-two";
import { downloadCsv } from "@/lib/csv";
import { GENDER_OPTIONS, genderLabel, type Gender } from "@/lib/domain";
import { useAgeGroups } from "@/lib/hooks/use-age-groups";
import { useClubs } from "@/lib/hooks/use-clubs";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import { useGroupingMode } from "@/lib/hooks/use-grouping-mode";

const DASH = "—";
const DEFAULT_PAGE_SIZE = 20;

type Filters = {
  performanceId?: string;
  eventId?: string;
  ageGroupId?: string;
  clubId?: string;
  gender?: Gender;
  search?: string;
};

type ScoreKey = "dScore" | "e1Score" | "e2Score" | "e3Score" | "e4Score" | "penaltyScore" | "finalScore";

/**
 * The mark shown for a player: their best-scoring round for this performance +
 * event - the same score the backend ranks the list by (high to low).
 */
const bestMark = (s: AgeGroupMarksItem): MarkEntry | undefined =>
  s.marks.reduce<MarkEntry | undefined>(
    (best, m) => (!best || Number(m.finalScore) > Number(best.finalScore) ? m : best),
    undefined,
  );

const score = (mark: MarkEntry | undefined, key: ScoreKey) => {
  const n = mark ? Number.parseFloat(mark[key]) : Number.NaN;
  return Number.isFinite(n) ? n : null;
};

const fmt = (n: number | null | undefined) => (n == null ? DASH : n.toFixed(2));

const genderShort = (g: Gender) => (g === "MALE" ? "M" : g === "FEMALE" ? "F" : "O");

const SCORE_COLUMNS: { title: string; key: ScoreKey }[] = [
  { title: "D", key: "dScore" },
  { title: "E1", key: "e1Score" },
  { title: "E2", key: "e2Score" },
  { title: "E3", key: "e3Score" },
  { title: "E4", key: "e4Score" },
  { title: "P", key: "penaltyScore" },
];

const SelectedTag = ({ label = "Selected" }: { label?: string }) => (
  <Tag color="purple" icon={<CheckCircleFilled />} className="!m-0">
    {label}
  </Tag>
);

/**
 * All Rounds for the Age Group Tournament, backed by GET /age-groups/marks.
 *  - Event picked: that event's marks. With an age group picked too, players
 *    are sent to / removed from Performance 2 here, for that one event.
 *  - No event: the age-group overview - every event of the selected age group
 *    (default "Open") with each player's total, ranked high to low
 *    (read-only Performance 2 status).
 */
export const AgeGroupAllRoundsTab = () => {
  const groupingMode = useGroupingMode();
  const [filters, setFilters] = useState<Filters>({});
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const search = useDebouncedValue((filters.search ?? "").trim(), 300);

  const ageGroups = useAgeGroups();
  const clubs = useClubs();
  const performancesQuery = useQuery({ queryKey: ["performances"], queryFn: listPerformances });
  const eventsQuery = useQuery({ queryKey: ["events"], queryFn: () => listEvents() });

  const performances = useMemo(
    () => [...(performancesQuery.data ?? [])].sort((a, b) => a.order - b.order),
    [performancesQuery.data],
  );

  // Performance defaults to the first one. With no event picked, the age group
  // defaults to "Open" (the overview needs one); with an event it's an optional filter.
  const performanceId = filters.performanceId ?? performances[0]?.id;
  const eventId = filters.eventId;
  const isOverview = !eventId;
  const ageGroupId = filters.ageGroupId ?? (isOverview ? ageGroups.defaultAgeGroupId : undefined);

  // The Event dropdown lists the selected age group's events.
  const eventAgeGroup = (e: { ageGroupId: string | null }) => e.ageGroupId ?? ageGroups.defaultAgeGroupId;
  const events = (eventsQuery.data ?? []).filter((e) => !ageGroupId || eventAgeGroup(e) === ageGroupId);

  const commonKey = [groupingMode, performanceId, ageGroupId, filters.clubId, search, page, pageSize];

  const marksQuery = useQuery({
    queryKey: ["results", "age-group-marks", ...commonKey, eventId],
    queryFn: () =>
      getAgeGroupMarks({
        performanceId: performanceId!,
        eventId: eventId!,
        ageGroupId,
        clubId: filters.clubId,
        search: search || undefined,
        page,
        pageSize,
      }),
    enabled: Boolean(performanceId && eventId),
    placeholderData: keepPreviousData,
  });

  const overviewQuery = useQuery({
    queryKey: ["results", "age-group-overview", ...commonKey, filters.gender],
    queryFn: () =>
      getAgeGroupOverview({
        performanceId: performanceId!,
        ageGroupId,
        clubId: filters.clubId,
        gender: filters.gender,
        search: search || undefined,
        page,
        pageSize,
      }),
    enabled: isOverview && Boolean(performanceId && ageGroupId),
    placeholderData: keepPreviousData,
  });

  const activeQuery = isOverview ? overviewQuery : marksQuery;

  // Any filter change starts again from page 1.
  const updateFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };
  const changeAgeGroup = (value: string | undefined) => {
    // Drop an event that doesn't belong to the newly picked age group.
    const keepEvent = (eventsQuery.data ?? []).some(
      (e) => e.id === filters.eventId && (!value || eventAgeGroup(e) === value),
    );
    setFilters((f) => ({ ...f, ageGroupId: value, eventId: keepEvent ? f.eventId : undefined }));
    setPage(1);
  };

  // Sending players through to Performance 2 - per event. Only admins and
  // judges assigned to Performance 2 may do it, and only once performance,
  // age group AND event are all picked (the API needs ageGroupId + eventId).
  const { data: profile } = useCurrentUser();
  const performanceTwo = performances.find((p) => p.name === "Performance 2");
  const canSelectPerformanceTwo =
    Boolean(performanceTwo) &&
    (profile?.user.role === "ADMIN" || (profile?.performances ?? []).some((p) => p.id === performanceTwo?.id));
  const selectionAgeGroupId = filters.ageGroupId;
  const canEditSelection = canSelectPerformanceTwo && Boolean(performanceId && selectionAgeGroupId && eventId);

  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const refreshSelections = () => {
    queryClient.invalidateQueries({ queryKey: ["performance-two", "selections"] });
    queryClient.invalidateQueries({ queryKey: ["results"] });
  };
  const selectionInput = (student: AgeGroupMarksItem) => ({
    ageGroupId: selectionAgeGroupId!,
    studentIds: [student.id],
    eventId: eventId!,
  });
  const eventName = marksQuery.data?.eventName ?? "this event";
  const selectMutation = useMutation({
    mutationFn: (student: AgeGroupMarksItem) => selectAgeGroupForPerformanceTwo(selectionInput(student)),
    onSuccess: (_, student) => {
      refreshSelections();
      message.success(`${student.fullName} added to Performance 2 for ${eventName}.`);
    },
    onError: (err) => message.error(err instanceof ApiError ? err.message : "Could not add to Performance 2."),
  });
  const removeMutation = useMutation({
    mutationFn: (student: AgeGroupMarksItem) => removeAgeGroupFromPerformanceTwo(selectionInput(student)),
    onSuccess: (_, student) => {
      refreshSelections();
      message.success(`${student.fullName} removed from Performance 2 for ${eventName}.`);
    },
    onError: (err) =>
      message.error(err instanceof ApiError ? err.message : "Could not remove from Performance 2."),
  });

  // Overview: read-only Performance 2 status (selection happens per event).
  const renderOverviewPerformanceTwo = (s: AgeGroupOverviewItem) =>
    s.selectedForPerformanceTwo ? (
      <SelectedTag />
    ) : s.selectedEventCount > 0 ? (
      <SelectedTag label={`${s.selectedEventCount}/${s.eligibleEventCount} events`} />
    ) : (
      DASH
    );

  // Event view: Add to P2 / remove, when performance + age group + event are picked.
  const renderEventPerformanceTwo = (s: AgeGroupMarksItem) => {
    if (!canEditSelection) return s.selectedForPerformanceTwo ? <SelectedTag /> : DASH;
    if (s.selectedForPerformanceTwo) {
      return (
        <Space size={4}>
          <SelectedTag />
          <Popconfirm
            title="Remove from Performance 2?"
            description={`Removes them from Performance 2 for ${eventName}. Not possible once Performance 2 marks exist.`}
            okText="Remove"
            okButtonProps={{ danger: true }}
            onConfirm={() => removeMutation.mutateAsync(s).catch(() => undefined)}
          >
            <Tooltip title="Remove from Performance 2">
              <Button
                type="text"
                size="small"
                danger
                icon={<CloseOutlined />}
                aria-label={`Remove ${s.fullName} from Performance 2`}
                loading={removeMutation.isPending && removeMutation.variables?.id === s.id}
              />
            </Tooltip>
          </Popconfirm>
        </Space>
      );
    }
    return (
      <Tooltip title={`Adds them to Performance 2 for ${eventName}`}>
        <Button
          size="small"
          icon={<PlusOutlined />}
          loading={selectMutation.isPending && selectMutation.variables?.id === s.id}
          onClick={() => selectMutation.mutate(s)}
        >
          Add to P2
        </Button>
      </Tooltip>
    );
  };

  // ---- Event view columns (read-only Performance 2 status) ----
  const eventColumns: TableProps<AgeGroupMarksItem>["columns"] = [
    { title: "Id", dataIndex: "code", key: "code", width: 90 },
    { title: "Player Name", dataIndex: "fullName", key: "fullName", width: 200, ellipsis: true },
    { title: "Club", key: "club", width: 180, ellipsis: true, render: (_, s) => s.club?.name ?? DASH },
    {
      title: "Age Group",
      key: "ageGroup",
      width: 130,
      render: (_, s) => s.ageGroup?.name ?? ageGroups.ageGroupName(s.ageGroupId),
    },
    {
      title: "Round",
      key: "round",
      width: 70,
      align: "center",
      render: (_, s) => bestMark(s)?.round ?? DASH,
    },
    ...SCORE_COLUMNS.map(({ title, key }) => ({
      title,
      key,
      width: 70,
      align: "center" as const,
      render: (_: unknown, s: AgeGroupMarksItem) => fmt(score(bestMark(s), key)),
    })),
    {
      title: "Final Score",
      key: "finalScore",
      width: 110,
      align: "center",
      className: "bg-blue-50",
      render: (_, s) => {
        const final = score(bestMark(s), "finalScore");
        return <span className={final == null ? "text-slate-400" : "font-bold text-blue-700"}>{fmt(final)}</span>;
      },
    },
    {
      title: "Performance 2",
      key: "selected",
      width: canEditSelection ? 170 : 130,
      align: "center",
      render: (_, s) => renderEventPerformanceTwo(s),
    },
  ];

  // ---- Overview columns: one per event of the age group, then the total ----
  const overview: AgeGroupOverviewResponse | undefined = overviewQuery.data;
  const overviewEvents = overview?.events ?? [];
  const mixedGenders = new Set(overviewEvents.map((e) => e.gender)).size > 1;
  const rankOf = (index: number) => (page - 1) * pageSize + index + 1;

  const overviewColumns: TableProps<AgeGroupOverviewItem>["columns"] = [
    {
      title: "Rank",
      key: "rank",
      width: 64,
      align: "center",
      fixed: "left",
      render: (_, s, index) =>
        s.totalScore == null ? (
          DASH
        ) : rankOf(index) === 1 ? (
          <span className="inline-flex items-center gap-1 font-bold text-amber-500">
            <TrophyFilled /> 1
          </span>
        ) : (
          <span className="font-semibold text-slate-700">{rankOf(index)}</span>
        ),
    },
    { title: "Id", dataIndex: "code", key: "code", width: 110 },
    { title: "Player Name", dataIndex: "fullName", key: "fullName", width: 190, ellipsis: true },
    { title: "Club", key: "club", width: 170, ellipsis: true, render: (_, s) => s.club?.name ?? DASH },
    ...(mixedGenders
      ? [{ title: "Gender", key: "gender", width: 80, render: (_: unknown, s: AgeGroupOverviewItem) => genderLabel(s.gender) }]
      : []),
    ...overviewEvents.map((event) => ({
      title: mixedGenders ? `${event.name} (${genderShort(event.gender)})` : event.name,
      key: event.id,
      width: 110,
      align: "center" as const,
      render: (_: unknown, s: AgeGroupOverviewItem) => {
        const e = s.eventScores.find((x) => x.eventId === event.id);
        if (!e) return <span className="text-slate-300">{DASH}</span>;
        return (
          <span className={e.selectedForPerformanceTwo ? "font-medium text-purple-700" : undefined}>
            {fmt(e.finalScore)}
          </span>
        );
      },
    })),
    {
      title: "Total",
      key: "total",
      width: 100,
      align: "center",
      className: "bg-blue-50",
      render: (_, s) => (
        <span className={s.totalScore == null ? "text-slate-400" : "font-bold text-blue-700"}>{fmt(s.totalScore)}</span>
      ),
    },
    {
      title: "Events",
      key: "scored",
      width: 80,
      align: "center",
      render: (_, s) => `${s.scoredEventCount}/${s.eligibleEventCount}`,
    },
    {
      title: "Performance 2",
      key: "performanceTwo",
      width: 130,
      align: "center",
      render: (_, s) => renderOverviewPerformanceTwo(s),
    },
  ];

  const handleExport = () => {
    const club = filters.clubId ? clubs.clubName(filters.clubId) : null;
    if (isOverview && overview) {
      downloadCsv(
        `all-rounders-${overview.ageGroupName}.csv`,
        [
          "Rank",
          "Id",
          "Player Name",
          "Club",
          "Gender",
          ...overviewEvents.map((e) => `${e.name} (${genderShort(e.gender)})`),
          "Total",
          "Events Scored",
          "Performance 2",
        ],
        overview.items.map((s, i) => [
          s.totalScore == null ? "" : rankOf(i),
          s.code,
          s.fullName,
          s.club?.name ?? "",
          genderLabel(s.gender),
          ...overviewEvents.map((e) => {
            const sc = s.eventScores.find((x) => x.eventId === e.id);
            return sc ? fmt(sc.finalScore) : "";
          }),
          fmt(s.totalScore),
          `${s.scoredEventCount}/${s.eligibleEventCount}`,
          s.selectedForPerformanceTwo ? "Yes" : s.selectedEventCount > 0 ? `${s.selectedEventCount}/${s.eligibleEventCount}` : "No",
        ]),
        { type: `All Rounders - ${overview.performanceName} - ${overview.ageGroupName}`, gender: filters.gender, club },
      );
      return;
    }
    const data = marksQuery.data;
    downloadCsv(
      "all-rounders-age-groups.csv",
      ["Id", "Player Name", "Club", "Age Group", "Round", ...SCORE_COLUMNS.map((c) => c.title), "Final Score", "Selected for P2"],
      (data?.items ?? []).map((s) => {
        const mark = bestMark(s);
        return [
          s.code,
          s.fullName,
          s.club?.name ?? "",
          s.ageGroup?.name ?? "",
          mark?.round ?? "",
          ...SCORE_COLUMNS.map((c) => fmt(score(mark, c.key))),
          fmt(score(mark, "finalScore")),
          s.selectedForPerformanceTwo ? "Yes" : "No",
        ];
      }),
      { type: `All Rounders${data ? ` - ${data.performanceName} - ${data.eventName}` : ""}`, club },
    );
  };

  const pagination = {
    current: page,
    pageSize,
    total: activeQuery.data?.total ?? 0,
    showSizeChanger: true,
    pageSizeOptions: [10, 20, 50, 100],
    onChange: (nextPage: number, nextPageSize: number) => {
      setPage(nextPageSize !== pageSize ? 1 : nextPage);
      setPageSize(nextPageSize);
    },
    showTotal: (total: number, range: [number, number]) => `Showing ${range[0]}–${range[1]} of ${total} players`,
  };
  const loading = activeQuery.isFetching || performancesQuery.isLoading || eventsQuery.isLoading || ageGroups.isLoading;
  const emptyText = <Empty description="No players found for these filters" />;

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <Button icon={<FilterOutlined />} onClick={() => setFiltersOpen((v) => !v)}>
          Filter
          <UpOutlined
            className="ml-1 transition-transform duration-200"
            style={{ fontSize: 10, transform: filtersOpen ? "rotate(0deg)" : "rotate(180deg)" }}
          />
        </Button>
        {isOverview && overview ? (
          <span className="text-sm text-slate-600">
            <span className="font-semibold text-slate-800">{overview.performanceName}</span> · All{" "}
            <span className="font-semibold text-slate-800">{overview.ageGroupName}</span> events ({overviewEvents.length})
          </span>
        ) : !isOverview && marksQuery.data ? (
          <span className="text-sm text-slate-600">
            <span className="font-semibold text-slate-800">{marksQuery.data.performanceName}</span> ·{" "}
            {marksQuery.data.eventName}
          </span>
        ) : null}
        <Button
          icon={<DownloadOutlined />}
          className="ml-auto"
          disabled={(activeQuery.data?.items.length ?? 0) === 0}
          onClick={handleExport}
        >
          Export CSV
        </Button>
      </div>

      {/* Filter panel */}
      <div
        className="overflow-hidden transition-all duration-300 ease-in-out"
        style={{ maxHeight: filtersOpen ? 240 : 0, opacity: filtersOpen ? 1 : 0 }}
      >
        <div className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-4">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Performance</span>
            <Select
              placeholder="Select performance"
              className="w-44"
              loading={performancesQuery.isLoading}
              options={performances.map((p) => ({ label: p.name, value: p.id }))}
              value={performanceId}
              onChange={(v) => updateFilter("performanceId", v)}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Age Group</span>
            <Select
              allowClear={!isOverview}
              showSearch={{ optionFilterProp: "label" }}
              placeholder="All age groups"
              className="w-44"
              options={ageGroups.options}
              loading={ageGroups.isLoading}
              value={ageGroupId}
              onChange={(v) => changeAgeGroup(v)}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Event</span>
            <Select
              allowClear
              showSearch={{ optionFilterProp: "label" }}
              placeholder="All events"
              className="w-56"
              loading={eventsQuery.isLoading}
              options={events.map((e) => ({
                label: `${e.name} (${genderShort(e.gender)})${ageGroupId ? "" : ` · ${ageGroups.ageGroupName(eventAgeGroup(e))}`}`,
                value: e.id,
              }))}
              value={eventId}
              onChange={(v) => updateFilter("eventId", v)}
            />
          </label>
          {isOverview ? (
            <label className="flex flex-col gap-1">
              <span className="text-xs font-medium text-slate-600">Gender</span>
              <Select
                allowClear
                placeholder="All genders"
                className="w-36"
                options={GENDER_OPTIONS}
                value={filters.gender}
                onChange={(v) => updateFilter("gender", v)}
              />
            </label>
          ) : null}
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Club</span>
            <Select
              allowClear
              showSearch={{ optionFilterProp: "label" }}
              placeholder="All clubs"
              className="w-48"
              options={clubs.options}
              loading={clubs.isLoading}
              value={filters.clubId}
              onChange={(v) => updateFilter("clubId", v)}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-slate-600">Name / Id</span>
            <Input
              allowClear
              placeholder="Search player"
              className="w-44"
              value={filters.search ?? ""}
              onChange={(e) => updateFilter("search", e.target.value)}
            />
          </label>
          <Button
            className="ml-auto"
            onClick={() => {
              setFilters({});
              setPage(1);
            }}
          >
            Reset
          </Button>
        </div>
      </div>

      {isOverview ? (
        <p className="text-xs text-slate-500">
          Ranked by the total of each player&apos;s best score in every event of the age group.
          {" "}Purple scores = selected for Performance 2. Pick an event to see its detailed marks
          {canSelectPerformanceTwo ? " and add players to Performance 2" : ""}.
        </p>
      ) : canSelectPerformanceTwo && !selectionAgeGroupId ? (
        <p className="text-xs text-slate-500">Select an age group to add players to Performance 2 for this event.</p>
      ) : null}

      {activeQuery.isError ? (
        <Alert
          type="error"
          showIcon
          message="Could not load results."
          description={activeQuery.error instanceof ApiError ? activeQuery.error.message : undefined}
          action={
            <Button size="small" onClick={() => activeQuery.refetch()}>
              Retry
            </Button>
          }
        />
      ) : !performancesQuery.isLoading && !performanceId ? (
        <Empty description="Add a performance to see results" />
      ) : isOverview ? (
        <Table<AgeGroupOverviewItem>
          columns={overviewColumns}
          dataSource={overview?.items ?? []}
          rowKey="id"
          size="small"
          bordered
          loading={loading}
          scroll={{ x: "max-content" }}
          locale={{
            emptyText:
              overview && overviewEvents.length === 0 ? (
                <Empty description={`No events in ${overview.ageGroupName} yet`} />
              ) : (
                emptyText
              ),
          }}
          pagination={pagination}
        />
      ) : (
        <Table<AgeGroupMarksItem>
          columns={eventColumns}
          dataSource={marksQuery.data?.items ?? []}
          rowKey="id"
          size="small"
          bordered
          loading={loading}
          scroll={{ x: "max-content" }}
          locale={{ emptyText }}
          pagination={pagination}
        />
      )}
    </div>
  );
};
