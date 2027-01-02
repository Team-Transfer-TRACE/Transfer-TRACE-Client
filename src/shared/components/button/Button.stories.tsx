import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { Button } from "@/shared/components/button/Button";

const meta = {
  title: "Components/Button",
  component: Button,
  parameters: {
    layout: "centered",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["green", "black", "grey", "white", "outline"],
    },
    size: { control: "select", options: [56, 52, 48, 40] },
    icon: { control: false },
  },
  args: {
    children: "10문제 풀기",
    variant: "green",
    size: 56,
    disabled: false,
    onClick: fn(),
  },
} satisfies Meta<typeof Button>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Green: Story = {};

export const Black: Story = {
  args: { variant: "black" },
};

export const Grey: Story = {
  args: { variant: "grey" },
};

export const White: Story = {
  args: { variant: "white" },
};

export const Outline: Story = {
  args: { variant: "outline" },
};

export const Disabled: Story = {
  args: { disabled: true },
};

export const Sizes: Story = {
  argTypes: { size: { control: false } },
  render: (args) => (
    <div className="flex flex-col items-start gap-4">
      <Button {...args} size={56} />
      <Button {...args} size={52} />
      <Button {...args} size={48} />
      <Button {...args} size={40} />
    </div>
  ),
};

export const WithIcon: Story = {
  args: {
    icon: (
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M7.5 5L12.5 10L7.5 15" />
      </svg>
    ),
  },
};
