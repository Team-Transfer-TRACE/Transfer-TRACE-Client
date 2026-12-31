import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Button } from "@/shared/components/button/Button";

const meta = {
  component: Button,
  parameters: {
    layout: "centered",
  },
  args: {
    children: "문제 풀기",
  },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Primary: Story = {};

export const Secondary: Story = {
  args: {
    variant: "secondary",
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
};
