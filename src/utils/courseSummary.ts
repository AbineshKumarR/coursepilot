export const ALLOWED_SUMMARY_SECTION_TITLES = [
  "Teaching & Learning",
  "Learning Experience",
  "Assessment & Evaluation",
] as const;

export type SummarySectionTitle =
  (typeof ALLOWED_SUMMARY_SECTION_TITLES)[number];

export type SummaryConfidenceLevel =
  | "limited"
  | "preliminary"
  | "moderate"
  | "stronger";

export interface StructuredSummarySection {
  title: SummarySectionTitle;
  content: string;
}

export interface StructuredCourseSummary {
  overview: string;
  sections: StructuredSummarySection[];
  takeaway: string;
  confidence: SummaryConfidenceLevel;
  reviewCount: number;
}

export type ParsedCourseSummary =
  | { kind: "structured"; data: StructuredCourseSummary }
  | { kind: "legacy_text"; text: string }
  | { kind: "invalid" };

const ALLOWED_SECTION_TITLE_SET = new Set<string>(
  ALLOWED_SUMMARY_SECTION_TITLES
);

const VALID_CONFIDENCE_SET = new Set<string>([
  "limited",
  "preliminary",
  "moderate",
  "stronger",
]);

function stripFormattingNoise(value: string): string {
  return value.replace(/\r\n/g, "\n").replace(/[*#]/g, "").trim();
}

export function getConfidenceFromReviewCount(
  reviewCount: number
): SummaryConfidenceLevel {
  if (reviewCount <= 1) return "limited";
  if (reviewCount <= 4) return "preliminary";
  if (reviewCount <= 9) return "moderate";
  return "stronger";
}

export function getConfidenceDisplay(confidence: SummaryConfidenceLevel): {
  label: string;
  badgeClass: string;
  dotClass: string;
} {
  switch (confidence) {
    case "limited":
      return {
        label: "Limited data",
        badgeClass:
          "border-amber-300/20 bg-amber-400/[0.08] text-amber-100/90",
        dotClass: "bg-amber-300/80",
      };
    case "preliminary":
      return {
        label: "Preliminary feedback",
        badgeClass: "border-white/[0.14] bg-white/[0.06] text-[#CBD5E1]",
        dotClass: "bg-slate-300/80",
      };
    case "moderate":
      return {
        label: "Moderate feedback",
        badgeClass: "border-sky-300/20 bg-sky-400/[0.08] text-sky-100/90",
        dotClass: "bg-sky-300/80",
      };
    case "stronger":
      return {
        label: "Based on recurring feedback",
        badgeClass:
          "border-emerald-300/25 bg-emerald-400/[0.10] text-emerald-200",
        dotClass: "bg-emerald-300/90",
      };
  }
}

export function formatReviewCountLabel(reviewCount: number): string {
  const safeCount = Math.max(0, Math.floor(reviewCount));
  return `${safeCount} ${safeCount === 1 ? "review" : "reviews"}`;
}

/**
 * Safely parse a summary payload returned by the `course-summary` Edge Function.
 * - Valid v2 JSON payloads return `{ kind: "structured", data }`.
 * - Malformed JSON or incomplete JSON objects return `{ kind: "invalid" }` so
 *   raw JSON is never rendered to students.
 * - Non-JSON legacy plain-text strings return `{ kind: "legacy_text", text }`.
 */
export function parseCourseSummary(
  raw: string | null | undefined
): ParsedCourseSummary {
  if (typeof raw !== "string") {
    return { kind: "invalid" };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { kind: "invalid" };
  }

  const looksLikeJson =
    trimmed.startsWith("{") ||
    trimmed.startsWith("[") ||
    /^```(?:json)?/i.test(trimmed);

  if (looksLikeJson) {
    const candidate = trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    let parsed: unknown;
    try {
      parsed = JSON.parse(candidate);
    } catch {
      return { kind: "invalid" };
    }

    if (
      parsed === null ||
      typeof parsed !== "object" ||
      Array.isArray(parsed)
    ) {
      return { kind: "invalid" };
    }

    const obj = parsed as Record<string, unknown>;
    const overview =
      typeof obj.overview === "string"
        ? stripFormattingNoise(obj.overview)
        : "";
    const takeaway =
      typeof obj.takeaway === "string"
        ? stripFormattingNoise(obj.takeaway)
        : "";

    if (!overview || !takeaway) {
      return { kind: "invalid" };
    }

    if (!Array.isArray(obj.sections)) {
      return { kind: "invalid" };
    }

    const sections: StructuredSummarySection[] = [];
    const seenTitles = new Set<string>();

    for (const item of obj.sections) {
      if (item === null || typeof item !== "object" || Array.isArray(item)) {
        continue;
      }
      const section = item as Record<string, unknown>;
      const title =
        typeof section.title === "string" ? section.title.trim() : "";
      if (!ALLOWED_SECTION_TITLE_SET.has(title) || seenTitles.has(title)) {
        continue;
      }
      const content =
        typeof section.content === "string"
          ? stripFormattingNoise(section.content)
          : "";
      if (!content) {
        continue;
      }
      seenTitles.add(title);
      sections.push({
        title: title as SummarySectionTitle,
        content,
      });
    }

    const reviewCount =
      typeof obj.reviewCount === "number" &&
      Number.isFinite(obj.reviewCount) &&
      obj.reviewCount >= 0
        ? Math.floor(obj.reviewCount)
        : 0;

    const confidence =
      typeof obj.confidence === "string" &&
      VALID_CONFIDENCE_SET.has(obj.confidence)
        ? (obj.confidence as SummaryConfidenceLevel)
        : getConfidenceFromReviewCount(reviewCount);

    return {
      kind: "structured",
      data: {
        overview,
        sections,
        takeaway,
        confidence,
        reviewCount,
      },
    };
  }

  const cleaned = stripFormattingNoise(trimmed);
  if (!cleaned) {
    return { kind: "invalid" };
  }

  return { kind: "legacy_text", text: cleaned };
}
