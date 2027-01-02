import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { type ComponentProps, useState } from "react";
import { fn } from "storybook/test";

import { Button } from "@/shared/components/button/Button";
import { Modal } from "@/shared/components/modal/Modal";

interface ModalExampleProps extends ComponentProps<typeof Modal> {
  cancelText?: string;
  confirmText: string;
  isConfirmWide?: boolean;
}

function ModalExample({
  isOpen: initialIsOpen,
  onClose,
  cancelText,
  confirmText,
  isConfirmWide,
  ...props
}: Omit<ModalExampleProps, "children">) {
  const [isOpen, setIsOpen] = useState(initialIsOpen);

  const handleOpen = () => {
    setIsOpen(true);
  };

  const handleClose = () => {
    setIsOpen(false);
    onClose?.();
  };

  return (
    <>
      <Button onClick={handleOpen}>팝업 열기</Button>
      <Modal {...props} isOpen={isOpen} onClose={onClose && handleClose}>
        {cancelText && (
          <Button
            variant="grey"
            size={52}
            className={isConfirmWide ? "w-37.5" : "flex-1"}
            onClick={handleClose}
          >
            {cancelText}
          </Button>
        )}
        <Button size={52} className="flex-1" onClick={handleClose}>
          {confirmText}
        </Button>
      </Modal>
    </>
  );
}

const meta = {
  title: "Components/Modal",
  component: ModalExample,
  parameters: {
    layout: "centered",
  },
  args: {
    isOpen: true,
    title: "기출 분석 결과를 불러오지 못했어요",
    description:
      "선택한 오답과 미풀이 번호는 그대로 남아 있어요.\n잠시 후 다시 시도해 주세요.",
    confirmText: "다시 시도",
  },
} satisfies Meta<typeof ModalExample>;

export default meta;

type Story = StoryObj<typeof meta>;

export const SingleButton: Story = {};

export const EqualButtons: Story = {
  args: { cancelText: "닫기", onClose: fn() },
};

export const WideConfirmButton: Story = {
  args: {
    title: "전부 맞았나요?",
    description: "선택한 문항이 없어 33문항 모두 정답으로 처리돼요.",
    cancelText: "취소",
    confirmText: "33문항 채점하기",
    isConfirmWide: true,
    onClose: fn(),
  },
};
