import type { Review } from "../../types/review";

interface CourseReviewCardProps {
  review: Review;
}

function formatScore(value?: number): string {
  return typeof value === "number" && Number.isFinite(value)
    ? `${value}/5`
    : "N/A";
}

function formatTimestamp(timestamp: string): string {
  const parsed = Date.parse(timestamp);
  if (Number.isNaN(parsed)) {
    return timestamp;
  }

  return new Date(parsed).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function CourseReviewCard({
  review,
}: CourseReviewCardProps) {
  const recommendationScore =
    typeof review.wouldRecommend === "number"
      ? review.wouldRecommend
      : review.rating;

  const hasRecommendation =
    typeof recommendationScore === "number" && Number.isFinite(recommendationScore);

  const ratingBadgeClass = !hasRecommendation
    ? "border-slate-300/25 bg-white/[0.09] text-[#E2E8F0]"
    : recommendationScore >= 4
      ? "border-emerald-400/25 bg-emerald-400/[0.10] text-emerald-200"
      : recommendationScore >= 3
        ? "border-slate-300/25 bg-white/[0.09] text-[#E2E8F0]"
        : "border-rose-400/25 bg-rose-400/[0.10] text-rose-200";

  const teachingMethods =
    review.teachingMethods && review.teachingMethods.length > 0
      ? review.teachingMethods
      : review.teachingMethod
        ? [review.teachingMethod]
        : [];

  return (
    <article className="rounded-2xl border border-white/[0.14] bg-white/[0.065] hover:bg-white/[0.085] hover:border-white/[0.22] backdrop-blur-xl overflow-hidden shadow-[0_10px_30px_rgba(2,6,23,0.32),inset_0_1px_0_rgba(255,255,255,0.09)] transition-all duration-200 motion-reduce:transition-none">
      {/* Review Header */}
      <div className="px-5 sm:px-6 py-3.5 border-b border-white/[0.10] bg-white/[0.03] flex flex-wrap justify-between items-center gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium tracking-wider text-[#94A3B8]">
            <span className="uppercase">SUBMITTED:</span>
            <span className="font-semibold text-[#E2E8F0]">
              {formatTimestamp(review.timestamp)}
            </span>
          </span>

          {review.yearOfStudy && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium tracking-wider text-[#94A3B8]">
              <span className="uppercase">YEAR:</span>
              <span className="font-semibold text-[#E2E8F0]">
                {review.yearOfStudy}
              </span>
            </span>
          )}

          {review.section && (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium tracking-wider text-[#94A3B8]">
              <span className="uppercase">SECTION:</span>
              <span className="font-semibold text-[#E2E8F0]">
                {review.section}
              </span>
            </span>
          )}
        </div>

        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[11px] font-semibold uppercase tracking-wider tabular-nums ${ratingBadgeClass}`}
        >
          RECOMMEND: {hasRecommendation ? `${recommendationScore}/5` : "N/A"}
        </div>
      </div>

      {/* Review Content */}
      <div className="p-5 sm:p-6 space-y-5">
        {/* Teaching Methods & Exam Structure */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8">
          <div className="space-y-1.5">
            <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Teaching methods
            </p>
            {teachingMethods.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {teachingMethods.map((method) => (
                  <span
                    key={method}
                    className="inline-flex items-center rounded-lg border border-white/[0.12] bg-white/[0.06] px-2.5 py-1 text-xs font-medium text-[#E2E8F0]"
                  >
                    {method}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-sm text-[#94A3B8]">Not specified</p>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Examination structure
            </p>
            <p className="text-sm text-[#E2E8F0] leading-relaxed">
              {review.examStructure || "Not specified"}
            </p>
          </div>
        </div>

        {/* Quantitative Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-4 border-t border-white/[0.09]">
          <div className="rounded-xl border border-white/[0.10] bg-white/[0.03] px-3.5 py-2.5">
            <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Teaching effectiveness
            </p>
            <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
              {formatScore(review.teachingEffectiveness)}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.10] bg-white/[0.03] px-3.5 py-2.5">
            <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Class engagement
            </p>
            <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
              {formatScore(review.classEngagement)}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.10] bg-white/[0.03] px-3.5 py-2.5">
            <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Conceptual difficulty
            </p>
            <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
              {formatScore(review.conceptualDifficulty)}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.10] bg-white/[0.03] px-3.5 py-2.5">
            <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Mathematical intensity
            </p>
            <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
              {formatScore(review.mathematicalIntensity)}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.10] bg-white/[0.03] px-3.5 py-2.5">
            <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Exam difficulty
            </p>
            <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
              {formatScore(review.examDifficulty)}
            </p>
          </div>

          <div className="rounded-xl border border-white/[0.10] bg-white/[0.03] px-3.5 py-2.5">
            <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Grading leniency
            </p>
            <p className="mt-1 text-sm font-bold text-[#F1F5F9] tabular-nums">
              {formatScore(review.gradingLeniency)}
            </p>
          </div>
        </div>

        {/* Additional Comments (when present) */}
        {review.comment && (
          <div className="pt-4 border-t border-white/[0.09]">
            <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8] mb-2">
              Additional Comments
            </p>
            <div className="border-l-2 border-slate-400/40 pl-3.5">
              <p className="text-sm text-[#F1F5F9] leading-relaxed whitespace-pre-line">
                &ldquo;{review.comment}&rdquo;
              </p>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
