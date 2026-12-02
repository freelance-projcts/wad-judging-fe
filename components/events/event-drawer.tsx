"use client";

import { Button, Checkbox, Drawer, Form, Input, Select, Space } from "antd";
import { useEffect } from "react";

import {
  EVENT_GENDER_OPTIONS,
  type EventFormValues,
} from "./types";

type EventDrawerProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (values: EventFormValues) => void;
  submitting?: boolean;
  /** Age Group Tournament mode: pick which age group the event is for. */
  isAgeGroupMode: boolean;
  ageGroupOptions: { label: string; value: string }[];
  ageGroupsLoading?: boolean;
  /** The default "Open" group - preselected for a new event. */
  defaultAgeGroupId?: string;
};

const DEFAULTS: EventFormValues = {
  name: "",
  gender: "MALE",
  supportsMultipleRounds: false,
  ageGroupId: undefined,
};

type RoundsToggleProps = {
  value?: boolean;
  onChange?: (value: boolean) => void;
};

const RoundsToggle = ({ value = false, onChange }: RoundsToggleProps) => (
  <Space size="large">
    <Checkbox checked={!value} onChange={() => onChange?.(false)}>
      Single round
    </Checkbox>
    <Checkbox checked={value} onChange={() => onChange?.(true)}>
      Multiple rounds
    </Checkbox>
  </Space>
);

export const EventDrawer = ({
  open,
  onClose,
  onSubmit,
  submitting,
  isAgeGroupMode,
  ageGroupOptions,
  ageGroupsLoading,
  defaultAgeGroupId,
}: EventDrawerProps) => {
  const [form] = Form.useForm<EventFormValues>();

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue(DEFAULTS);
  }, [open, form]);

  // Preselect "Open" once the age groups have loaded, without wiping a choice already made.
  useEffect(() => {
    if (!open || !isAgeGroupMode || !defaultAgeGroupId) return;
    if (!form.getFieldValue("ageGroupId")) {
      form.setFieldsValue({ ageGroupId: defaultAgeGroupId });
    }
  }, [open, isAgeGroupMode, defaultAgeGroupId, form]);

  return (
    <Drawer
      title="Add Event"
      width={440}
      open={open}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" loading={submitting} onClick={form.submit}>
            Create
          </Button>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        initialValues={DEFAULTS}
        // Age group is only sent in Age Group mode; otherwise the backend
        // defaults the event to "Open".
        onFinish={({ ageGroupId, ...values }) =>
          onSubmit({ ...values, ...(isAgeGroupMode ? { ageGroupId } : {}) })
        }
      >
        <Form.Item
          name="name"
          label="Event name"
          rules={[{ required: true, message: "Event name is required." }]}
        >
          <Input placeholder="Floor Exercise" autoFocus />
        </Form.Item>

        <Form.Item
          name="gender"
          label="Gender"
          rules={[{ required: true, message: "Please select a gender." }]}
        >
          <Select options={EVENT_GENDER_OPTIONS} placeholder="Select a gender" />
        </Form.Item>

        {isAgeGroupMode ? (
          <Form.Item
            name="ageGroupId"
            label="Age Group"
            extra="Open events are open to every age group."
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
        ) : null}

        <Form.Item name="supportsMultipleRounds" label="Rounds">
          <RoundsToggle />
        </Form.Item>
      </Form>
    </Drawer>
  );
};
