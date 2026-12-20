import { useEffect, useRef, type CSSProperties } from "react";
import { createPortal } from "react-dom";

export interface ReviewSuccessModalProps {
  courseId?: string | null;
  onViewCourseInExplore?: (courseId: string) => void;
  onSubmitAnother: () => void;
}

interface ConfettiPiece {
  id: string;
  tx: string;
  ty: string;
  rot: string;
  delay: string;
  color: string;
  shape: "rect" | "circle";
}

// Restrained celebratory burst radiating once from the checkmark badge
const CONFETTI_PIECES: readonly ConfettiPiece[] = [
  { id: "c1", tx: "-74px", ty: "-58px", rot: "-48deg", delay: "120ms", color: "#22C55E", shape: "rect" },
  { id: "c2", tx: "-48px", ty: "-78px", rot: "35deg", delay: "150ms", color: "#86EFAC", shape: "circle" },
  { id: "c3", tx: "-18px", ty: "-88px", rot: "-22deg", delay: "110ms", color: "#E2E8F0", shape: "rect" },
  { id: "c4", tx: "16px", ty: "-90px", rot: "44deg", delay: "140ms", color: "#A3E635", shape: "circle" },
  { id: "c5", tx: "52px", ty: "-74px", rot: "-38deg", delay: "130ms", color: "#22C55E", shape: "rect" },
  { id: "c6", tx: "78px", ty: "-50px", rot: "62deg", delay: "160ms", color: "#F1F5F9", shape: "rect" },
  { id: "c7", tx: "-88px", ty: "-18px", rot: "28deg", delay: "170ms", color: "#EAB308", shape: "circle" },
  { id: "c8", tx: "88px", ty: "-14px", rot: "-54deg", delay: "150ms", color: "#86EFAC", shape: "rect" },
  { id: "c9", tx: "-78px", ty: "26px", rot: "-32deg", delay: "180ms", color: "#A3E635", shape: "rect" },
  { id: "c10", tx: "76px", ty: "28px", rot: "40deg", delay: "175ms", color: "#22C55E", shape: "circle" },
  { id: "c11", tx: "-50px", ty: "54px", rot: "55deg", delay: "190ms", color: "#CBD5E1", shape: "circle" },
  { id: "c12", tx: "52px", ty: "52px", rot: "-45deg", delay: "185ms", color: "#EAB308", shape: "rect" },
];

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function ReviewSuccessModal({
  courseId = null,
  onViewCourseInExplore,
  onSubmitAnother,
}: ReviewSuccessModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const primaryButtonRef = useRef<HTMLButtonElement>(null);
  const secondaryButtonRef = useRef<HTMLButtonElement>(null);
  const onSubmitAnotherRef = useRef(onSubmitAnother);
  onSubmitAnotherRef.current = onSubmitAnother;

  const canViewCourse = Boolean(courseId && onViewCourseInExplore);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusTimer = window.requestAnimationFrame(() => {
      if (canViewCourse && primaryButtonRef.current) {
        primaryButtonRef.current.focus();
      } else {
        secondaryButtonRef.current?.focus();
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onSubmitAnotherRef.current();
        return;
      }

      if (event.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;

      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      );
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (event.shiftKey) {
        if (!active || active === first || !dialog.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = prevOverflow;
      previouslyFocused?.focus?.();
    };
  }, [canViewCourse]);

  const modalContent = (
    <div
      className="cp-backdrop-enter fixed inset-0 z-[110] flex items-center justify-center p-4 sm:p-6 bg-[#030611]/[0.78] backdrop-blur-md"
      aria-hidden="false"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-success-title"
        aria-describedby="review-success-description"
        className="cp-modal-enter relative w-full max-w-md overflow-hidden rounded-3xl border border-white/[0.16] bg-[#0B101E]/[0.90] backdrop-blur-2xl p-6 sm:p-8 text-center text-[#F1F5F9] shadow-[0_28px_80px_rgba(0,0,0,0.72),0_0_44px_-18px_rgba(34,197,94,0.38),inset_0_1px_0_rgba(255,255,255,0.14)]"
      >
        {/* Subtle top specular reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/40 to-transparent"
        />

        {/* Restrained ambient green glow behind icon */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-12 h-36 w-36 -translate-x-1/2 rounded-full bg-emerald-500/[0.14] blur-2xl"
        />

        {/* Accessible Close Button */}
        <button
          type="button"
          onClick={onSubmitAnother}
          aria-label="Close success modal"
          className="absolute right-4 top-4 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.14] bg-white/[0.05] text-slate-300 transition-colors hover:border-white/25 hover:bg-white/[0.12] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 cursor-pointer"
        >
          <svg
            className="h-4 w-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>

        {/* Animated Success Badge + Short Subtle Confetti Burst */}
        <div className="relative mx-auto mb-6 mt-2 flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center">
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            {CONFETTI_PIECES.map((piece) => (
              <span
                key={piece.id}
                className={`cp-confetti-piece absolute left-1/2 top-1/2 ${
                  piece.shape === "circle"
                    ? "h-2 w-2 rounded-full"
                    : "h-1.5 w-2.5 rounded-[2px]"
                }`}
                style={
                  {
                    backgroundColor: piece.color,
                    "--tx": piece.tx,
                    "--ty": piece.ty,
                    "--rot": piece.rot,
                    "--delay": piece.delay,
                  } as CSSProperties
                }
              />
            ))}
          </div>

          <div className="cp-check-ring relative flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-full border border-emerald-400/45 bg-emerald-500/[0.14] shadow-[0_0_32px_-8px_rgba(34,197,94,0.5),inset_0_1px_0_rgba(255,255,255,0.22)]">
            <svg
              className="h-10 w-10 sm:h-11 sm:w-11 text-emerald-300"
              viewBox="0 0 48 48"
              fill="none"
              aria-hidden="true"
            >
              <path
                className="cp-check-path"
                d="M12 24.5L20.5 33L36.5 16"
                stroke="currentColor"
                strokeWidth="4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>

        {/* Status Label */}
        <p className="inline-flex items-center rounded-full border border-emerald-400/30 bg-emerald-500/[0.10] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-300">
          REVIEW SUBMITTED
        </p>

        {/* Main Heading */}
        <h2
          id="review-success-title"
          style={{ fontFamily: "'Manrope', 'Inter', sans-serif" }}
          className="mt-4 text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC] leading-snug"
        >
          Your experience. Someone else&apos;s better decision.
        </h2>

        {/* Supporting Text */}
        <p
          id="review-success-description"
          className="mt-3 text-sm sm:text-[15px] text-slate-300 leading-relaxed"
        >
          Thank you for making course selection more transparent.
        </p>

        {/* Actions */}
        <div className="mt-7 flex flex-col gap-2.5">
          {canViewCourse && (
            <button
              ref={primaryButtonRef}
              type="button"
              onClick={() => onViewCourseInExplore?.(courseId!)}
              className="w-full rounded-xl border border-emerald-400/40 bg-emerald-600 px-5 py-3 text-sm font-bold text-white shadow-[0_12px_26px_-10px_rgba(34,197,94,0.55)] transition-all duration-150 hover:bg-emerald-500 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B101E] cursor-pointer"
            >
              View Course in Explore
            </button>
          )}

          <button
            ref={secondaryButtonRef}
            type="button"
            onClick={onSubmitAnother}
            className="w-full rounded-xl border border-white/[0.16] bg-white/[0.06] px-5 py-3 text-sm font-semibold text-slate-100 transition-all duration-150 hover:border-white/25 hover:bg-white/[0.12] hover:text-white active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B101E] cursor-pointer"
          >
            Submit Another Review
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === "undefined") {
    return modalContent;
  }

  return createPortal(modalContent, document.body);
}
