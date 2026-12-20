import { useRef, type KeyboardEvent } from "react";
import type { RatingScore } from "../../types/review";

const SCORES: readonly RatingScore[] = [1, 2, 3, 4, 5];

export interface RatingLevelConfig {
  label: string;
  hex: string;
  selectedClass: string;
  unselectedHoverClass: string;
  labelTextClass: string;
}

export const RATING_LEVEL_CONFIG: Record<RatingScore, RatingLevelConfig> = {
  1: {
    label: "Poor",
    hex: "#EF4444",
    selectedClass:
      "bg-[#EF4444] border-white/80 text-white shadow-[0_10px_24px_-8px_rgba(239,68,68,0.6),inset_0_1px_0_rgba(255,255,255,0.3)]",
    unselectedHoverClass:
      "enabled:hover:border-[#EF4444]/75 enabled:hover:bg-[#EF4444]/15 enabled:hover:text-white enabled:hover:shadow-[0_10px_22px_-8px_rgba(239,68,68,0.5)]",
    labelTextClass: "text-[#FCA5A5]",
  },
  2: {
    label: "Below Average",
    hex: "#F97316",
    selectedClass:
      "bg-[#F97316] border-white/80 text-white shadow-[0_10px_24px_-8px_rgba(249,115,22,0.6),inset_0_1px_0_rgba(255,255,255,0.3)]",
    unselectedHoverClass:
      "enabled:hover:border-[#F97316]/75 enabled:hover:bg-[#F97316]/15 enabled:hover:text-white enabled:hover:shadow-[0_10px_22px_-8px_rgba(249,115,22,0.5)]",
    labelTextClass: "text-[#FDBA74]",
  },
  3: {
    label: "Average",
    hex: "#EAB308",
    selectedClass:
      "bg-[#EAB308] border-white/80 text-white shadow-[0_10px_24px_-8px_rgba(234,179,8,0.6),inset_0_1px_0_rgba(255,255,255,0.35)]",
    unselectedHoverClass:
      "enabled:hover:border-[#EAB308]/75 enabled:hover:bg-[#EAB308]/15 enabled:hover:text-white enabled:hover:shadow-[0_10px_22px_-8px_rgba(234,179,8,0.5)]",
    labelTextClass: "text-[#FDE047]",
  },
  4: {
    label: "Good",
    hex: "#84CC16",
    selectedClass:
      "bg-[#84CC16] border-white/80 text-white shadow-[0_10px_24px_-8px_rgba(132,204,22,0.6),inset_0_1px_0_rgba(255,255,255,0.35)]",
    unselectedHoverClass:
      "enabled:hover:border-[#84CC16]/75 enabled:hover:bg-[#84CC16]/15 enabled:hover:text-white enabled:hover:shadow-[0_10px_22px_-8px_rgba(132,204,22,0.5)]",
    labelTextClass: "text-[#BEF264]",
  },
  5: {
    label: "Excellent",
    hex: "#22C55E",
    selectedClass:
      "bg-[#22C55E] border-white/80 text-white shadow-[0_10px_24px_-8px_rgba(34,197,94,0.6),inset_0_1px_0_rgba(255,255,255,0.3)]",
    unselectedHoverClass:
      "enabled:hover:border-[#22C55E]/75 enabled:hover:bg-[#22C55E]/15 enabled:hover:text-white enabled:hover:shadow-[0_10px_22px_-8px_rgba(34,197,94,0.5)]",
    labelTextClass: "text-[#86EFAC]",
  },
};

export interface RatingScaleInputProps {
  id: string;
  label: string;
  value: RatingScore | null;
  onChange: (value: RatingScore) => void;
  descriptions: Record<RatingScore, string>;
  lowLabel: string;
  highLabel: string;
  error?: string;
  required?: boolean;
  disabled?: boolean;
}

export default function RatingScaleInput({
  id,
  label,
  value,
  onChange,
  descriptions,
  lowLabel,
  highLabel,
  error,
  required = true,
  disabled = false,
}: RatingScaleInputProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const labelId = `${id}-label`;
  const errorId = `${id}-error`;
  const scaleId = `${id}-scale`;
  const selectedConfig = value !== null ? RATING_LEVEL_CONFIG[value] : null;

  const handleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    if (disabled) return;

    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % SCORES.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + SCORES.length) % SCORES.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = SCORES.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextScore = SCORES[nextIndex];
      onChange(nextScore);
      buttonRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span
          id={labelId}
          className="text-xs font-semibold uppercase tracking-wider text-[#E2E8F0]"
        >
          {label}
          {required && <span className="ml-1 text-rose-300">*</span>}
        </span>

        <span
          className={`text-xs font-medium tabular-nums ${
            value !== null ? "text-slate-100" : "text-[#94A3B8]"
          }`}
        >
          {value !== null ? `${value} / 5` : "Not selected"}
        </span>
      </div>

      <div
        id={id}
        role="radiogroup"
        aria-labelledby={labelId}
        aria-required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${scaleId} ${errorId}` : scaleId}
        className="grid grid-cols-5 gap-2.5 sm:gap-3 py-1"
      >
        {SCORES.map((score, index) => {
          const config = RATING_LEVEL_CONFIG[score];
          const isSelected = value === score;
          const isTabTarget = value !== null ? isSelected : index === 0;

          return (
            <button
              key={score}
              ref={(el) => {
                buttonRefs.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={`${label}: ${score} out of 5 — ${config.label} (${descriptions[score]})`}
              data-rating-value={score}
              tabIndex={isTabTarget ? 0 : -1}
              disabled={disabled}
              onClick={() => onChange(score)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              title={`${score} — ${config.label} (${descriptions[score]})`}
              className={`relative flex h-12 sm:h-14 flex-col items-center justify-center rounded-xl border text-center transition-[transform,background-color,border-color,box-shadow,color] duration-[180ms] ease-out enabled:hover:z-10 enabled:hover:scale-[1.14] enabled:active:scale-[0.98] motion-reduce:transition-none motion-reduce:enabled:hover:scale-100 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060a] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                isSelected
                  ? config.selectedClass
                  : error
                    ? `border-rose-400/50 bg-white/[0.05] text-slate-200 ${config.unselectedHoverClass}`
                    : `border-white/[0.14] bg-white/[0.05] text-slate-200 ${config.unselectedHoverClass}`
              }`}
            >
              <span
                className={`text-base sm:text-lg font-bold tabular-nums leading-none ${
                  isSelected
                    ? "drop-shadow-[0_1px_1px_rgba(0,0,0,0.3)]"
                    : ""
                }`}
              >
                {score}
              </span>
              <span
                className={`mt-1 hidden sm:block text-[10px] font-medium leading-none truncate max-w-full px-1 ${
                  isSelected
                    ? "text-white/95 drop-shadow-[0_1px_1px_rgba(0,0,0,0.28)]"
                    : "text-slate-400"
                }`}
              >
                {config.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Selected Rating Description + Scale Endpoints */}
      <div
        id={scaleId}
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px]"
      >
        <div aria-live="polite" className="min-h-[1rem] flex items-center gap-1.5">
          {selectedConfig && value !== null ? (
            <>
              <span
                aria-hidden="true"
                className="inline-block h-2 w-2 rounded-full shrink-0"
                style={{ backgroundColor: selectedConfig.hex }}
              />
              <span className={`font-semibold ${selectedConfig.labelTextClass}`}>
                {selectedConfig.label}
              </span>
              {descriptions[value] !== selectedConfig.label && (
                <span className="text-[#94A3B8]">— {descriptions[value]}</span>
              )}
            </>
          ) : (
            <span className="text-[#94A3B8]">
              1 = {lowLabel} · 5 = {highLabel}
            </span>
          )}
        </div>

        {selectedConfig && (
          <span className="text-[#94A3B8]">
            1 = {lowLabel} · 5 = {highLabel}
          </span>
        )}
      </div>

      {error && (
        <p
          id={errorId}
          role="alert"
          className="text-xs font-medium text-rose-300"
        >
          {error}
        </p>
      )}
    </div>
  );
}
