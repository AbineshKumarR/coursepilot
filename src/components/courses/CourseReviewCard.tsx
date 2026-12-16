import type { Review } from "../../types/review";

interface CourseReviewCardProps {
  review: Review;
}

export default function CourseReviewCard({
  review,
}: CourseReviewCardProps) {
  const ratingBadgeClass =
    review.rating >= 4
      ? "border-emerald-400/25 bg-emerald-400/[0.10] text-emerald-200"
      : review.rating >= 3
        ? "border-slate-300/25 bg-white/[0.09] text-[#E2E8F0]"
        : "border-rose-400/25 bg-rose-400/[0.10] text-rose-200";

  return (
    <article className="rounded-2xl border border-white/[0.14] bg-white/[0.065] hover:bg-white/[0.085] hover:border-white/[0.22] backdrop-blur-xl overflow-hidden shadow-[0_10px_30px_rgba(2,6,23,0.32),inset_0_1px_0_rgba(255,255,255,0.09)] transition-all duration-200 motion-reduce:transition-none">
      {/* Review Header */}
      <div className="px-5 sm:px-6 py-3.5 border-b border-white/[0.10] bg-white/[0.03] flex flex-wrap justify-between items-center gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-white/[0.05] px-2.5 py-1 text-[11px] font-medium tracking-wider text-[#94A3B8]">
            <span className="uppercase">YEAR:</span>
            <span className="font-semibold text-[#E2E8F0]">
              {review.yearOfStudy || "N/A"}
            </span>
          </span>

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
          EASINESS: {review.rating}/5
        </div>
      </div>

      {/* Review Content */}
      <div className="p-5 sm:p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-y-4 gap-x-8 mb-5">
          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Method of teaching
            </p>
            <p className="text-sm text-[#E2E8F0] leading-relaxed">
              {review.teachingMethod || "Not mentioned"}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Exam structure
            </p>
            <p className="text-sm text-[#E2E8F0] leading-relaxed">
              {review.examStructure || "Not mentioned"}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Leniency of course
            </p>
            <p className="text-sm text-[#E2E8F0] leading-relaxed">
              {review.leniency || "Not mentioned"}
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8]">
              Extra Classes?
            </p>
            <p className="text-sm text-[#E2E8F0] leading-relaxed">
              {review.extraClasses || "Not mentioned"}
            </p>
          </div>
        </div>

        {review.gradingComments && (
          <div className="mb-4 p-4 rounded-xl border border-white/[0.10] bg-[#060913]/45">
            <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#CBD5E1] mb-1.5">
              Grading &amp; Paper Pattern Details
            </p>
            <p className="text-sm text-[#CBD5E1] leading-relaxed">
              "{review.gradingComments}"
            </p>
          </div>
        )}

        {review.comment && (
          <div className="pt-4 border-t border-white/[0.09]">
            <p className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#94A3B8] mb-2">
              General Feedback
            </p>
            <div className="border-l-2 border-slate-400/40 pl-3.5">
              <p className="text-sm text-[#F1F5F9] leading-relaxed">
                "{review.comment}"
              </p>
            </div>
          </div>
        )}

        <div className="mt-5 pt-3 border-t border-white/[0.08] text-[11px] text-[#94A3B8]/80 text-right">
          Recorded on: {review.timestamp}
        </div>
      </div>
    </article>
  );
}