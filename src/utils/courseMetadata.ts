import type { Course, CourseProgramme, DeliveryMode, ElectiveType } from "../types/course";

export interface SemesterInfo {
  raw: string;
  label: string;
  isUnspecified: boolean;
}

export interface ProgrammeInfo {
  programme: CourseProgramme;
  inferred: boolean;
  displayText: string;
  description: string;
}

const UNSPECIFIED_SEMESTERS = new Set(["not fixed", "not stated"]);
const ROMAN_SEMESTER_REGEX = /^(I|II|III|IV|V|VI|VII|VIII|IX|X)$/i;

/**
 * Human-readable full label for `elective_type`, or `null` when absent.
 */
export function getElectiveTypeLabel(
  electiveType?: ElectiveType | null
): string | null {
  if (electiveType === "department") return "Department Elective";
  if (electiveType === "open") return "Open Elective";
  return null;
}

/**
 * Compact badge label for `elective_type`, or `null` when absent.
 */
export function getElectiveTypeShortLabel(
  electiveType?: ElectiveType | null
): string | null {
  if (electiveType === "department") return "Dept Elective";
  if (electiveType === "open") return "Open Elective";
  return null;
}

/**
 * Human-readable label for `delivery_mode`, or `null` when absent.
 */
export function getDeliveryModeLabel(
  deliveryMode?: DeliveryMode | null
): string | null {
  if (deliveryMode === "Online" || deliveryMode === "Offline") {
    return deliveryMode;
  }
  return null;
}

/**
 * Structured representation of `semester` without inventing missing values.
 * Marks explicit placeholders (`Not fixed`, `Not stated`) so UI surfaces can
 * display them accurately in detail views without cluttering summary cards.
 */
export function getSemesterInfo(semester?: string | null): SemesterInfo | null {
  if (typeof semester !== "string") return null;
  const trimmed = semester.trim();
  if (!trimmed) return null;

  const isUnspecified = UNSPECIFIED_SEMESTERS.has(trimmed.toLowerCase());
  const label = ROMAN_SEMESTER_REGEX.test(trimmed)
    ? `Semester ${trimmed.toUpperCase()}`
    : trimmed;

  return {
    raw: trimmed,
    label,
    isUnspecified,
  };
}

/**
 * Structured representation of `programme` and `programme_inferred`.
 * Never invents a programme when the database value is null.
 */
export function getProgrammeInfo(
  programme?: CourseProgramme | null,
  programmeInferred?: boolean
): ProgrammeInfo | null {
  if (programme !== "B.Tech" && programme !== "MCA") {
    return null;
  }

  const inferred = Boolean(programmeInferred);
  return {
    programme,
    inferred,
    displayText: inferred ? `${programme} (Inferred)` : programme,
    description: inferred
      ? "Programme inferred from department catalogue context, not explicitly stated in the source list."
      : "Programme confirmed from the source catalogue.",
  };
}

/**
 * Canonical course option label preserving department and open-elective context
 * so cross-listed / duplicate course codes remain unmistakably distinct.
 */
export function formatCourseOptionLabel(course: Course): string {
  const department = course.department?.trim();
  const hasDepartment = Boolean(department) && department !== "General";
  const electiveTag = course.electiveType === "open" ? "Open" : null;

  const contextParts = [
    ...(hasDepartment ? [department] : []),
    ...(electiveTag ? [electiveTag] : []),
  ];

  const baseLabel = `${course.code} — ${course.name}`;
  return contextParts.length > 0
    ? `${baseLabel} (${contextParts.join(" · ")})`
    : baseLabel;
}

const DELIVERY_MODE_QUERY_TERMS = new Set(["online", "offline"]);
const OPEN_ELECTIVE_QUERY_TERMS = new Set(["open elective", "open electives"]);
const DEPT_ELECTIVE_QUERY_TERMS = new Set([
  "department elective",
  "department electives",
  "dept elective",
  "dept electives",
]);

/**
 * Deterministic multi-field search matcher across real catalogue fields.
 * - Trims whitespace and excludes obsolete `instructor` matching.
 * - Treats exact metadata keywords (`online`, `offline`, `open elective`,
 *   `department elective`, `inferred`) strictly as metadata filters so words
 *   like `"Nonlinear"` do not collide with `"Online"`.
 * - Preserves normal substring search for course codes, names, departments,
 *   semesters, and programmes.
 */
export function matchesCourseSearch(course: Course, rawQuery: string): boolean {
  const searchTerm = rawQuery.trim().toLowerCase();
  if (!searchTerm) return true;

  if (DELIVERY_MODE_QUERY_TERMS.has(searchTerm)) {
    return (course.deliveryMode?.toLowerCase() ?? "") === searchTerm;
  }

  if (OPEN_ELECTIVE_QUERY_TERMS.has(searchTerm)) {
    return course.electiveType === "open";
  }

  if (DEPT_ELECTIVE_QUERY_TERMS.has(searchTerm)) {
    return course.electiveType === "department";
  }

  if (searchTerm === "inferred") {
    return Boolean(course.programme && course.programmeInferred);
  }

  const department =
    course.department && course.department !== "General"
      ? course.department
      : "";
  const semesterInfo = getSemesterInfo(course.semester);
  const programmeInfo = getProgrammeInfo(
    course.programme,
    course.programmeInferred
  );

  const searchableValues = [
    course.code,
    course.name,
    department,
    semesterInfo?.raw ?? "",
    semesterInfo?.label ?? "",
    programmeInfo?.programme ?? "",
  ];

  if (searchableValues.some((value) => value.toLowerCase().includes(searchTerm))) {
    return true;
  }

  // Allow exact short metadata token matches (e.g. "open" or "department")
  // without causing unrelated word collisions in course titles.
  if (course.electiveType === searchTerm) {
    return true;
  }

  return false;
}
