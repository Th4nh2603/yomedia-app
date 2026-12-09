import { useEffect, useId, useRef } from "react";
import { Button } from "./Button";

type LoadingScreenProps = {
  title: string;
  message: string;
  onCancel?: () => void;
  cancelLabel?: string;
};

export function LoadingScreen({ title, message, onCancel, cancelLabel = "Cancel" }: LoadingScreenProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="w-[min(26rem,calc(100%_-_2rem))] rounded-xl border border-solid [border-color:color-mix(in_srgb,var(--cobalt)_45%,var(--line))] [background:radial-gradient(ellipse_at_top,color-mix(in_srgb,var(--cobalt)_20%,var(--mist)),var(--ws-panel,var(--mist))_75%)] p-8 text-[color:var(--ws-text,var(--ink))] shadow-xl backdrop:bg-[#020617b3]"
      aria-labelledby={titleId}
      onCancel={event => {
        event.preventDefault();
        onCancel?.();
      }}
    >
      <div className="grid justify-items-center gap-4 text-center">
        <span className="grid h-12 w-12 place-items-center rounded-2xl [background:color-mix(in_srgb,var(--cobalt)_18%,transparent)]" aria-hidden="true">
          <span className="h-6 w-6 rounded-full border-[3px] border-solid [border-color:color-mix(in_srgb,var(--cobalt)_30%,transparent)] [border-top-color:var(--cobalt)] [border-right-color:#a78bfa] motion-safe:animate-spin" />
        </span>
        <h2 id={titleId} className="m-0 text-lg">{title}</h2>
        <p role="status" className="m-0 text-[color:var(--ws-muted,var(--ink))]">{message}</p>
        {onCancel && <Button onClick={onCancel}>{cancelLabel}</Button>}
      </div>
    </dialog>
  );
}
