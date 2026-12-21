# CoursePilot Maintenance Mode

CoursePilot includes a built-in, environment-controlled maintenance mode that displays a full-screen maintenance page and prevents normal app startup or Supabase data fetching.

## Enable Maintenance Mode

Set the environment variable before building or running the app:

```env
VITE_MAINTENANCE_MODE=true
```

Then rebuild/redeploy the frontend (Vite reads `VITE_*` variables at build time):

- **Local development:** Set `VITE_MAINTENANCE_MODE=true` in `.env`, then restart `npm run dev`.
- **Hosting (Vercel / Netlify / Cloudflare Pages):** Set `VITE_MAINTENANCE_MODE=true` in the project environment variables and trigger a redeploy.

## Disable Maintenance Mode

Set the variable back to `false` (or remove it completely):

```env
VITE_MAINTENANCE_MODE=false
```

Rebuild and redeploy. Normal routing, Supabase client initialization, and data fetching resume immediately.

## Safety Behavior

- Maintenance mode activates **only** when `VITE_MAINTENANCE_MODE` trims (case-insensitively) to `"true"`. Unset, empty, `"false"`, `"0"`, or malformed values leave the app running normally so maintenance mode cannot be enabled accidentally in production.
- When enabled, `src/main.tsx` renders `<MaintenancePage />` directly **without** importing `App` or initializing `src/lib/supabase.ts`, avoiding unnecessary network requests and allowing maintenance mode to display even if backend environment variables are temporarily unavailable.
