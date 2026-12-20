import type { CourseProgramme, DeliveryMode, ElectiveType } from "./course";

export interface FilterState {
  search: string;
  department: string;
  electiveType: "" | ElectiveType;
  deliveryMode: "" | DeliveryMode;
  programme: "" | CourseProgramme;
}

export type SortOption =
  | "rating_desc"
  | "difficulty_asc"
  | "difficulty_desc"
  | "dept_asc"
  | "name_asc";
