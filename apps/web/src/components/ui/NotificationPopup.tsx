import { createPortal } from "react-dom";
import { Alert, type AlertProps } from "./Alert";

type NotificationPopupProps = Pick<AlertProps, "title" | "variant" | "children"> & {
  onClose: () => void;
};

export function NotificationPopup({ title, variant, children, onClose }: NotificationPopupProps) {
  return createPortal(
    <div className="fixed top-4 right-4 z-50 w-[min(24rem,calc(100%_-_2rem))] [&_.ui-alert]:m-0 [&_.ui-alert]:shadow-lg">
      <Alert title={title} variant={variant} onClose={onClose} closeLabel="Đóng thông báo">
        {children}
      </Alert>
    </div>,
    document.body,
  );
}
