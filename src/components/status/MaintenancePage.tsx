import CoursePilotLogo from "../common/CoursePilotLogo";
import ParticleWaveCanvas from "../landing/ParticleWaveCanvas";
import maintenanceRobotImg from "../../assets/maintenance-robot.jpg";

export default function MaintenancePage() {
  return (
    <div className="relative min-h-screen w-full overflow-x-clip bg-[#05060a] text-[#F1F5F9] flex flex-col">
      {/* Ambient subtle ParticleWave background */}
      <div className="pointer-events-none fixed inset-0 z-0 opacity-35">
        <ParticleWaveCanvas fixed />
      </div>

      {/* Subtle top hairline accent */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-10 h-px bg-gradient-to-r from-transparent via-red-500/45 to-transparent"
      />

      {/* Minimal brand header */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 sm:pt-8 flex items-center justify-between gap-4">
        <div className="inline-flex items-center gap-2.5">
          <CoursePilotLogo className="h-8 w-8" />
          <span
            style={{ fontFamily: "'Manrope', 'Inter', sans-serif" }}
            className="text-sm sm:text-base font-bold tracking-tight text-white"
          >
            CoursePilot
          </span>
        </div>

        <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.10] bg-white/[0.04] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300 whitespace-nowrap">
          <span
            aria-hidden="true"
            className="cp-status-dot h-1.5 w-1.5 rounded-full bg-red-500"
          />
          Maintenance
        </span>
      </header>

      {/* Main centered composition */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto px-5 sm:px-8 py-10 sm:py-14 flex flex-col items-center justify-center text-center">
        {/* 3D Robot Illustration */}
        <div className="cp-status-illustration-enter w-full max-w-[290px] sm:max-w-[360px] md:max-w-[400px] mb-6 sm:mb-8">
          <div className="cp-status-float relative aspect-square w-full flex items-center justify-center">
            <img
              src={maintenanceRobotImg}
              alt="Friendly 3D robot repairing a laptop during scheduled maintenance"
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

        {/* Status Copy */}
        <p className="cp-status-fade-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-red-400/90 mb-3">
          Scheduled Maintenance
        </p>

        <h1
          style={{ fontFamily: "'Manrope', 'Inter', sans-serif" }}
          className="cp-status-fade-2 text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12] max-w-xl"
        >
          We&apos;ll be back shortly.
        </h1>

        <p className="cp-status-fade-3 mt-4 sm:mt-5 text-sm sm:text-base text-slate-300 leading-relaxed max-w-lg">
          CoursePilot is undergoing scheduled maintenance to make your experience
          better. We&apos;re working behind the scenes to get everything running
          smoothly.
        </p>
      </main>

      {/* Footer */}
      <footer className="cp-status-fade-4 relative z-10 w-full max-w-5xl mx-auto px-5 sm:px-8 pb-8 sm:pb-10 pt-4 text-center space-y-1.5">
        <p className="text-xs sm:text-sm text-slate-400">
          Thank you for your patience.
        </p>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-slate-500">
          COURSEPILOT &middot; NIT TRICHY
        </p>
      </footer>
    </div>
  );
}
