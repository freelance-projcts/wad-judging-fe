"use client";

import { Button, Drawer, Form, Input } from "antd";
import { useEffect } from "react";

import type { AgeGroup, AgeGroupInput } from "@/lib/api/age-groups";

type AgeGroupDrawerProps = {
  open: boolean;
  /** The age group being edited, or null when adding a new one. */
  ageGroup: AgeGroup | null;
  onClose: () => void;
  onSubmit: (values: AgeGroupInput) => void;
  submitting?: boolean;
};

export const AgeGroupDrawer = ({
  open,
  ageGroup,
  onClose,
  onSubmit,
  submitting,
}: AgeGroupDrawerProps) => {
  const [form] = Form.useForm<AgeGroupInput>();
  const isEdit = ageGroup !== null;

  useEffect(() => {
    if (!open) return;
    form.resetFields();
    form.setFieldsValue({ name: ageGroup?.name ?? "" });
  }, [open, ageGroup, form]);

  return (
    <Drawer
      title={isEdit ? "Edit Age Group" : "Add Age Group"}
      width={440}
      open={open}
      onClose={onClose}
      destroyOnHidden
      footer={
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="primary" loading={submitting} onClick={form.submit}>
            {isEdit ? "Save" : "Create"}
          </Button>
        </div>
      }
    >
      <Form
        form={form}
        layout="vertical"
        requiredMark={false}
        onFinish={(values) => onSubmit({ name: values.name.trim() })}
      >
        <Form.Item
          name="name"
          label="Age group name"
          rules={[
            { required: true, whitespace: true, message: "Age group name is required." },
            { max: 50, message: "Age group name must be 50 characters or fewer." },
          ]}
        >
          <Input placeholder="Under 19" autoFocus />
        </Form.Item>
      </Form>
    </Drawer>
  );
};
