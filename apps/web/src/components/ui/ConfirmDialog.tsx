import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import "./confirmDialog.css";

export type Confirmation = {
  title: string;
  message: ReactNode;
  accept: string;
  cancel?: string;
  danger?: boolean;
};

export function ConfirmDialog({ title, message, accept, cancel = "Hủy", danger, onDecision }:
  Confirmation & { onDecision: (accepted: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  return createPortal(
    <dialog className="confirm-dialog" ref={dialog} role="alertdialog"
      aria-labelledby={id} aria-describedby={id + "-message"} data-danger={danger || undefined}
      onCancel={event => {
        event.preventDefault();
        event.stopPropagation();
        onDecision(false);
      }}>
      <div className="confirm-body">
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none"
          stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          {danger ? <path d="M12 3 2 21h20L12 3Zm0 7v4m0 3h.01" /> :
            <path d="M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" />}
        </svg>
        <div>
          <h2 id={id}>{title}</h2>
          <div id={id + "-message"}>{message}</div>
        </div>
      </div>
      <footer>
        <button type="button" onClick={() => onDecision(false)}>{cancel}</button>
        <button type="button" className="confirm-accept" onClick={() => onDecision(true)}>{accept}</button>
      </footer>
    </dialog>, document.body
  );
}
