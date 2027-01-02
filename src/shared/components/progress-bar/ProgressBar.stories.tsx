import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { ProgressBar } from "@/shared/components/progress-bar/ProgressBar";

const meta = {
  title: "Components/ProgressBar",
  component: ProgressBar,
  parameters: {
    layout: "centered",
  },
  argTypes: {
    value: { control: { type: "range", min: 0, max: 100 } },
    size: { control: "select", options: [16, 8] },
  },
  args: {
    label: "득점률",
    value: 80,
    max: 100,
    size: 16,
    className: "w-63",
  },
} satisfies Meta<typeof ProgressBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Small: Story = {
  args: { label: "문제 준비 상태", value: 58, size: 8, className: "w-168" },
};

export const Empty: Story = {
  args: { value: 0 },
};

export const Full: Story = {
  args: { value: 100 },
};
