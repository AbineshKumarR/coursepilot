/**
 * Evaluates whether scheduled maintenance mode is enabled.
 * Strictly requires the trimmed lowercase string `"true"` so unset,
 * empty, or misconfigured values never accidentally lock production.
 */
export function isMaintenanceModeEnabled(raw?: string): boolean {
  return typeof raw === "string" && raw.trim().toLowerCase() === "true";
}

export const MAINTENANCE_MODE = isMaintenanceModeEnabled(
  import.meta.env?.VITE_MAINTENANCE_MODE
);
