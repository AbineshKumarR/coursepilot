import CoursePilotLogo from "../common/CoursePilotLogo";
import ParticleWaveCanvas from "../landing/ParticleWaveCanvas";
import errorRobotImg from "../../assets/error-robot.jpg";

export interface ErrorFallbackProps {
  onRetry?: () => void;
  onGoHome?: () => void;
}

export default function ErrorFallback({
  onRetry,
  onGoHome,
}: ErrorFallbackProps) {
  const handleTryAgain = () => {
    if (onRetry) {
      onRetry();
      return;
    }
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  const handleGoHome = () => {
    if (onGoHome) {
      onGoHome();
      return;
    }
    if (typeof window !== "undefined") {
      window.location.assign("/");
    }
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="relative min-h-screen w-full overflow-x-clip bg-[#05060a] text-[#F1F5F9] flex flex-col"
    >
      {/* Ambient subtle ParticleWave background */}
      <div className="pointer-events-none fixed inset-0 z-0 opacity-30">
        <ParticleWaveCanvas fixed />
      </div>

      {/* Subtle top hairline accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-red-500/50 to-transparent"
      />

      {/* Minimal brand header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 sm:pt-8 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={handleGoHome}
          className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 cursor-pointer"
        >
          <CoursePilotLogo className="h-8 w-8" />
          <span
            style={{ fontFamily: "'Manrope', 'Inter', sans-serif" }}
            className="text-sm sm:text-base font-bold tracking-tight text-white"
          >
            CoursePilot
          </span>
        </button>

        <span className="inline-flex items-center gap-2 rounded-full border border-red-500/25 bg-red-500/[0.08] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-red-300 whitespace-nowrap">
          <span
            aria-hidden="true"
            className="h-1.5 w-1.5 rounded-full bg-red-500"
          />
          Unexpected Error
        </span>
      </header>

      {/* Main centered composition */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-10 sm:py-14 flex flex-col items-center justify-center text-center">
        {/* 3D Robot Illustration */}
        <div className="cp-status-illustration-enter w-full max-w-[290px] sm:max-w-[360px] md:max-w-[400px] mb-6 sm:mb-8">
          <div className="cp-status-float relative aspect-square w-full flex items-center justify-center">
            <img
              src={errorRobotImg}
              alt="Confused 3D robot beside a disconnected laptop"
              width={400}
              height={400}
              className="w-full h-full object-contain select-none mix-blend-lighten"
              style={{
                WebkitMaskImage:
                  "radial-gradient(circle at 50% 50%, black 58%, transparent 96%)",
                maskImage:
                  "radial-gradient(circle at 50% 50%, black 58%, transparent 96%)",
              }}
            />
          </div>
        </div>

        {/* Error Copy — never exposes stack traces or technical details */}
        <p className="cp-status-fade-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-red-400/90 mb-3">
          Recovery Mode
        </p>

        <h1
          style={{ fontFamily: "'Manrope', 'Inter', sans-serif" }}
          className="cp-status-fade-2 text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12] max-w-xl"
        >
          Oops! Something went wrong.
        </h1>

        <p className="cp-status-fade-3 mt-4 sm:mt-5 text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
          Something unexpected happened while loading CoursePilot. Don&apos;t
          worry, your experience can be restored. Please try again.
        </p>

        {/* Actions */}
        <div className="cp-status-fade-4 mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full max-w-xs sm:max-w-none">
          <button
            type="button"
            onClick={handleTryAgain}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-7 py-3 text-sm font-bold text-slate-950 hover:bg-slate-200 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060a] cursor-pointer"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <path d="M21 3v6h-6" />
            </svg>
            <span>Try Again</span>
          </button>

          <button
            type="button"
            onClick={handleGoHome}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/[0.16] bg-white/[0.06] px-7 py-3 text-sm font-semibold text-white hover:bg-white/[0.12] hover:border-white/25 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#05060a] cursor-pointer"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m3 10 9-7 9 7" />
              <path d="M5 10v10h14V10" />
            </svg>
            <span>Go Home</span>
          </button>
        </div>
      </main>

      {/* Footer */}
      <footer className="cp-status-fade-4 relative z-10 w-full max-w-5xl mx-auto px-5 sm:px-8 pb-8 sm:pb-10 pt-4 text-center space-y-1.5">
        <p className="text-xs sm:text-sm text-slate-400">
          Sorry for the inconvenience.
        </p>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
          COURSEPILOT &middot; NIT TRICHY
        </p>
      </footer>
    </div>
  );
}
