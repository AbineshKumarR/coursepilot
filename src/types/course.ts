/**
 * Supabase `departments` table row.
 */
export interface Department {
  id: string;
  name: string;
  created_at: string;
}

/**
 * Stage 3B-2 catalogue metadata enums matching PostgreSQL CHECK constraints.
 */
export type ElectiveType = "department" | "open";
export type CourseProgramme = "B.Tech" | "MCA";
export type DeliveryMode = "Online" | "Offline";

/**
 * Supabase `courses` table row.
 */
export interface CourseRecord {
  id: string;
  course_code: string;
  course_name: string;
  department_id: string;
  credits: number | null;
  elective_type?: ElectiveType | null;
  semester?: string | null;
  programme?: CourseProgramme | null;
  programme_inferred?: boolean;
  delivery_mode?: DeliveryMode | null;
  created_at: string;
}

/**
 * Supabase `courses` row joined with its associated `departments` row
 * via the `department_id` foreign key.
 */
export interface CourseWithDepartment extends CourseRecord {
  department: Department | null;
}

/**
 * Legacy UI course model still consumed by existing Explore components
 * (`CourseCard`, `CourseDetail`, `useCourseFilters`, `constants`, `dataLoader`).
 * Kept intact so existing UI components do not require changes yet.
 */
export interface Course {
  id: string;
  code: string;
  name: string;
  department: string;
  instructor: string;
  credits: number | null;
  description: string;
  averageRating: number;
  difficulty: number;
  teachingEffectiveness?: number;
  classEngagement?: number;
  reviewCount?: number;
  electiveType?: ElectiveType | null;
  semester?: string | null;
  programme?: CourseProgramme | null;
  programmeInferred?: boolean;
  deliveryMode?: DeliveryMode | null;
}
