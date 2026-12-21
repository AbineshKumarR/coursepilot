<div align="center">

# CoursePilot

**Discover electives. Explore experiences. Make informed decisions.**

A student elective discovery and peer-review platform built for **NIT Tiruchirappalli**.

[![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%26_Edge_Functions-3FCF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Gemini API](https://img.shields.io/badge/Gemini_API-Structured_Summaries-4285F4?style=flat-square&logo=google&logoColor=white)](https://ai.google.dev/)

[About](#about-the-project) · [Screenshots](#screenshots--preview) · [Features](#features) · [Architecture](#application-architecture) · [Getting Started](#getting-started) · [Database](#database-overview) · [AI Summaries](#ai-summary-system) · [Security](#security-considerations)

</div>

---

## About the Project

Choosing electives at NIT Tiruchirappalli often relies on scattered chat threads, outdated spreadsheets, and word-of-mouth opinions. Course catalogues rarely tell students how a course is actually taught, how math-heavy the content feels, what the exam structure looks like, or how peers experienced the grading.

**CoursePilot** brings elective discovery and anonymous peer feedback together in one place:

- Students can browse department and open electives using real catalogue metadata instead of fragmented lists.
- Reviews capture structured ratings across teaching effectiveness, engagement, conceptual difficulty, math intensity, exam difficulty, grading leniency, and overall recommendation—alongside teaching methods and exam format.
- Cached AI-generated summaries synthesize submitted feedback into concise, scannable insights while explicitly communicating how many reviews support the summary.

---

## Screenshots / Preview

### Landing Page

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/landing%20page/slide1.png" alt="CoursePilot landing page hero with ParticleWave background" width="100%" />
      <br /><sub><b>Hero Section</b> — Midnight canvas with animated particle wave</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/landing%20page/slide2.png" alt="CoursePilot course selection journey section highlighting AI assist" width="100%" />
      <br /><sub><b>Selection Journey</b> — Explore, filter, evaluate, and AI assist</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/landing%20page/slide3.png" alt="CoursePilot about section explaining why the platform exists for NIT Trichy" width="100%" />
      <br /><sub><b>About Section</b> — Why CoursePilot exists for NIT Trichy</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/landing%20page/slide4.png" alt="CoursePilot landing page footer with call to action and attribution" width="100%" />
      <br /><sub><b>Footer & CTA</b> — Direct entry to Explore Courses and contact</sub>
    </td>
  </tr>
</table>

### Explore Courses & AI Smart Summary

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/explore%20page/page1.png" alt="Explore Courses page with search, filters, sorting, and 393 course cards" width="100%" />
      <br /><sub><b>Student Feedback Hub</b> — Search, multi-facet filters, sync controls, and catalogue cards</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/explore%20page/page2.png" alt="Course detail modal displaying recommendation score, AI Smart Summary, and student review card" width="100%" />
      <br /><sub><b>Course Detail & AI Smart Summary</b> — Structured summary with review count and confidence badge</sub>
    </td>
  </tr>
</table>

### Write a Review & Confirmation

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/write%20review%20page/page1.png" alt="Write a Review page featuring searchable and filterable course picker" width="100%" />
      <br /><sub><b>Course Picker</b> — Search by code or name, filter by department or elective type</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/write%20review%20page/page2.png" alt="Review submission confirmation modal with View Course in Explore and Submit Another Review buttons" width="100%" />
      <br /><sub><b>Submission Confirmation</b> — Animated modal with direct link back to Explore</sub>
    </td>
  </tr>
</table>

*(Status illustrations used by the maintenance and unexpected error views are stored at `src/assets/maintenance-robot.jpg` and `src/assets/error-robot.jpg`.)*

---

## Features

- **Elective Discovery (`/explore`)**: Browse department and open electives sourced from Supabase PostgreSQL, with course cards displaying code, name, department, credits, and metadata badges.
- **Course Metadata Surfacing**: Displays elective type (`department` / `open`), delivery mode (`Online` / `Offline`), semester, and programme (`B.Tech` / `MCA`), distinguishing confirmed values from inferred programme tags and omitting missing fields instead of inventing defaults.
- **Search, Filtering & Sorting**:
  - Trimmed search across course code, name, department, and exact metadata terms (preventing accidental substring collisions such as `"Online"` matching `"Nonlinear"`).
  - Filter by department, elective type, delivery mode, and programme, with quick filter reset.
  - Sort courses deterministically with clear handling for unreviewed courses.
- **UUID-Safe Course Identity**: All selection, routing (`/explore?courseId=...`, `/write-review?courseId=...`), review association, and duplicate course code resolution (e.g., cross-listed codes across departments) use course UUIDs.
- **Course Detail Modal**: Shows aggregated recommendation/difficulty/teaching/engagement metrics, accurate response counts (never displaying misleading zeros when reviews fail to load), full peer reviews ordered newest-first, and the AI Smart Summary panel.
- **Structured Review Submission (`/write-review`)**:
  - Searchable, filterable `CoursePicker` supporting course code/name search and department filtering.
  - Multi-select teaching methods loaded dynamically from Supabase.
  - Colour-graded 1–5 rating selectors with hover/focus feedback and live scale labels across 7 review dimensions.
  - Exam structure selection (`2 CTs + Endsem`, `Midsem + Endsem`, or custom `Other` input with length limits) and optional comments.
  - Atomic submission via the `public.submit_review` PostgreSQL RPC with client- and server-side validation.
  - Achievement-style confirmation modal (`ReviewSuccessModal`) with direct navigation back to the reviewed course in `/explore`.
- **AI Smart Summary**: Server-side Gemini summary generation behind a Supabase Edge Function, returning validated structured JSON with persistent PostgreSQL caching, invalidation triggers, concurrency leases, and Upstash Redis rate limiting.
- **Maintenance Mode & Error Resilience**:
  - Environment-controlled maintenance view (`VITE_MAINTENANCE_MODE=true`) that skips initializing the Supabase client or firing data requests.
  - Route-aware and root-level React `ErrorBoundary` with a dedicated recovery fallback (`Try Again` / `Go Home`) that keeps stack traces out of production UI.
  - Connectivity monitoring (`useNetworkStatus`), contextual offline banners, partial-failure banners when reviews fail independently of courses, and form data preservation when review submission fails.
  - Distinct empty states for an empty catalogue, no matching search/filter results, and courses with zero reviews.
- **Responsive Design & Accessibility**: Mobile, tablet, and desktop layouts with keyboard-accessible modals/controls, focus-visible styling, semantic ARIA roles, and `prefers-reduced-motion` support.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript 5.8, Vite 6, React Router 8 (`react-router`), Tailwind CSS 3.4, PostCSS, Autoprefixer |
| **Motion & UI** | GSAP 3.15 (`@gsap/react`), custom CSS keyframe animations, Canvas 2D (`ParticleWaveCanvas`, `UnderwaterCausticsCanvas`), Font Awesome 6 & Google Fonts (`Inter`, `Manrope`) |
| **Backend & Database** | Supabase (`@supabase/supabase-js` v2), PostgreSQL (RLS, triggers, `SECURITY DEFINER` RPCs), Supabase Edge Functions (Deno runtime) |
| **AI Integration** | Google Gemini API (`gemini-3-flash-preview`) invoked exclusively server-side via the `course-summary` Edge Function |
| **Caching & Rate Limiting** | PostgreSQL persistent summary cache (`public.course_ai_summaries`) with lease locking + Upstash Redis REST API (atomic Lua two-tier rate limiter) |
| **Testing** | Node.js built-in test runner (`node --test`), Vite SSR module loading, `react-dom/server` static markup assertions |

---

## Application Architecture

CoursePilot keeps all privileged AI calls, persistent cache writes, and database validation off the browser client:

```mermaid
flowchart TB
    Student["Student Browser"]

    subgraph Frontend["React 19 + Vite + TypeScript SPA"]
        Routes["Router: /, /explore, /write-review"]
        Boundary["ErrorBoundary & Maintenance Gate"]
        Services["Supabase Services & Hooks"]
    end

    subgraph Supabase["Supabase Platform"]
        Postgres["PostgreSQL: departments, courses, reviews, teaching_methods, review_teaching_methods"]
        SubmitRPC["RPC: public.submit_review (SECURITY DEFINER)"]
        CacheTable["Cache: public.course_ai_summaries + Triggers"]
        EdgeFn["Edge Function: course-summary (Deno)"]
    end

    Upstash["Upstash Redis (Two-Tier Rate Limiter)"]
    Gemini["Google Gemini API (gemini-3-flash-preview)"]

    Student --> Boundary --> Routes --> Services
    Services -->|"Anon Key (SELECT, RLS)"| Postgres
    Services -->|"RPC call (validated atomic insert)"| SubmitRPC
    SubmitRPC -->|"Writes review + method links"| Postgres
    Postgres -->|"Invalidation triggers"| CacheTable
    Services -->|"POST { courseId }"| EdgeFn
    EdgeFn -->|"Outer & generation limits"| Upstash
    EdgeFn -->|"Secret-checked cache & lease RPCs"| CacheTable
    EdgeFn -->|"Anon SELECT reviews"| Postgres
    EdgeFn -->|"Structured JSON prompt (server key)"| Gemini
```

### Key Architectural Decisions

- **No direct client writes to review tables:** Direct `INSERT` privileges on `reviews` and `review_teaching_methods` are revoked from `PUBLIC`, `anon`, and `authenticated`. All submissions go through `public.submit_review(...)` for atomic validation and insertion.
- **No direct browser-to-Gemini calls:** The Gemini API key lives exclusively in Supabase Edge Function secrets. The browser sends only `{ courseId }`, never forged review payloads or prompts.
- **Maintenance gate before Supabase initialization:** `src/main.tsx` checks `VITE_MAINTENANCE_MODE` before dynamically importing `src/App.tsx`, so maintenance mode never evaluates `src/lib/supabase.ts` or triggers background requests.
- **Decoupled data fetching:** `useCourseData` and `useWriteReviewData` use `Promise.allSettled` and request-ID guards so partial failures (e.g., reviews unavailable while courses load) never collapse the entire UI or overwrite fresher responses.

---

## Project Structure

```text
.
├── docs/
│   ├── screenshots/                  # Landing, Explore, and Write Review UI screenshots
│   └── maintenance-mode.md           # Maintenance mode toggle guide
├── public/                           # Favicons and app icon
├── src/
│   ├── assets/                       # 3D illustrations for maintenance & error views
│   ├── components/
│   │   ├── common/                   # Shared logo & review CTA button
│   │   ├── courses/                  # Cards, modal, AI summary, filters, picker, rating input, review form & modal
│   │   ├── landing/                  # Landing sections, footer & Canvas backgrounds
│   │   ├── layout/                   # MainLayout & Navbar
│   │   └── status/                   # ErrorBoundary, ErrorFallback & MaintenancePage
│   ├── config/
│   │   └── maintenance.ts            # Strict opt-in maintenance mode parser
│   ├── hooks/                        # Data loaders, filtering/sorting & connectivity hooks
│   ├── lib/
│   │   └── supabase.ts               # Browser Supabase client initialization
│   ├── pages/                        # LandingPage, ExplorePage & WriteReviewPage
│   ├── services/                     # Supabase queries, RPC wrapper & Edge Function client
│   ├── types/                        # Course, review & filter TypeScript definitions
│   ├── utils/                        # Metadata helpers, summary parser, error copy & form validation
│   ├── App.tsx                       # Route definitions & route-level ErrorBoundary
│   ├── index.css                     # Tailwind directives & custom keyframe animations
│   └── main.tsx                      # Root ErrorBoundary, maintenance gate & dynamic App bootstrap
├── supabase/
│   ├── config.toml                   # Supabase CLI & function config
│   ├── functions/course-summary/     # Deno Edge Function (index, handler, rate limiter, import map)
│   ├── import/                       # Historical clean-slate catalogue import SQL snapshot
│   └── migrations/                   # Ordered SQL schema, RPC, cache & trigger migrations
├── tests/                            # 7 Node.js unit, integration & SSR test files
├── .env.example                      # Safe placeholder environment variables
├── index.html                        # HTML entry point & external font/icon links
├── package.json                      # Scripts and dependencies
├── tailwind.config.js                # Tailwind CSS configuration
├── tsconfig.json                     # TypeScript compiler configuration
└── vite.config.ts                    # Vite config (dev server on port 5173)
```

---

## Getting Started

### Prerequisites

- **Node.js** (v20+ recommended; tests use `node --test` and ESM)
- **npm**
- A **Supabase** project configured with the migrations under `supabase/migrations/` (and the `course-summary` Edge Function deployed for AI summaries)

### Local Setup

1. **Clone the repository**

   ```bash
   git clone https://github.com/AbineshKumarR/new-course-pilot.git
   cd new-course-pilot
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Configure environment variables**

   Copy `.env.example` to `.env` and fill in your Supabase project values:

   ```bash
   cp .env.example .env
   ```

   *(On Windows PowerShell: `Copy-Item .env.example .env`)*

4. **Start the development server**

   ```bash
   npm run dev
   ```

   Vite runs on `http://localhost:5173` by default (matching `DEFAULT_ALLOWED_ORIGINS` in the `course-summary` Edge Function).

---

## Environment Variables

### Frontend (`.env` / Hosting Build Variables)

All `VITE_*` variables are embedded into the browser bundle at build time. Never put secret keys in `VITE_*` variables.

| Variable | Required | Visibility | Purpose |
|---|---|---|---|
| `VITE_SUPABASE_URL` | Yes | Public | Supabase project API URL used by `src/lib/supabase.ts` |
| `VITE_SUPABASE_ANON_KEY` | Yes | Public | Supabase anon/publishable key subject to PostgreSQL RLS |
| `VITE_MAINTENANCE_MODE` | No | Public | Set to `"true"` to show the maintenance page; defaults to disabled (`false`) |

Example `.env`:

```env
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_MAINTENANCE_MODE=false
```

### Edge Function Secrets (`course-summary`)

Configured via Supabase Edge Function secrets (`supabase secrets set ...`), never in `.env`:

| Secret / Variable | Required | Visibility | Purpose |
|---|---|---|---|
| `GEMINI_API_KEY` | Yes | Secret | Google Gemini API key sent via `x-goog-api-key` header |
| `UPSTASH_REDIS_REST_URL` | Yes | Secret | Upstash Redis REST endpoint for two-tier rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | Yes | Secret | Upstash Redis bearer token |
| `SUMMARY_CACHE_SECRET` | Yes | Secret | Shared secret hashed into `private.internal_secrets` to authorize summary cache RPCs |
| `ALLOWED_ORIGINS` | Recommended | Config | Comma-separated list of allowed frontend origins (defaults to `http://localhost:5173`) |
| `SUPABASE_URL` | Provided by Supabase | Platform | Automatically injected into Edge Functions |
| `SUPABASE_ANON_KEY` | Provided by Supabase | Platform | Automatically injected into Edge Functions |

---

## Database Overview

The migrations in `supabase/migrations/` and frontend queries reference the following core schema objects:

```mermaid
erDiagram
    departments ||--o{ courses : "contains"
    courses ||--o{ reviews : "receives"
    courses ||--o| course_ai_summaries : "caches summary"
    reviews ||--o{ review_teaching_methods : "links"
    teaching_methods ||--o{ review_teaching_methods : "tagged on"

    departments {
        uuid id PK
        text name
        timestamptz created_at
    }

    courses {
        uuid id PK
        text course_code
        text course_name
        uuid department_id FK
        numeric credits
        text elective_type
        text semester
        text programme
        boolean programme_inferred
        text delivery_mode
        timestamptz created_at
    }

    reviews {
        uuid id PK
        uuid course_id FK
        int teaching_effectiveness
        int class_engagement
        int conceptual_difficulty
        int mathematical_intensity
        int exam_difficulty
        int grading_leniency
        int would_recommend
        text exam_structure
        text exam_structure_other
        text additional_comments
        timestamptz created_at
    }

    teaching_methods {
        uuid id PK
        text name
    }

    review_teaching_methods {
        uuid review_id FK
        uuid teaching_method_id FK
    }

    course_ai_summaries {
        uuid course_id PK
        text summary_text
        text model_name
        int prompt_version
        int review_count
        int sample_count
        text dataset_hash
        bigint cache_revision
        boolean is_valid
        uuid generation_lock_token
        timestamptz lock_expires_at
        timestamptz expires_at
    }
```

### Migrations

| Migration File | Responsibility |
|---|---|
| `20261217125500_submit_review_rpc.sql` | Revokes direct `INSERT` on review tables and defines the atomic, validated `public.submit_review(...)` RPC. |
| `20261217174700_course_ai_summaries_cache.sql` | Creates `private.internal_secrets`, `public.course_ai_summaries` with RLS enabled and direct access revoked, invalidation triggers, and secret-authenticated cache/lease RPCs. |
| `20261218142500_real_elective_catalogue_schema.sql` | Evolves `public.courses` with catalogue metadata columns, CHECK constraints, composite uniqueness on `(department_id, course_code)`, and migration audit tracking. |

*(Cross-listed courses share identical course codes across different departments, so uniqueness is scoped per `(department_id, course_code)` and all app links rely on `courses.id` UUIDs.)*

---

## AI Summary System

CoursePilot generates AI Smart Summaries server-side through the `supabase/functions/course-summary` Edge Function—not directly from the browser.

```mermaid
sequenceDiagram
    participant UI as CourseDetail / CourseAISummary
    participant Fn as Edge Function (course-summary)
    participant RL as Upstash Redis
    participant DB as PostgreSQL Cache & Reviews
    participant AI as Google Gemini API

    UI->>Fn: POST { courseId }
    Fn->>RL: Outer limit (60 req / 10 min per IP)
    Fn->>DB: Check cache (model, prompt_version = 3, TTL)
    alt Cache hit
        DB-->>Fn: Cached JSON summary
        Fn-->>UI: 200 { summary }
    else Cache miss
        Fn->>DB: Acquire generation lease (25s lock)
        alt Another worker holds lease
            Fn->>DB: Poll cache briefly (no duplicate Gemini call)
            Fn-->>UI: 200 { summary } or 503 Retry-After
        else Lease acquired
            Fn->>RL: Inner limit (10/10m per IP, 500/day global)
            Fn->>DB: Fetch newest up to 50 reviews
            alt Zero reviews
                Fn->>DB: Release lease
                Fn-->>UI: 200 empty-reviews message
            else Reviews exist
                Fn->>AI: Request validated JSON (maxOutputTokens: 2048)
                AI-->>Fn: Structured JSON response
                Fn->>Fn: Validate complete prose, strip report headings, enforce real reviewCount & confidence
                Fn->>DB: Conditional save (lock token + cache_revision match)
                Fn-->>UI: 200 { summary }
            end
        end
    end
```

### Summary Design Details

- **Model & Prompt Version:** Uses `gemini-3-flash-preview` with `SUMMARY_PROMPT_VERSION = 3` and `thinkingConfig.thinkingBudget = 256` inside `maxOutputTokens = 2048` to avoid mid-sentence truncation.
- **Structured Output:** Gemini is constrained via `responseMimeType: "application/json"` and `responseSchema` returning:
  - `overview` — concise, natural snapshot strictly grounded in submitted reviews.
  - `sections` — only supported sections from `Teaching & Learning`, `Learning Experience`, and `Assessment & Evaluation`.
  - `takeaway` — practical guidance for students considering the elective.
  - `confidence` (`limited`, `preliminary`, `moderate`, `stronger`) and `reviewCount` — **always overwritten server-side** from the actual database count.
- **Quality & Grounding Rules:** Omits course codes/names from the prompt to prevent metadata echoing, bans redundant report-style headings, strips stray prefixes if generated, rejects incomplete sentences (`502`, never cached), and frames single-review feedback explicitly as one student's experience.
- **Caching & Invalidation:** Valid summaries are cached for **30 days**. PostgreSQL triggers automatically invalidate cached rows on `INSERT`, `UPDATE`, `DELETE`, or `TRUNCATE` of `reviews` and `review_teaching_methods`, and on `course_code`/`course_name` updates. Stale mid-flight writes are rejected via `cache_revision` checks.
- **Frontend Safety:** `src/utils/courseSummary.ts` parses payloads into `{ kind: "structured" | "legacy_text" | "invalid" }`, ensuring malformed JSON never leaks raw braces into the UI.

---

## Testing and Quality Checks

Scripts defined in `package.json`:

| Command | Description |
|---|---|
| `npm run dev` | Starts the Vite development server on port `5173` |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Serves the built `dist/` bundle locally |

Additional checks:

```bash
# TypeScript type check (no emit)
npx tsc --noEmit

# Run the automated Node.js test suite
node --test tests/*.test.mjs
```

### Test Suites (`tests/`)

| File | Coverage |
|---|---|
| `courseSummaryFunction.test.mjs` | Edge Function validation, CORS, rate limiting, persistent caching, lease locking, trigger simulator, v3 structured JSON & report-heading stripping |
| `courseSummaryService.test.mjs` | Frontend summary service error handling, `parseCourseSummary`, and `CourseAISummary` SSR states |
| `dataResilience.test.mjs` | `useCourseData` and `useWriteReviewData` partial-failure and out-of-order response guards |
| `displayCorrectness.test.mjs` | Display rendering for `CourseCard`, `CourseDetail`, `CourseReviewCard`, and `ReviewForm` |
| `maintenanceAndErrors.test.mjs` | `isMaintenanceModeEnabled`, offline/error copy helpers, `MaintenancePage`, `ErrorFallback`, and `ErrorBoundary` |
| `reviewSubmission.test.mjs` | Review form validation and `submit_review` RPC payload mapping |
| `sortingAndDeterminism.test.mjs` | Deterministic course/review sorting and comparator safety *(includes a live Supabase `SELECT` check requiring `.env`)* |

---

## Deployment

No hosting-provider config file (such as `vercel.json`, `netlify.toml`, or `public/_redirects`) is committed in this repository, and no public deployed URL is listed here.

When deploying to a static host (Vercel, Netlify, Cloudflare Pages, etc.):

1. **Build settings:** Build command `npm run build`, output directory `dist`.
2. **SPA routing fallback:** Configure a rewrite rule so direct navigation to `/explore` and `/write-review` serves `/index.html`.
3. **Frontend environment variables:** Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and optionally `VITE_MAINTENANCE_MODE=false`.
4. **Supabase Edge Function:** Deploy `course-summary` with `supabase functions deploy course-summary`, set `GEMINI_API_KEY`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `SUMMARY_CACHE_SECRET`, and configure `ALLOWED_ORIGINS` to include your deployed frontend origin.
5. **Maintenance mode:** See [docs/maintenance-mode.md](./docs/maintenance-mode.md) for safely toggling scheduled maintenance windows.

---

## Security Considerations

### Implemented Protections

- **Row Level Security & Restricted Writes:** Direct `INSERT` privileges on `reviews` and `review_teaching_methods` are revoked from client roles; writes go solely through `public.submit_review(...)` with `SET search_path = ''` and full server-side validation.
- **Locked-Down Summary Cache:** `public.course_ai_summaries` has RLS enabled with direct access revoked from `PUBLIC`, `anon`, and `authenticated`. Cache RPCs validate a SHA-256 hash stored in `private.internal_secrets` (never exposed via PostgREST).
- **Server-Side Secrets Only:** `GEMINI_API_KEY`, `UPSTASH_REDIS_REST_TOKEN`, and `SUMMARY_CACHE_SECRET` exist only in the Edge Function environment—never in `src/` or `VITE_*` variables.
- **Two-Tier Rate Limiting (Fail-Closed):** Upstash Redis enforces an outer limit (`60 req / 10 min` per hashed client IP) and inner generation limits (`10 req / 10 min` per hashed IP, `500 / UTC day` global) using strict `cf-connecting-ip` extraction and atomic Lua scripts.
- **CORS & Input Validation:** `course-summary` validates `Origin` against `ALLOWED_ORIGINS`, enforces `POST`-only with a `2048`-byte body cap, accepts only UUID `courseId` values, and rejects malformed/oversized review submissions.
- **Error Sanitization:** UI error surfaces avoid leaking stack traces, SQL states, or upstream API error messages.

### Future Recommendations

- Add rate limiting / bot protection (e.g., Turnstile or CAPTCHA) in front of the anonymous `public.submit_review` RPC.
- Review and keep base-table `pg_policies` and `role_table_grants` tracked directly in versioned migrations for full reproducibility.
- Optimize large static illustration images (`src/assets/*.jpg`) to WebP for faster loads on slower mobile connections.

---

## Roadmap

Proposed future improvements (not yet implemented):

- Adding a `test` script to `package.json` and CI workflow checks (typecheck, build, offline unit tests).
- Hosting configuration for SPA fallback rewrites.
- Bot/abuse protection on anonymous review submissions.
- Route-level code splitting for smaller initial JavaScript chunks.
- Image format optimization (`.jpg` → `.webp`) for status illustrations.

---

## Contributing

1. **Fork** the repository.
2. **Create a feature branch:**
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Make your changes** and keep commits focused.
4. **Run checks:**
   ```bash
   npx tsc --noEmit
   npm run build
   node --test tests/*.test.mjs
   ```
   *(Note: `sortingAndDeterminism.test.mjs` performs a live read-only Supabase query and requires `.env`.)*
5. **Open a pull request** describing what changed and how it was tested.

---

## License

No `LICENSE` file is currently present in this repository. Licensing terms have not yet been specified.

---

## Acknowledgements

- Built for the **NIT Tiruchirappalli** student community to make elective selection more transparent.
- Supported by **The Product Folks (NIT Trichy)** as attributed in the application footer.
