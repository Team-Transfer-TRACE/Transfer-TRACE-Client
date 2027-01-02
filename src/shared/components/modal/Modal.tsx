"use client";

import {
  type KeyboardEvent,
  type ReactNode,
  type SyntheticEvent,
  useId,
  useLayoutEffect,
  useRef,
} from "react";

interface ModalProps {
  isOpen: boolean;
  /** Esc를 눌렀을 때 호출된다. 넘기지 않으면 Esc로 닫을 수 없다. */
  onClose?: () => void;
  title: string;
  /** 줄바꿈(\n)을 그대로 표시한다. */
  description?: string;
  /** 팝업 아래에 가로로 놓이는 버튼 */
  children: ReactNode;
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  // 팝업이 사라지기 전에 닫아야 포커스가 원래 위치로 돌아가므로 useLayoutEffect를 사용한다.
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;

    dialog.showModal();
    return () => dialog.close();
  }, [isOpen]);

  // 열림 상태는 isOpen으로만 바뀌도록 브라우저가 직접 닫는 동작을 막는다.
  const handleCancel = (event: SyntheticEvent<HTMLDialogElement>) => {
    event.preventDefault();
    onClose?.();
  };

  // 브라우저는 cancel을 막아도 팝업을 닫을 수 있다. isOpen이 그대로면 다시 연다.
  const handleNativeClose = () => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog || dialog.open) return;

    dialog.showModal();
    onClose?.();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== "Escape") return;
    event.preventDefault();
    onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={handleCancel}
      onClose={handleNativeClose}
      onKeyDown={handleKeyDown}
      className="m-auto w-120 flex-col gap-6 rounded-lg bg-bg-card p-8 shadow-elevation-floating backdrop:bg-overlay-dim open:flex"
    >
      <div className="flex flex-col gap-2">
        <h2 id={titleId} className="typo-title-2 text-gray-700">
          {title}
        </h2>
        {description && (
          <p
            id={descriptionId}
            className="typo-body whitespace-pre-line text-text-secondary"
          >
            {description}
          </p>
        )}
      </div>
      <div className="flex gap-3">{children}</div>
    </dialog>
  );
}
