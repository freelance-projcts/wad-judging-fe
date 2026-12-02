"use client";

import { Button, Drawer, Form, Input, Select } from "antd";
import { useEffect } from "react";

import {
  GENDER_OPTIONS,
  PROVINCE_OPTIONS,
  TEAM_OPTIONS,
  type Player,
  type PlayerFormValues,
} from "./types";

type PlayerDrawerProps = {
  open: boolean;
  /** Row being edited, or null when creating. */
  player: Player | null;
  onClose: () => void;
  onSubmit: (values: PlayerFormValues) => void;
  submitting?: boolean;
  /** Club Tournament mode: pick a club instead of a province. */
  isClubMode: boolean;
  clubOptions: { label: string; value: string }[];
  clubsLoading?: boolean;
  /** Age Group Tournament mode: also pick the player's age group. */
  isAgeGroupMode: boolean;
  ageGroupOptions: { label: string; value: string }[];
  ageGroupsLoading?: boolean;
  /** The default "Open" group - preselected when adding a player. */
  defaultAgeGroupId?: string;
};

const DEFAULTS: PlayerFormValues = {
  code: "",
  fullName: "",
  team: undefined,
  gender: "MALE",
  province: "WESTERN",
  clubId: undefined,
  ageGroupId: undefined,
};

export const PlayerDrawer = ({
  open,
  player,
  onClose,
  onSubmit,
  submitting,
  isClubMode,
  clubOptions,
  clubsLoading,
  isAgeGroupMode,
  ageGroupOptions,
  ageGroupsLoading,
  defaultAgeGroupId,
}: PlayerDrawerProps) => {
  const [form] = Form.useForm<PlayerFormValues>();
  const isEdit = Boolean(player);

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue(
      player
        ? {
            code: player.code,
            fullName: player.fullName,
            team: player.team ?? undefined,
            gender: player.gender,
            province: player.province ?? undefined,
            clubId: player.clubId ?? undefined,
            ageGroupId: player.ageGroupId ?? undefined,
          }
        : DEFAULTS,
    );
  }, [open, player, form]);

  // Preselect "Open" for a new player once the age groups have loaded
  // (kept separate so a late load never wipes what's already been typed).
  useEffect(() => {
    if (!open || player || !isAgeGroupMode || !defaultAgeGroupId) return;
    if (!form.getFieldValue("ageGroupId")) {
      form.setFieldsValue({ ageGroupId: defaultAgeGroupId });
    }
  }, [open, player, isAgeGroupMode, defaultAgeGroupId, form]);

  return (
    <Drawer
      title={isEdit ? "Edit Player" : "Add Player"}
      width={440}
      open={open}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" loading={submitting} onClick={form.submit}>
            {isEdit ? "Save changes" : "Create"}
          </Button>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={DEFAULTS}
        // `team` must be sent as `null` (not omitted) when cleared, since
        // JSON.stringify drops `undefined` keys and the backend would then
        // read a cleared team as "no change" on PATCH instead of "unassign".
        // Send only the field for the active mode - the backend rejects a
        // student carrying both a province and a club.
        // Age group is only sent in Age Group mode, so other modes never
        // touch a player's existing age group.
        // Age Group mode has no Team field, so team isn't sent at all and a
        // player's existing team is left untouched.
        onFinish={({ province, clubId, ageGroupId, team, ...values }) =>
          onSubmit({
            ...values,
            ...(isAgeGroupMode ? {} : { team: team ?? null }),
            ...(isClubMode ? { clubId } : { province }),
            ...(isAgeGroupMode ? { ageGroupId } : {}),
          })
        }
      >
        <Form.Item
          name="code"
          label="Id"
          rules={[{ required: true, message: "Id is required." }]}
        >
          <Input placeholder="STU-0001" disabled={isEdit} autoFocus={!isEdit} />
        </Form.Item>

        <Form.Item
          name="fullName"
          label="Full name"
          rules={[{ required: true, message: "Full name is required." }]}
        >
          <Input placeholder="Jane Doe" />
        </Form.Item>

        {/* Age Group mode replaces Team with the Age Group dropdown. */}
        {isAgeGroupMode ? (
          <Form.Item
            name="ageGroupId"
            label="Age Group"
            rules={[{ required: true, message: "Please select an age group." }]}
          >
            <Select
              options={ageGroupOptions}
              loading={ageGroupsLoading}
              placeholder="Select an age group"
              showSearch={{ optionFilterProp: "label" }}
              notFoundContent="No age groups yet - add one in Age Groups."
            />
          </Form.Item>
        ) : (
          <Form.Item name="team" label="Team">
            <Select options={TEAM_OPTIONS} placeholder="Unassigned" allowClear />
          </Form.Item>
        )}

        <Form.Item
          name="gender"
          label="Gender"
          rules={[{ required: true, message: "Please select a gender." }]}
        >
          <Select options={GENDER_OPTIONS} placeholder="Select a gender" />
        </Form.Item>

        {isClubMode ? (
          <Form.Item
            name="clubId"
            label="Club"
            rules={[{ required: true, message: "Please select a club." }]}
          >
            <Select
              options={clubOptions}
              loading={clubsLoading}
              placeholder="Select a club"
              showSearch={{ optionFilterProp: "label" }}
              notFoundContent="No clubs yet - add one in Club Management."
            />
          </Form.Item>
        ) : (
          <Form.Item
            name="province"
            label="Province"
            rules={[{ required: true, message: "Please select a province." }]}
          >
            <Select
              options={PROVINCE_OPTIONS}
              placeholder="Select a province"
              showSearch={{ optionFilterProp: "label" }}
            />
          </Form.Item>
        )}
      </Form>
    </Drawer>
  );
};
