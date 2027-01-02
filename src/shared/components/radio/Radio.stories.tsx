import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { fn } from "storybook/test";

import { Radio } from "@/shared/components/radio/Radio";

const meta = {
  title: "Components/Radio",
  component: Radio,
  parameters: {
    layout: "centered",
  },
  args: {
    children: "어휘",
    name: "subject",
    onChange: fn(),
  },
} satisfies Meta<typeof Radio>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Selected: Story = {
  args: { defaultChecked: true },
};

export const WithBadge: Story = {
  args: { badge: "추천" },
};

export const Group: Story = {
  render: (args) => (
    <fieldset className="flex gap-12">
      <legend className="sr-only">연습할 영역</legend>
      <Radio {...args} value="vocabulary">
        어휘
      </Radio>
      <Radio {...args} value="grammar">
        문법
      </Radio>
      <Radio {...args} value="logic" badge="추천" defaultChecked>
        논리
      </Radio>
      <Radio {...args} value="reading">
        독해
      </Radio>
    </fieldset>
  ),
};
