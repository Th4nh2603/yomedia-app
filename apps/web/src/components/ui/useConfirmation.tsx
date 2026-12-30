import { useLayoutEffect, useRef, useState } from "react";
import { ConfirmDialog, type Confirmation } from "./ConfirmDialog";

export function useConfirmation() {
  const [options, setOptions] = useState<Confirmation>();
  const pending = useRef<((accepted: boolean) => void) | null>(null);
  const mounted = useRef(false);
  useLayoutEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      pending.current?.(false);
      pending.current = null;
    };
  }, []);

  function ask(options: Confirmation) {
    if (!mounted.current || pending.current) return Promise.resolve(false);
    return new Promise<boolean>(resolve => {
      pending.current = resolve;
      setOptions(options);
    });
  }
  function finish(accepted: boolean) {
    setOptions(undefined);
    pending.current?.(accepted);
    pending.current = null;
  }
  return { ask, confirmation: options && <ConfirmDialog {...options} onDecision={finish} /> };
}
