import {
  formatReviewCountLabel,
  getConfidenceDisplay,
  getConfidenceFromReviewCount,
  parseCourseSummary,
  type SummarySectionTitle,
} from "../../utils/courseSummary";

interface CourseAISummaryProps {
  summary: string | null;
  loading: boolean;
  error?: string | null;
  onRetry?: () => void;
  reviewCount?: number;
  reviewsUnavailable?: boolean;
}

function SectionIcon({ title }: { title: SummarySectionTitle }) {
  if (title === "Teaching & Learning") {
    return (
      <svg
        className="w-3.5 h-3.5 text-[#94A3B8] shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
        <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
      </svg>
    );
  }

  if (title === "Learning Experience") {
    return (
      <svg
        className="w-3.5 h-3.5 text-[#94A3B8] shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v4l2.5 2.5" />
      </svg>
    );
  }

  return (
    <svg
      className="w-3.5 h-3.5 text-[#94A3B8] shrink-0"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 11l3 3L22 4" />
      <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
    </svg>
  );
}

export default function CourseAISummary({
  summary,
  loading,
  error = null,
  onRetry,
  reviewCount,
  reviewsUnavailable = false,
}: CourseAISummaryProps) {
  const cleanText = (text: string | null) => {
    if (!text) return null;
    return text.replace(/[*#]/g, "");
  };

  const hasKnownReviewCount =
    typeof reviewCount === "number" &&
    Number.isFinite(reviewCount) &&
    reviewCount >= 0;

  const isEmptyReviewsState =
    !loading &&
    !error &&
    !reviewsUnavailable &&
    hasKnownReviewCount &&
    reviewCount === 0;

  const parsed =
    !loading && !error && !isEmptyReviewsState && !reviewsUnavailable
      ? parseCourseSummary(summary)
      : null;

  const resolvedReviewCount =
    parsed?.kind === "structured"
      ? hasKnownReviewCount && reviewCount > 0
        ? Math.floor(reviewCount)
        : parsed.data.reviewCount
      : null;

  const resolvedConfidence =
    parsed?.kind === "structured"
      ? getConfidenceDisplay(
          hasKnownReviewCount && reviewCount > 0
            ? getConfidenceFromReviewCount(Math.floor(reviewCount))
            : parsed.data.confidence
        )
      : null;

  return (
    <div className="relative rounded-2xl border border-white/[0.14] bg-white/[0.045] backdrop-blur-xl p-5 sm:p-6 text-[#E2E8F0] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-4 pb-3.5 border-b border-white/[0.09]">
        <div className="flex items-center gap-2 min-w-0">
          <svg
            className="w-4 h-4 text-[#CBD5E1] shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 6h16" />
            <path d="M4 12h11" />
            <path d="M4 18h14" />
          </svg>
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#CBD5E1] whitespace-nowrap">
            AI Smart Summary
          </h4>
        </div>

        {parsed?.kind === "structured" && resolvedConfidence ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {resolvedReviewCount !== null && resolvedReviewCount > 0 && (
              <span className="inline-flex items-center rounded-full border border-white/[0.12] bg-white/[0.05] px-2.5 py-0.5 text-[10px] font-medium tracking-wide text-[#CBD5E1] tabular-nums">
                {formatReviewCountLabel(resolvedReviewCount)}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-medium tracking-wide ${resolvedConfidence.badgeClass}`}
            >
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${resolvedConfidence.dotClass}`}
              />
              {resolvedConfidence.label}
            </span>
          </div>
        ) : (
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] rounded-full border border-white/[0.10] bg-white/[0.04] px-2.5 py-0.5">
            {isEmptyReviewsState
              ? "Awaiting reviews"
              : reviewsUnavailable
                ? "Unavailable"
                : "Synthesis"}
          </span>
        )}
      </div>

      {/* Body states */}
      {loading ? (
        <div
          aria-busy="true"
          aria-label="Generating AI smart summary"
          className="space-y-4 py-1 animate-pulse motion-reduce:animate-none"
        >
          <div className="space-y-2">
            <div className="h-2 bg-white/[0.12] rounded-full w-28" />
            <div className="h-2.5 bg-white/[0.10] rounded-full w-full" />
            <div className="h-2.5 bg-white/[0.08] rounded-full w-5/6" />
          </div>
          <div className="pt-3 border-t border-white/[0.07] space-y-2">
            <div className="h-2 bg-white/[0.10] rounded-full w-32" />
            <div className="h-2.5 bg-white/[0.08] rounded-full w-11/12" />
            <div className="h-2.5 bg-white/[0.07] rounded-full w-3/4" />
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3 space-y-2">
            <div className="h-2 bg-white/[0.10] rounded-full w-24" />
            <div className="h-2.5 bg-white/[0.08] rounded-full w-5/6" />
          </div>
        </div>
      ) : error ? (
        <div className="space-y-3">
          <p
            role="status"
            className="text-sm leading-relaxed text-[#CBD5E1]/95"
          >
            {cleanText(error)}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.16] bg-white/[0.08] px-3.5 py-1.5 text-xs font-semibold text-[#F1F5F9] hover:bg-white/[0.15] hover:border-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300/60 cursor-pointer"
            >
              Retry Summary
            </button>
          )}
        </div>
      ) : reviewsUnavailable ? (
        <p role="status" className="text-sm leading-relaxed text-[#94A3B8]">
          {cleanText(summary) ||
            "AI summary is unavailable because student reviews could not be loaded."}
        </p>
      ) : isEmptyReviewsState ? (
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-4 py-3.5 space-y-1">
          <p className="text-sm font-medium text-[#E2E8F0]">
            No summary available yet
          </p>
          <p className="text-xs leading-relaxed text-[#94A3B8]">
            Once students share reviews for this course, a concise summary will
            appear here automatically.
          </p>
        </div>
      ) : parsed?.kind === "structured" ? (
        <div className="space-y-4">
          {/* Course Overview */}
          <section className="space-y-1.5">
            <h5 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#94A3B8]">
              Course Overview
            </h5>
            <p className="text-[13.5px] leading-relaxed text-[#E2E8F0]/95">
              {parsed.data.overview}
            </p>
          </section>

          {/* Supported Detail Sections */}
          {parsed.data.sections.map((section) => (
            <section
              key={section.title}
              className="pt-3.5 border-t border-white/[0.08] space-y-1.5"
            >
              <div className="flex items-center gap-1.5">
                <SectionIcon title={section.title} />
                <h5 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#CBD5E1]/90">
                  {section.title}
                </h5>
              </div>
              <p className="text-[13.5px] leading-relaxed text-[#CBD5E1]/95">
                {section.content}
              </p>
            </section>
          ))}

          {/* Student Takeaway */}
          <section className="rounded-xl border border-white/[0.10] border-l-2 border-l-emerald-300/60 bg-white/[0.035] px-3.5 py-3 space-y-1">
            <h5 className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-200/90">
              Student Takeaway
            </h5>
            <p className="text-[13.5px] leading-relaxed text-[#E2E8F0]">
              {parsed.data.takeaway}
            </p>
          </section>
        </div>
      ) : parsed?.kind === "legacy_text" ? (
        <div className="text-sm leading-relaxed text-[#E2E8F0]/95 whitespace-pre-line">
          {parsed.text}
        </div>
      ) : (
        <p role="status" className="text-sm leading-relaxed text-[#94A3B8]">
          AI summary is temporarily unavailable. Please try again later.
        </p>
      )}
    </div>
  );
}
