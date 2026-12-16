interface CourseAISummaryProps {
  summary: string | null;
  loading: boolean;
}

export default function CourseAISummary({
  summary,
  loading,
}: CourseAISummaryProps) {
  const cleanText = (text: string | null) => {
    if (!text) return null;
    return text.replace(/[*#]/g, "");
  };

  return (
    <div className="relative rounded-2xl border border-white/[0.14] bg-white/[0.045] backdrop-blur-xl p-5 sm:p-6 text-[#E2E8F0] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
      <div className="flex items-center justify-between gap-3 mb-4 pb-3 border-b border-white/[0.09]">
          <div className="flex items-center gap-2">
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
            <h4 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#CBD5E1]">
              AI Smart Summary
            </h4>
          </div>
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-[#94A3B8] rounded-full border border-white/[0.10] bg-white/[0.04] px-2.5 py-0.5">
            Synthesis
          </span>
        </div>

        {loading ? (
          <div className="space-y-3 py-1 animate-pulse motion-reduce:animate-none">
            <div className="h-2.5 bg-white/[0.12] rounded-full w-3/4"></div>
            <div className="h-2.5 bg-white/[0.10] rounded-full w-full"></div>
            <div className="h-2.5 bg-white/[0.10] rounded-full w-5/6"></div>
            <div className="h-2.5 bg-white/[0.08] rounded-full w-2/3"></div>
          </div>
        ) : (
          <div className="text-sm leading-relaxed text-[#E2E8F0]/95 whitespace-pre-line">
            {cleanText(summary) || "AI summary is currently unavailable."}
          </div>
        )}
    </div>
  );
}