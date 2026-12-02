"use client";

import {
  ArrowLeftOutlined,
  FilterOutlined,
  FormOutlined,
  SendOutlined,
  UpOutlined,
  TeamOutlined,
  PlusOutlined,
  CheckCircleFilled,
  CloseOutlined,
} from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Popconfirm,
  Empty,
  Select,
  Space,
  Spin,
  Table,
  Tabs,
  Tag,
  Tooltip,
  type TableProps,
} from "antd";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { AddMarkModal } from "./add-mark-modal";
import { EventCard } from "./event-card";
import { TINTS } from "@/constants/brand";
import { SendEditRequestModal } from "./send-edit-request-modal";
import {
  GENDER_OPTIONS,
  PROVINCE_OPTIONS,
  genderLabel,
  provinceLabel,
  teamLabel,
  type Gender,
  type Province,
  type Student,
} from "./types";
import { listEvents } from "@/lib/api/events";
import { listStudents } from "@/lib/api/students";
import {
  listPerformanceTwoSelections,
  removePerformanceTwoSelection,
  selectForPerformanceTwo,
  type PerformanceTwoSelection,
} from "@/lib/api/performance-two";
import { listPerformances } from "@/lib/api/performances";
import { getTopEightResults } from "@/lib/api/results";
import { toOverallTopEightRanking } from "@/lib/results-ranking";
import { ApiError } from "@/lib/api/client";
import { useCurrentUser } from "@/lib/hooks/use-current-user";
import { useClubs } from "@/lib/hooks/use-clubs";
import { useGroupingMode } from "@/lib/hooks/use-grouping-mode";
import { useAgeGroups } from "@/lib/hooks/use-age-groups";
import { GROUPING_MODE, isClubGroupingMode } from "@/lib/api/grouping-mode";

type Filters = { gender?: Gender; province?: Province; clubId?: string };

// Each age group gets its own accent (cycled from the brand tints), kept
// distinct from the navy/magenta used for gender on the event cards.
const AGE_GROUP_TINTS = [TINTS[1], TINTS[2], TINTS[4], TINTS[5], TINTS[0], TINTS[3]];
const ageGroupTint = (index: number) => AGE_GROUP_TINTS[index % AGE_GROUP_TINTS.length];

type Tint = { color: string; bg: string };

const AgeGroupChip = ({
  label,
  count,
  active,
  tint,
  onClick,
}: {
  label: string;
  count: number;
  active: boolean;
  tint: Tint;
  onClick: () => void;
}) => (
  <button
    type="button"
    role="tab"
    aria-selected={active}
    onClick={onClick}
    className="inline-flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition hover:shadow-sm"
    style={
      active
        ? { backgroundColor: tint.color, borderColor: tint.color, color: "#fff" }
        : { backgroundColor: "#fff", borderColor: "#E2E8F0", color: tint.color }
    }
  >
    <span
      aria-hidden
      className="h-2 w-2 rounded-full"
      style={{ backgroundColor: active ? "#fff" : tint.color }}
    />
    {label}
    <span
      className="rounded-full px-1.5 text-xs"
      style={active ? { backgroundColor: "rgba(255,255,255,0.25)" } : { backgroundColor: tint.bg }}
    >
      {count}
    </span>
  </button>
);

export const MarksFeature = () => {
  const { data: profile } = useCurrentUser();
  const isAdmin = profile?.user.role === "ADMIN";
  const groupingMode = useGroupingMode();
  const isClubMode = isClubGroupingMode(groupingMode);
  const clubs = useClubs({ enabled: isClubMode });
  const isAgeGroupMode = groupingMode === GROUPING_MODE.AGE_GROUP;
  const ageGroups = useAgeGroups({ enabled: isAgeGroupMode });

  // Both tabs are always shown regardless of role or assignment, so every
  // real Performance record is fetched up front - the ids are needed
  // whichever tab is picked.
  const performancesQuery = useQuery({
    queryKey: ["performances"],
    queryFn: listPerformances,
  });
  const availablePerformances = performancesQuery.data ?? [];
  const performanceOne = availablePerformances.find((p) => p.name === "Performance 1");

  // Performance 1 is the default tab until the user picks the other one.
  const [performanceOverride, setPerformanceOverride] = useState<string | null>(null);
  const performanceId =
    performanceOverride ?? performanceOne?.id ?? availablePerformances[0]?.id ?? null;
  const activePerformance = availablePerformances.find((p) => p.id === performanceId) ?? null;
  // Performance 2 only ever works with Performance 1's qualifiers for the same
  // event - so the roster shown here is filtered down to Performance 1's
  // overall top 10 (ordered by score) instead of every registered student.
  const isPerformanceTwo = activePerformance?.name === "Performance 2";

  const eventsQuery = useQuery({ queryKey: ["events"], queryFn: () => listEvents() });
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const selectedEvent = eventsQuery.data?.find((e) => e.id === selectedEventId) ?? null;

  // Age Group mode lists events under their age group (default "Open" first,
  // then by name - the backend's order); other modes show one flat grid.
  const [ageGroupFilter, setAgeGroupFilter] = useState<string | null>(null);
  const eventSections = (() => {
    const events = eventsQuery.data ?? [];
    if (!isAgeGroupMode) return [{ id: "all", title: null as string | null, isDefault: false, tint: AGE_GROUP_TINTS[0], events }];
    const fallbackId = ageGroups.defaultAgeGroupId ?? "__none__";
    const order = ageGroups.ageGroups.map((g) => g.id);
    const byGroup = new Map<string, typeof events>();
    for (const e of events) {
      const key = e.ageGroupId ?? fallbackId;
      byGroup.set(key, [...(byGroup.get(key) ?? []), e]);
    }
    const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
    return [...byGroup.entries()]
      .sort(([a], [b]) => rank(a) - rank(b))
      .map(([id, list]) => ({
        id,
        title: id === "__none__" ? "Open" : ageGroups.ageGroupName(id),
        isDefault: id === fallbackId,
        tint: ageGroupTint(rank(id)),
        events: list,
      }));
  })();
  const visibleSections = ageGroupFilter
    ? eventSections.filter((s) => s.id === ageGroupFilter)
    : eventSections;
  const selectedEventSection = selectedEvent
    ? eventSections.find((s) => s.events.some((e) => e.id === selectedEvent.id))
    : undefined;

  const [filters, setFilters] = useState<Filters>({});
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // A freshly-picked event defaults the gender filter to its own gender —
  // events are gender-specific, so this is almost always what's wanted. Adjusted
  // during render (not an effect) so it takes effect before the students query fires.
  const [lastEventId, setLastEventId] = useState<string | null>(null);
  if (selectedEventId !== lastEventId) {
    setLastEventId(selectedEventId);
    setFilters(selectedEvent ? { gender: selectedEvent.gender } : {});
    setPage(1);
    setPerformanceOverride(null);
  }

  // Performance 2 only opens up once an admin marks the event's first round
  // complete (Event.status → PERFORMANCE_1_COMPLETE) — Performance 1 is always open.
  const performanceTwoLocked = selectedEvent?.status !== "PERFORMANCE_1_COMPLETE";

  const [markStudent, setMarkStudent] = useState<Student | null>(null);
  const [editRequestStudent, setEditRequestStudent] = useState<Student | null>(null);

  // Performance 2's roster is filtered client-side to a small qualifier set,
  // so it fetches every matching student up front instead of a server page.
  // Only the active mode's grouping filter is sent (province OR club).
  // Age Group mode: narrow the roster to the clicked event's age group
  // (including the default "Open" group).
  const eventAgeGroupId = isAgeGroupMode ? (selectedEvent?.ageGroupId ?? undefined) : undefined;
  const groupFilter = isClubMode
    ? { clubId: filters.clubId, ageGroupId: eventAgeGroupId }
    : { province: filters.province };
  const performanceTwo = availablePerformances.find((p) => p.name === "Performance 2");
  const canSelectPerformanceTwo =
    isAgeGroupMode &&
    Boolean(performanceTwo) &&
    (isAdmin || (profile?.performances ?? []).some((p) => p.id === performanceTwo?.id));
  // Age Group mode: Performance 2's roster is GET /performance-two/selections
  // only - /students and the top-10 results are not used for it.
  const usesSelectionRoster = isPerformanceTwo && isAgeGroupMode;
  const studentsQuery = useQuery({
    queryKey: [
      "students",
      {
        groupingMode,
        page,
        pageSize,
        gender: filters.gender,
        ...groupFilter,
        isPerformanceTwo,
      },
    ],
    queryFn: () =>
      listStudents(
        isPerformanceTwo
          ? { pageSize: 1000, gender: filters.gender, ...groupFilter }
          : { page, pageSize, gender: filters.gender, ...groupFilter },
      ),
    // Age Group mode's Performance 2 roster comes from the selections list instead.
    enabled: Boolean(selectedEvent) && !usesSelectionRoster,
    placeholderData: (previous) => previous,
  });

  // Age Group mode: judges hand-pick who goes through to Performance 2 per
  // event (POST /performance-two/selections). Only admins and judges assigned
  // to Performance 2 may read or change the selections.
  // GET /performance-two/selections?eventId&ageGroupId&clubId - the same list
  // drives the "Add to P2" column (Performance 1 tab) and IS the roster on the
  // Performance 2 tab.
  const selectionsQuery = useQuery({
    queryKey: ["performance-two", "selections", selectedEvent?.id, eventAgeGroupId, filters.clubId],
    queryFn: () =>
      listPerformanceTwoSelections({
        eventId: selectedEvent!.id,
        ageGroupId: eventAgeGroupId,
        clubId: filters.clubId,
      }),
    // Performance 1 tab: only for the "Add to P2" column. Performance 2 tab: the roster.
    enabled: Boolean(selectedEvent) && (canSelectPerformanceTwo || usesSelectionRoster),
    placeholderData: (previous) => previous,
  });
  const selectionByStudent = new Map<string, PerformanceTwoSelection>(
    (selectionsQuery.data ?? []).map((sel) => [sel.studentId, sel]),
  );

  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const refreshSelections = () => {
    queryClient.invalidateQueries({ queryKey: ["performance-two", "selections"] });
    queryClient.invalidateQueries({ queryKey: ["results"] });
  };
  const selectMutation = useMutation({
    mutationFn: (student: Student) =>
      selectForPerformanceTwo({ eventId: selectedEvent!.id, studentIds: [student.id] }),
    onSuccess: (_, student) => {
      refreshSelections();
      message.success(`${student.fullName} added to Performance 2.`);
    },
    onError: (err) =>
      message.error(err instanceof ApiError ? err.message : "Could not add to Performance 2."),
  });
  const removeMutation = useMutation({
    mutationFn: (selection: PerformanceTwoSelection) => removePerformanceTwoSelection(selection.id),
    onSuccess: () => {
      refreshSelections();
      message.success("Removed from Performance 2.");
    },
    onError: (err) =>
      message.error(err instanceof ApiError ? err.message : "Could not remove from Performance 2."),
  });

  // Performance 1's overall top 8 (+ ties) for this event, used to gate who's
  // shown when Performance 2 is selected. Only fetched when it's actually needed.
  const topEightQuery = useQuery({
    queryKey: ["results", "top-8", selectedEvent?.id],
    queryFn: () => getTopEightResults(selectedEvent!.id),
    enabled: Boolean(selectedEvent) && isPerformanceTwo && !isAgeGroupMode,
  });
  // Club mode: the backend already returns one flat top 10 (+ties) across
  // all clubs. Province mode: flatten the per-province buckets and take the
  // overall top 10.
  // Age Group mode: Performance 2's roster is exactly the students sent
  // through with "Add to P2" (in the order they were added).
  const qualifiedStudentIds = usesSelectionRoster
    ? new Set([...(selectionsQuery.data ?? [])].reverse().map((sel) => sel.studentId))
    : isPerformanceTwo
    ? new Set(
        topEightQuery.data?.groupBy === "CLUB"
          ? topEightQuery.data.students.map((s) => s.studentId)
          : toOverallTopEightRanking(topEightQuery.data?.provinces ?? [])
              .slice(0, 10)
              .map((r) => r.studentId),
      )
    : null;


  const updateFilter = <K extends keyof Filters>(key: K, value: Filters[K]) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  const columns: TableProps<Student>["columns"] = [
    { title: "Id", dataIndex: "code", key: "code" },
    {
      title: "Name",
      dataIndex: "fullName",
      key: "fullName",
      sorter: (a, b) => a.fullName.localeCompare(b.fullName),
    },
    {
      title: "Gender",
      dataIndex: "gender",
      key: "gender",
      render: (gender: Gender) => genderLabel(gender),
    },
    {
      title: "Team",
      dataIndex: "team",
      key: "team",
      render: (team: Student["team"]) => (
        <Tag color={team ? "blue" : "default"}>{teamLabel(team)}</Tag>
      ),
    },
    isClubMode
      ? {
          title: "Club",
          dataIndex: "clubId",
          key: "clubId",
          render: (clubId: string | null) => clubs.clubName(clubId),
        }
      : {
          title: "Province",
          dataIndex: "province",
          key: "province",
          render: (province: Province | null) => provinceLabel(province),
        },
    ...(canSelectPerformanceTwo && !isPerformanceTwo
      ? [
          {
            title: "Performance 2",
            key: "performanceTwo",
            width: 170,
            render: (_: unknown, student: Student) => {
              const selection = selectionByStudent.get(student.id);
              if (selectionsQuery.isLoading) return <Spin size="small" />;
              if (selection) {
                return (
                  <Space size={4}>
                    <Tag color="purple" icon={<CheckCircleFilled />} className="!m-0">
                      Added
                    </Tag>
                    <Popconfirm
                      title="Remove from Performance 2?"
                      description="Not possible once Performance 2 marks exist."
                      okText="Remove"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => removeMutation.mutateAsync(selection).catch(() => undefined)}
                    >
                      <Tooltip title="Remove from Performance 2">
                        <Button
                          type="text"
                          size="small"
                          danger
                          icon={<CloseOutlined />}
                          aria-label={`Remove ${student.fullName} from Performance 2`}
                          loading={removeMutation.isPending && removeMutation.variables?.id === selection.id}
                        />
                      </Tooltip>
                    </Popconfirm>
                  </Space>
                );
              }
              return (
                <Button
                  size="small"
                  icon={<PlusOutlined />}
                  loading={selectMutation.isPending && selectMutation.variables?.id === student.id}
                  onClick={() => selectMutation.mutate(student)}
                >
                  Add to P2
                </Button>
              );
            },
          },
        ]
      : []),
    {
      title: "Actions",
      key: "actions",
      width: isAdmin ? 96 : 140,
      render: (_: unknown, student: Student) => (
        <Space>
          <Tooltip title="Add Marks">
            <Button
              type="text"
              size="small"
              icon={<FormOutlined />}
              onClick={() => setMarkStudent(student)}
            />
          </Tooltip>
          {!isAdmin ? (
            <Tooltip title="Send Edit Request">
              <Button
                type="text"
                size="small"
                icon={<SendOutlined />}
                onClick={() => setEditRequestStudent(student)}
              />
            </Tooltip>
          ) : null}
        </Space>
      ),
    },
  ];

  // Age Group mode, Performance 2: the selected players, oldest selection first.
  const selectedStudents: Student[] = [...(selectionsQuery.data ?? [])]
    .reverse()
    .map((sel) => sel.student)
    .filter((s) => !filters.gender || s.gender === filters.gender);
  const allFetchedStudents = usesSelectionRoster ? selectedStudents : (studentsQuery.data?.items ?? []);
  // Keep Performance 2's roster in Performance 1 score order (the Set was built best-first).
  const qualifiedOrder = qualifiedStudentIds ? [...qualifiedStudentIds] : [];
  const students = qualifiedStudentIds
    ? allFetchedStudents
        .filter((s) => qualifiedStudentIds.has(s.id))
        .sort((a, b) => qualifiedOrder.indexOf(a.id) - qualifiedOrder.indexOf(b.id))
    : allFetchedStudents;
  const total = qualifiedStudentIds ? students.length : (studentsQuery.data?.total ?? 0);

  return (
    <div className="mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Add Marks</h1>
      </div>

      {!performancesQuery.isLoading && availablePerformances.length === 0 ? (
        <Alert type="warning" showIcon message="No performances exist yet." />
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {!selectedEvent ? (
          <>
            <h2 className="mb-4 text-lg font-semibold text-slate-800">Select an event</h2>
            {eventsQuery.isError ? (
              <Alert
                type="error"
                showIcon
                message="Could not load events."
                description={
                  eventsQuery.error instanceof ApiError ? eventsQuery.error.message : undefined
                }
              />
            ) : eventsQuery.isLoading ? (
              <div className="flex justify-center py-10">
                <Spin />
              </div>
            ) : (eventsQuery.data ?? []).length === 0 ? (
              <Empty description="No events yet" />
            ) : (
              <div className="space-y-6">
                {isAgeGroupMode && eventSections.length > 1 ? (
                  <div className="flex flex-wrap gap-2" role="tablist" aria-label="Age groups">
                    <AgeGroupChip
                      label="All age groups"
                      count={eventsQuery.data!.length}
                      active={!ageGroupFilter}
                      tint={{ color: "#334155", bg: "#F1F5F9" }}
                      onClick={() => setAgeGroupFilter(null)}
                    />
                    {eventSections.map((section) => (
                      <AgeGroupChip
                        key={section.id}
                        label={section.title ?? ""}
                        count={section.events.length}
                        active={ageGroupFilter === section.id}
                        tint={section.tint}
                        onClick={() => setAgeGroupFilter(section.id)}
                      />
                    ))}
                  </div>
                ) : null}
                {visibleSections.map((section) => (
                  <section key={section.id}>
                    {section.title ? (
                      <div
                        className="mb-4 flex items-center gap-3 rounded-xl border-l-4 px-4 py-3"
                        style={{ backgroundColor: section.tint.bg, borderColor: section.tint.color }}
                      >
                        <span
                          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg text-white shadow-sm"
                          style={{ backgroundColor: section.tint.color }}
                        >
                          <TeamOutlined />
                        </span>
                        <div className="min-w-0">
                          <h3 className="text-lg font-bold leading-tight" style={{ color: section.tint.color }}>
                            {section.title}
                          </h3>
                          <p className="text-xs text-slate-600">
                            {section.isDefault
                              ? "Open to every age group"
                              : `Only ${section.title} players can compete`}
                          </p>
                        </div>
                        <span
                          className="ml-auto shrink-0 rounded-full bg-white px-3 py-1 text-xs font-semibold shadow-sm"
                          style={{ color: section.tint.color }}
                        >
                          {section.events.length} event{section.events.length === 1 ? "" : "s"}
                        </span>
                      </div>
                    ) : null}
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                      {section.events.map((event) => (
                        <EventCard
                          key={event.id}
                          name={event.name}
                          gender={event.gender}
                          badge={
                            section.title
                              ? { label: section.title, color: section.tint.color, bg: section.tint.bg }
                              : undefined
                          }
                          onClick={() => setSelectedEventId(event.id)}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <Tabs
              type="card"
              activeKey={performanceId ?? undefined}
              onChange={setPerformanceOverride}
              items={availablePerformances
                .slice()
                .sort((a, b) => a.order - b.order)
                .map((p) => ({
                  key: p.id,
                  label: p.name,
                  disabled: p.name === "Performance 2" && performanceTwoLocked,
                }))}
            />

            {performanceTwoLocked && availablePerformances.some((p) => p.name === "Performance 2") ? (
              <Alert
                type="warning"
                showIcon
                message="Performance 2 opens once this event's Performance 1 is marked complete."
                className="mt-3!"
              />
            ) : null}

            {/* Toolbar */}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Button icon={<ArrowLeftOutlined />} onClick={() => setSelectedEventId(null)}>
                Back to events
              </Button>
              <h2 className="text-base font-semibold text-slate-800">{selectedEvent.name}</h2>
              {isAgeGroupMode && selectedEventSection?.title ? (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                  style={{ color: selectedEventSection.tint.color, backgroundColor: selectedEventSection.tint.bg }}
                >
                  <TeamOutlined />
                  {selectedEventSection.title}
                </span>
              ) : null}
              <Button
                icon={<FilterOutlined />}
                className="ml-auto"
                onClick={() => setFiltersOpen((v) => !v)}
              >
                Filter
                <UpOutlined
                  className="ml-1 transition-transform duration-200"
                  style={{
                    fontSize: 10,
                    transform: filtersOpen ? "rotate(0deg)" : "rotate(180deg)",
                  }}
                />
              </Button>
            </div>

            {/* Filter panel */}
            <div
              className="overflow-hidden transition-all duration-300 ease-in-out"
              style={{ maxHeight: filtersOpen ? 200 : 0, opacity: filtersOpen ? 1 : 0 }}
            >
              <div className="mt-3 flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-4">
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-slate-600">Gender</span>
                  <Select
                    allowClear
                    placeholder="All genders"
                    className="w-40"
                    options={GENDER_OPTIONS}
                    value={filters.gender}
                    onChange={(gender) => updateFilter("gender", gender)}
                  />
                </label>

                {isClubMode ? (
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-slate-600">Club</span>
                    <Select
                      allowClear
                      showSearch={{ optionFilterProp: "label" }}
                      placeholder="All clubs"
                      className="w-53"
                      options={clubs.options}
                      loading={clubs.isLoading}
                      value={filters.clubId}
                      onChange={(clubId) => updateFilter("clubId", clubId)}
                    />
                  </label>
                ) : (
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-slate-600">Province</span>
                    <Select
                      allowClear
                      showSearch={{ optionFilterProp: "label" }}
                      placeholder="All provinces"
                      className="w-53"
                      options={PROVINCE_OPTIONS}
                      value={filters.province}
                      onChange={(province) => updateFilter("province", province)}
                    />
                  </label>
                )}

                <Button
                  className="ml-auto"
                  onClick={() => {
                    setFilters({ gender: selectedEvent.gender });
                    setPage(1);
                  }}
                >
                  Reset
                </Button>
              </div>
            </div>

            {/* Table */}
            <div className="mt-5">
              {isPerformanceTwo ? (
                <p className="mb-3 text-xs text-slate-500">
                  {isAgeGroupMode
                    ? "Showing only the players added to Performance 2 for this event (use \"Add to P2\" on the Performance 1 tab)."
                    : "Showing only Performance 1\u2019s overall top 10 for this event, ordered by score."}
                </p>
              ) : null}

              {!usesSelectionRoster && studentsQuery.isError ? (
                <Alert
                  type="error"
                  showIcon
                  message="Could not load players."
                  description={
                    studentsQuery.error instanceof ApiError
                      ? studentsQuery.error.message
                      : undefined
                  }
                />
              ) : isPerformanceTwo && topEightQuery.isError ? (
                <Alert
                  type="error"
                  showIcon
                  message="Could not load Performance 1's top 10 for this event."
                  description={
                    topEightQuery.error instanceof ApiError
                      ? topEightQuery.error.message
                      : undefined
                  }
                />
              ) : usesSelectionRoster && selectionsQuery.isError ? (
                <Alert
                  type="error"
                  showIcon
                  message="Could not load the Performance 2 selections."
                  description={
                    selectionsQuery.error instanceof ApiError ? selectionsQuery.error.message : undefined
                  }
                />
              ) : isPerformanceTwo && (usesSelectionRoster ? selectionsQuery.isLoading : topEightQuery.isLoading) ? (
                <div className="flex justify-center py-10">
                  <Spin />
                </div>
              ) : isPerformanceTwo && students.length === 0 ? (
                <Empty
                  description={
                    isAgeGroupMode
                      ? "No players added to Performance 2 yet."
                      : "No Performance 1 top-10 results yet for this event."
                  }
                />
              ) : (
                <Table<Student>
                  columns={columns}
                  dataSource={students}
                  rowKey="id"
                  loading={usesSelectionRoster ? selectionsQuery.isFetching : studentsQuery.isFetching}
                  scroll={{ x: "max-content" }}
                  pagination={
                    isPerformanceTwo
                      ? false
                      : {
                          current: page,
                          pageSize,
                          total,
                          showSizeChanger: true,
                          onChange: (nextPage, nextPageSize) => {
                            setPage(nextPage);
                            setPageSize(nextPageSize);
                          },
                          showTotal: (t, range) => `Showing ${range[0]}–${range[1]} of ${t} players`,
                        }
                  }
                />
              )}
            </div>
          </>
        )}
      </div>

      {selectedEvent && performanceId ? (
        <>
          <AddMarkModal
            open={Boolean(markStudent)}
            student={markStudent}
            event={selectedEvent}
            performanceId={performanceId}
            canEditSubmitted={Boolean(isAdmin)}
            onClose={() => setMarkStudent(null)}
          />
          <SendEditRequestModal
            open={Boolean(editRequestStudent)}
            student={editRequestStudent}
            event={selectedEvent}
            performanceId={performanceId}
            onClose={() => setEditRequestStudent(null)}
          />
        </>
      ) : null}
    </div>
  );
};
