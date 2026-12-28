"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
} from "lucide-react";

export type ToastVariant = "success" | "error" | "warning" | "info";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  show: (message: string, variant?: ToastVariant, durationMs?: number) => void;
  success: (message: string, durationMs?: number) => void;
  error: (message: string, durationMs?: number) => void;
  warning: (message: string, durationMs?: number) => void;
  info: (message: string, durationMs?: number) => void;
}

const noop = () => {};

const ToastContext = createContext<ToastContextValue>({
  show: noop,
  success: noop,
  error: noop,
  warning: noop,
  info: noop,
});

const VARIANT_STYLES: Record<
  ToastVariant,
  {
    container: string;
    iconColor: string;
    Icon: typeof CheckCircle2;
  }
> = {
  success: {
    container: "border-emerald-200 bg-white text-slate-900 shadow-lg shadow-emerald-950/10",
    iconColor: "text-emerald-600",
    Icon: CheckCircle2,
  },
  error: {
    container: "border-rose-200 bg-white text-slate-900 shadow-lg shadow-rose-950/10",
    iconColor: "text-rose-600",
    Icon: AlertCircle,
  },
  warning: {
    container: "border-amber-200 bg-white text-slate-900 shadow-lg shadow-amber-950/10",
    iconColor: "text-amber-600",
    Icon: AlertTriangle,
  },
  info: {
    container: "border-slate-200 bg-white text-slate-900 shadow-lg shadow-slate-950/10",
    iconColor: "text-teal-600",
    Icon: Info,
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextIdRef = useRef(1);
  const timersRef = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    (message: string, variant: ToastVariant = "info", durationMs = 3000) => {
      const clean = message.trim();
      if (!clean) return;
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev.slice(-4), { id, message: clean, variant }]);

      if (durationMs > 0) {
        const timer = setTimeout(() => {
          timersRef.current.delete(id);
          setToasts((prev) => prev.filter((item) => item.id !== id));
        }, durationMs);
        timersRef.current.set(id, timer);
      }
    },
    []
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(
    () => ({
      show,
      success: (msg, ms) => show(msg, "success", ms),
      error: (msg, ms) => show(msg, "error", ms),
      warning: (msg, ms) => show(msg, "warning", ms),
      info: (msg, ms) => show(msg, "info", ms),
    }),
    [show]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="print:hidden pointer-events-none fixed top-4 right-4 left-4 z-[2147483647] flex flex-col gap-2 sm:left-auto sm:top-5 sm:right-5 sm:w-[calc(100vw-2rem)] sm:max-w-sm"
      >
        {toasts.map((item) => {
          const style = VARIANT_STYLES[item.variant];
          const Icon = style.Icon;
          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs font-semibold transition-all duration-200 ${style.container}`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconColor}`} />
              <p className="min-w-0 flex-1 leading-snug">{item.message}</p>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
                className="shrink-0 rounded-md p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
