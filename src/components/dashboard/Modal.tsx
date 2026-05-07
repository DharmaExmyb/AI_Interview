import { X } from "lucide-react";
import type { ReactNode } from "react";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  closeOnOutsideClick?: boolean;
}

export default function Modal({ open, onClose, closeOnOutsideClick = true, children }: ModalProps) {
  return (
    <div
      className={`fixed z-50 inset-0 flex justify-center items-center transition-colors
      ${open ? "visible bg-canvas/80 backdrop-blur-sm" : "invisible"}
      `}
      onClick={closeOnOutsideClick ? onClose : () => {}}
      onKeyDown={(e) => {
        if (e.key === "Escape" && closeOnOutsideClick) {
          onClose();
        }
      }}
      role="presentation"
    >
      <div
        className={`bg-popover text-popover-foreground border border-border-subtle rounded-xl shadow-xl p-7 transition-all
        ${open ? "scale-100 opacity-100" : "scale-125 opacity-0"}
        `}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="absolute top-2 right-2 p-1 rounded-lg text-muted-foreground bg-transparent hover:text-foreground transition-colors duration-base ease-out-expo"
          onClick={onClose}
        >
          <X size={24} />
        </button>
        {children}
      </div>
    </div>
  );
}
