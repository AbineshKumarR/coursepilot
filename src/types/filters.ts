export interface FilterState {
  search: string;
  department: string;
}

export type SortOption =
  | "rating_desc"
  | "difficulty_asc"
  | "difficulty_desc"
  | "dept_asc"
  | "name_asc";
