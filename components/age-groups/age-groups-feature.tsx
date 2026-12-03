"use client";

import {
  DeleteOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { Alert, App, Button, Input, Table, Tag, Tooltip, type TableProps } from "antd";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { AgeGroupDrawer } from "./age-group-drawer";
import {
  createAgeGroup,
  deleteAgeGroup,
  listAgeGroups,
  updateAgeGroup,
  type AgeGroup,
  type AgeGroupInput,
} from "@/lib/api/age-groups";
import { ApiError } from "@/lib/api/client";
import { AGE_GROUPS_QUERY_KEY } from "@/lib/hooks/use-age-groups";


const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

const errorMessage = (err: unknown, fallback: string) =>
  err instanceof ApiError ? err.message : fallback;

export const AgeGroupsFeature = () => {
  const { message, modal } = App.useApp();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<AgeGroup | null>(null);

  const ageGroupsQuery = useQuery({
    queryKey: AGE_GROUPS_QUERY_KEY,
    queryFn: listAgeGroups,
    refetchOnMount: "always",
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: AGE_GROUPS_QUERY_KEY });

  const openCreate = () => {
    setEditing(null);
    setDrawerOpen(true);
  };
  const openEdit = (ageGroup: AgeGroup) => {
    setEditing(ageGroup);
    setDrawerOpen(true);
  };
  const closeDrawer = () => setDrawerOpen(false);

  const saveMutation = useMutation({
    mutationFn: (values: AgeGroupInput) =>
      editing ? updateAgeGroup(editing.id, values) : createAgeGroup(values),
    onSuccess: () => {
      invalidate();
      message.success(editing ? "Age group updated." : "Age group added.");
      if (!editing) setPage(1);
      closeDrawer();
    },
    onError: (err) =>
      message.error(
        errorMessage(err, editing ? "Could not update age group." : "Could not add age group."),
      ),
  });

  const deleteMutation = useMutation({
    mutationFn: (ageGroup: AgeGroup) => deleteAgeGroup(ageGroup.id),
    onSuccess: () => {
      invalidate();
      message.success("Age group deleted.");
    },
    onError: (err) => message.error(errorMessage(err, "Could not delete age group.")),
  });

  const confirmDelete = (ageGroup: AgeGroup) =>
    modal.confirm({
      title: "Delete this age group?",
      content: `${ageGroup.name} will be removed. Age groups with players or events assigned cannot be deleted.`,
      okText: "Delete",
      okButtonProps: { danger: true },
      cancelText: "Cancel",
      centered: true,
      onOk: () => deleteMutation.mutateAsync(ageGroup).catch(() => undefined),
    });

  const columns: TableProps<AgeGroup>["columns"] = [
    {
      title: "Age group",
      dataIndex: "name",
      key: "name",
      render: (name: string, record) => (
        <span className="flex items-center gap-2">
          {name}
          {record.isDefault ? <Tag color="blue">Default</Tag> : null}
        </span>
      ),
    },
    {
      title: "Created",
      dataIndex: "createdAt",
      key: "createdAt",
      width: 160,
      render: formatDate,
    },
    {
      title: "Updated",
      dataIndex: "updatedAt",
      key: "updatedAt",
      width: 160,
      render: formatDate,
    },
    {
      title: "Action",
      key: "action",
      width: 120,
      render: (_, record) => (
        <div className="flex items-center gap-1">
          <Tooltip title="Edit">
            <Button
              type="text"
              icon={<EditOutlined />}
              aria-label={`Edit ${record.name}`}
              onClick={() => openEdit(record)}
            />
          </Tooltip>
          <Tooltip
            title={
              record.isDefault ? "The default age group cannot be deleted" : "Delete"
            }
          >
            <Button
              type="text"
              danger
              icon={<DeleteOutlined />}
              aria-label={`Delete ${record.name}`}
              disabled={record.isDefault}
              loading={
                deleteMutation.isPending && deleteMutation.variables?.id === record.id
              }
              onClick={() => confirmDelete(record)}
            />
          </Tooltip>
        </div>
      ),
    },
  ];

  // The list is small and the backend has no search param, so filter here.
  // The backend already orders it: default "Open" first, then by name.
  const term = search.trim().toLowerCase();
  const ageGroups = (ageGroupsQuery.data ?? []).filter(
    (g) => !term || g.name.toLowerCase().includes(term),
  );

  return (
    <div className="mx-auto space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Age Groups</h1>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          <Input
            allowClear
            prefix={<SearchOutlined className="text-slate-400" />}
            placeholder="Search age groups"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full sm:!w-72"
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            className="ml-auto"
            onClick={openCreate}
          >
            Add Age Group
          </Button>
        </div>

        {/* Table */}
        <div className="mt-5">
          {ageGroupsQuery.isError ? (
            <Alert
              type="error"
              showIcon
              message="Could not load age groups."
              description={
                ageGroupsQuery.error instanceof ApiError
                  ? ageGroupsQuery.error.message
                  : undefined
              }
              action={
                <Button size="small" onClick={() => ageGroupsQuery.refetch()}>
                  Retry
                </Button>
              }
            />
          ) : (
            <Table<AgeGroup>
              columns={columns}
              dataSource={ageGroups}
              rowKey="id"
              loading={ageGroupsQuery.isFetching}
              scroll={{ x: "max-content" }}
              locale={{ emptyText: "No age groups found" }}
              pagination={{
                current: page,
                pageSize,
                total: ageGroups.length,
                showSizeChanger: true,
                onChange: (nextPage, nextPageSize) => {
                  setPage(nextPage);
                  setPageSize(nextPageSize);
                },
                showTotal: (total, range) =>
                  `Showing ${range[0]}–${range[1]} of ${total} age groups`,
              }}
            />
          )}
        </div>
      </div>

      <AgeGroupDrawer
        open={drawerOpen}
        ageGroup={editing}
        onClose={closeDrawer}
        onSubmit={(values) => saveMutation.mutate(values)}
        submitting={saveMutation.isPending}
      />
    </div>
  );
};
