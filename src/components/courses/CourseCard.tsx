import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { hasCourseReviews } from "../../hooks/useCourseFilters";
import {
  getDeliveryModeLabel,
  getElectiveTypeShortLabel,
} from "../../utils/courseMetadata";
import type { Course } from "../../types/course";

interface CourseCardProps {
  course: Course;
  onClick: (course: Course) => void;
  revealKey?: string;
  reviewsUnavailable?: boolean;
}

interface RevealState {
  visible: boolean;
  delayMs: number;
  suppressTransition: boolean;
}

interface RectLike {
  top: number;
  bottom: number;
}

const REVEAL_VIEWPORT_MARGIN_PX = 80;
const REVEAL_FALLBACK_CHECK_MS = 450;

/**
 * True when an element intersects the viewport (with a small vertical buffer)
 * or sits above the viewport (already scrolled past), ensuring no visible or
 * previously scrolled card can remain stuck at `opacity: 0`.
 */
export function isElementInOrAboveViewport(
  rect: RectLike,
  viewportHeight: number,
  marginPx: number = REVEAL_VIEWPORT_MARGIN_PX
): boolean {
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) {
    return true;
  }

  return rect.bottom <= 0 || rect.top <= viewportHeight + marginPx;
}

/**
 * Column-aware reveal stagger matching the 1 / 2 / 3 column grid layout.
 */
export function computeCardStaggerDelayMs(
  domIndex: number,
  viewportWidth: number
): number {
  const safeIndex = Math.max(0, domIndex);
  const columns = viewportWidth >= 1024 ? 3 : viewportWidth >= 768 ? 2 : 1;
  return columns > 1 ? (safeIndex % columns) * 85 : 0;
}

const getInitialReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function CourseCard({
  course,
  onClick,
  revealKey = "",
  reviewsUnavailable = false,
}: CourseCardProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prevRevealKeyRef = useRef(revealKey);

  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    getInitialReducedMotion
  );
  const [revealState, setRevealState] = useState<RevealState>(() => ({
    visible: getInitialReducedMotion(),
    delayMs: 0,
    suppressTransition: false,
  }));

  useEffect(() => {
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const handleMotionChange = () => {
      const reduced = mediaQuery.matches;
      setPrefersReducedMotion(reduced);
      if (reduced) {
        setRevealState({ visible: true, delayMs: 0, suppressTransition: false });
      }
    };

    mediaQuery.addEventListener("change", handleMotionChange);
    return () => mediaQuery.removeEventListener("change", handleMotionChange);
  }, []);

  // Synchronously reset to hidden before paint whenever the displayed course list changes
  useLayoutEffect(() => {
    if (prevRevealKeyRef.current === revealKey) return;
    prevRevealKeyRef.current = revealKey;

    if (prefersReducedMotion) {
      setRevealState({ visible: true, delayMs: 0, suppressTransition: false });
      return;
    }

    setRevealState({ visible: false, delayMs: 0, suppressTransition: true });
  }, [revealKey, prefersReducedMotion]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (prefersReducedMotion) {
      setRevealState({ visible: true, delayMs: 0, suppressTransition: false });
      return;
    }

    let cancelled = false;
    let revealed = false;
    let rafId: number | null = null;
    let fallbackTimerId: number | null = null;
    let observer: IntersectionObserver | null = null;

    const cleanupTriggers = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (fallbackTimerId !== null) {
        window.clearTimeout(fallbackTimerId);
        fallbackTimerId = null;
      }
      if (observer) {
        observer.disconnect();
        observer = null;
      }
    };

    const revealNow = () => {
      if (cancelled || revealed) return;
      revealed = true;
      cleanupTriggers();

      const siblings = el.parentElement
        ? Array.from(el.parentElement.children)
        : [];
      const domIndex = Math.max(0, siblings.indexOf(el));
      const staggerMs = computeCardStaggerDelayMs(domIndex, window.innerWidth);

      setRevealState({
        visible: true,
        delayMs: staggerMs,
        suppressTransition: false,
      });
    };

    const checkViewportAndReveal = () => {
      if (cancelled || revealed) return false;
      const rect = el.getBoundingClientRect();
      const viewportHeight =
        window.innerHeight || document.documentElement.clientHeight || 0;
      if (isElementInOrAboveViewport(rect, viewportHeight)) {
        revealNow();
        return true;
      }
      return false;
    };

    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          if (cancelled || revealed) return;
          const entry = entries[0];
          if (!entry) return;

          if (entry.isIntersecting || entry.boundingClientRect.bottom <= 0) {
            revealNow();
          }
        },
        {
          threshold: 0,
          rootMargin: `${REVEAL_VIEWPORT_MARGIN_PX}px 0px ${REVEAL_VIEWPORT_MARGIN_PX}px 0px`,
        }
      );

      observer.observe(el);
    } else {
      revealNow();
    }

    // Single rAF check immediately reveals cards already in/above the viewport
    // without chaining double rAFs or tearing down the observer on state flip.
    rafId = window.requestAnimationFrame(() => {
      rafId = null;
      if (cancelled || revealed) return;
      if (!checkViewportAndReveal()) {
        // Re-arm transition cleanly for offscreen cards awaiting scroll entry.
        setRevealState((prev) =>
          prev.suppressTransition
            ? { ...prev, suppressTransition: false }
            : prev
        );
      }
    });

    // Bounded safety check in case IntersectionObserver is throttled after rapid filter churn.
    fallbackTimerId = window.setTimeout(() => {
      fallbackTimerId = null;
      checkViewportAndReveal();
    }, REVEAL_FALLBACK_CHECK_MS);

    return () => {
      cancelled = true;
      cleanupTriggers();
    };
  }, [revealKey, prefersReducedMotion]);

  const getRatingColor = (rating: number) => {
    if (rating <= 0) return "text-slate-300/75";
    if (rating >= 4.5) return "text-emerald-300";
    if (rating >= 3.5) return "text-amber-300";
    return "text-rose-300";
  };

  const hasReviews = hasCourseReviews(course);
  const hasRating = hasReviews && course.averageRating > 0;

  const hasValidDept =
    Boolean(course.department) && course.department !== "General";

  const electiveTypeLabel = getElectiveTypeShortLabel(course.electiveType);
  const deliveryModeLabel = getDeliveryModeLabel(course.deliveryMode);

  const difficulty = hasReviews
    ? Math.min(5, Math.max(0, Math.round(course.difficulty)))
    : 0;

  const wrapperClassName = prefersReducedMotion
    ? "h-full min-w-0 opacity-100"
    : revealState.suppressTransition
      ? "h-full min-w-0 transition-none opacity-0 translate-y-6"
      : `h-full min-w-0 transition-[opacity,transform] duration-[600ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          revealState.visible
            ? "opacity-100 translate-y-0"
            : "opacity-0 translate-y-6"
        }`;

  return (
    <div
      ref={containerRef}
      style={
        prefersReducedMotion || revealState.suppressTransition
          ? undefined
          : {
              transitionDelay: revealState.visible
                ? `${revealState.delayMs}ms`
                : "0ms",
            }
      }
      className={wrapperClassName}
    >
      <button
        type="button"
        onClick={() => onClick(course)}
        className="group relative flex h-full w-full min-w-0 flex-col overflow-hidden rounded-[22px] border border-white/25 bg-white/[0.12] bg-gradient-to-br from-white/[0.16] via-white/[0.09] to-indigo-300/[0.08] p-5 sm:p-6 text-left backdrop-blur-2xl shadow-[0_18px_40px_-14px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.34)] transition-[transform,border-color,background-color,box-shadow] duration-300 ease-out hover:-translate-y-1.5 hover:border-white/45 hover:bg-white/[0.18] hover:shadow-[0_24px_48px_-14px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.48)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060a] cursor-pointer"
      >
        {/* Top glass specular reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/60 to-transparent"
        />

        {/* Soft frosted sheen on hover */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/[0.1] via-indigo-200/[0.06] to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        />

        <div className="relative z-10 flex h-full w-full min-w-0 flex-col">
          {/* Header */}
          <div className="mb-5 flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              {(hasValidDept || electiveTypeLabel) && (
                <div className="mb-2.5 flex flex-wrap items-center gap-1.5">
                  {hasValidDept && (
                    <span className="inline-flex max-w-full items-center truncate rounded-full border border-indigo-200/35 bg-indigo-400/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-100">
                      {course.department}
                    </span>
                  )}

                  {electiveTypeLabel && (
                    <span
                      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                        course.electiveType === "open"
                          ? "border-sky-200/35 bg-sky-400/15 text-sky-100"
                          : "border-white/20 bg-white/[0.08] text-slate-200"
                      }`}
                    >
                      {electiveTypeLabel}
                    </span>
                  )}
                </div>
              )}

              <h3 className="break-words text-lg sm:text-xl font-bold leading-snug text-white transition-colors duration-300 group-hover:text-indigo-100">
                {course.name}
              </h3>
            </div>

            {/* Rating */}
            <div className="shrink-0 text-right">
              <div
                className={`inline-flex items-center justify-end gap-1.5 text-lg sm:text-xl font-bold tabular-nums drop-shadow-sm ${getRatingColor(
                  hasRating ? course.averageRating : 0
                )}`}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2.25l2.95 5.98 6.6.96-4.78 4.66 1.13 6.58L12 17.32l-5.9 3.11 1.13-6.58L2.45 9.19l6.6-.96L12 2.25z" />
                </svg>
                <span>
                  {hasRating
                    ? course.averageRating.toFixed(1)
                    : reviewsUnavailable
                      ? "—"
                      : "N/A"}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] font-medium text-slate-200/75">
                {hasRating
                  ? "Recommend"
                  : reviewsUnavailable
                    ? "Reviews Error"
                    : "No Reviews"}
              </p>
            </div>
          </div>

          {/* Information section */}
          <div className="mb-6 flex flex-wrap items-center gap-2 text-sm text-slate-100/90 min-w-0">
            <span className="inline-flex items-center gap-2 min-w-0">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="shrink-0 text-indigo-200"
                aria-hidden="true"
              >
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
              </svg>
              <span className="truncate font-medium tracking-wide text-slate-100/90">
                {course.code}
              </span>
            </span>

            {deliveryModeLabel && (
              <span
                className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                  course.deliveryMode === "Online"
                    ? "border-emerald-300/30 bg-emerald-400/15 text-emerald-100"
                    : "border-white/20 bg-white/[0.08] text-slate-200"
                }`}
              >
                {deliveryModeLabel}
              </span>
            )}
          </div>

          {/* Footer */}
          <div className="mt-auto border-t border-white/20 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                aria-label={
                  difficulty > 0
                    ? `Difficulty ${difficulty} out of 5`
                    : "Difficulty not rated yet"
                }
                className="flex flex-col gap-1.5"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-200/75">
                  Difficulty
                </span>

                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((level) => (
                    <span
                      key={level}
                      className={`h-1.5 w-4 sm:w-5 rounded-full transition-colors duration-300 ${
                        level <= difficulty
                          ? "bg-indigo-300"
                          : "bg-white/20"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {typeof course.credits === "number" &&
                Number.isFinite(course.credits) && (
                  <span className="inline-flex items-center rounded-full border border-white/25 bg-white/[0.14] px-3 py-1 text-xs font-semibold text-white whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.2)]">
                    {course.credits} Credits
                  </span>
                )}
            </div>

            <div className="mt-3.5 flex items-center justify-end gap-1.5 border-t border-white/15 pt-3 text-xs font-semibold text-white/85 transition-colors duration-300 group-hover:text-white">
              <span>View Details</span>
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="transition-transform duration-300 ease-out group-hover:translate-x-1"
                aria-hidden="true"
              >
                <path d="M5 12h14" />
                <path d="m12 5 7 7-7 7" />
              </svg>
            </div>
          </div>
        </div>
      </button>
    </div>
  );
}
