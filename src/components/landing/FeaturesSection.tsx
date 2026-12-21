import gsap from "gsap";
import "./FeaturesSection.css";

interface JourneyStage {
  number: string;
  label: string;
  headline: string;
  description: string;
}

const JOURNEY_STAGES: JourneyStage[] = [
  {
    number: "01",
    label: "EXPLORE",
    headline: "You can't choose what you don't know exists.",
    description:
      "Discover electives and minors across departments beyond your usual circle.",
  },
  {
    number: "02",
    label: "FILTER",
    headline: "Not every course is meant for everyone.",
    description:
      "Narrow your options fast using department filters and keyword search.",
  },
  {
    number: "03",
    label: "EVALUATE",
    headline: "A course title doesn't tell the whole story.",
    description:
      "Read authentic student reviews and grading patterns before deciding.",
  },
  {
    number: "04",
    label: "AI ASSIST",
    headline: "Skip the guesswork before you commit.",
    description:
      "Get instant AI review summaries and clear answers to course questions.",
  },
];

interface ArtworkDot {
  id: number;
  desktopOnly?: boolean;
  // Stage 1 (Explore / Chaos): open organic distribution across 400x300 viewBox
  exploreX: number;
  exploreY: number;
  // Stage 2 (Filter / Order): aligned 4x3 (or 3x3 on mobile) horizontal stream
  filterX: number;
  filterY: number;
  // Stage 3 (Evaluate / Clarity): precision 4x3 (or 3x3) matrix
  clarityX: number;
  clarityY: number;
  // Stage 4 (AI Assist / Synthesis): balanced geometric halo around focal center
  aiX: number;
  aiY: number;
}

// Deterministic target coordinates inside 400x300 viewBox (safe margin 36..364, 32..268)
const ARTWORK_DOTS: ArtworkDot[] = [
  { id: 0, exploreX: 46, exploreY: 54, filterX: 110, filterY: 96, clarityX: 252, clarityY: 52, aiX: 200, aiY: 42 },
  { id: 1, exploreX: 132, exploreY: 38, filterX: 170, filterY: 96, clarityX: 284, clarityY: 52, aiX: 254, aiY: 58 },
  { id: 2, exploreX: 236, exploreY: 64, filterX: 230, filterY: 96, clarityX: 316, clarityY: 52, aiX: 294, aiY: 96 },
  { id: 3, desktopOnly: true, exploreX: 344, exploreY: 42, filterX: 290, filterY: 96, clarityX: 348, clarityY: 52, aiX: 308, aiY: 150 },
  { id: 4, exploreX: 62, exploreY: 162, filterX: 110, filterY: 150, clarityX: 252, clarityY: 84, aiX: 294, aiY: 204 },
  { id: 5, exploreX: 154, exploreY: 214, filterX: 170, filterY: 150, clarityX: 284, clarityY: 84, aiX: 254, aiY: 242 },
  { id: 6, exploreX: 274, exploreY: 148, filterX: 230, filterY: 150, clarityX: 316, clarityY: 84, aiX: 200, aiY: 258 },
  { id: 7, desktopOnly: true, exploreX: 352, exploreY: 192, filterX: 290, filterY: 150, clarityX: 348, clarityY: 84, aiX: 146, aiY: 242 },
  { id: 8, exploreX: 84, exploreY: 258, filterX: 110, filterY: 204, clarityX: 252, clarityY: 116, aiX: 106, aiY: 204 },
  { id: 9, exploreX: 196, exploreY: 266, filterX: 170, filterY: 204, clarityX: 284, clarityY: 116, aiX: 92, aiY: 150 },
  { id: 10, exploreX: 306, exploreY: 248, filterX: 230, filterY: 204, clarityX: 316, clarityY: 116, aiX: 106, aiY: 96 },
  { id: 11, desktopOnly: true, exploreX: 360, exploreY: 112, filterX: 290, filterY: 204, clarityX: 348, clarityY: 116, aiX: 146, aiY: 58 },
];

export type FeaturesTimelineMode = "desktop" | "mobile";

export function resetFeaturesTimelineState(panel: HTMLElement) {
  const animatedNodes = panel.querySelectorAll<HTMLElement | SVGElement>(
    "[data-desktop-progress], [data-mobile-progress], [data-desktop-stage], [data-mobile-stage], [data-desktop-node], [data-mobile-node], [data-journey-closing], [data-geo], [data-rhs-num], [data-rhs-word], [data-dot]"
  );
  gsap.set(animatedNodes, {
    clearProps: "transform,opacity,visibility,backgroundColor,color,borderColor",
  });
}

export function createFeaturesTimeline(
  panel: HTMLElement,
  mode: FeaturesTimelineMode = "desktop"
): gsap.core.Timeline {
  const tl = gsap.timeline({ defaults: { ease: "power2.out" } });

  const closingEl = panel.querySelector<HTMLElement>("[data-journey-closing]");

  if (mode === "desktop") {
    const progressFill = panel.querySelector<HTMLElement>("[data-desktop-progress]");
    const stageCards = gsap.utils.toArray<HTMLElement>("[data-desktop-stage]", panel);
    const stageNodes = gsap.utils.toArray<HTMLElement>("[data-desktop-node]", panel);

    // Progress starts strictly at 0% after Panel 2 entrance finishes
    if (progressFill) {
      tl.fromTo(
        progressFill,
        { scaleY: 0 },
        { scaleY: 0.16, duration: 0.22, ease: "none" },
        0.06
      )
        .to(progressFill, { scaleY: 0.44, duration: 0.65, ease: "none" }, 0.85)
        .to(progressFill, { scaleY: 0.72, duration: 0.65, ease: "none" }, 1.6)
        .to(progressFill, { scaleY: 1, duration: 0.6, ease: "none" }, 2.35);
    }

    // 01 — EXPLORE
    if (stageCards[0]) {
      tl.fromTo(
        stageCards[0],
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.28 },
        0.08
      ).to(stageCards[0], { opacity: 0.56, duration: 0.38 }, 0.88);
    }
    if (stageNodes[0]) {
      tl.fromTo(
        stageNodes[0],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1 },
        { backgroundColor: "#ffffff", color: "#000000", scale: 1.06, duration: 0.24 },
        0.08
      ).to(
        stageNodes[0],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1, duration: 0.3 },
        0.88
      );
    }

    // 02 — FILTER
    if (stageCards[1]) {
      tl.fromTo(
        stageCards[1],
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.32 },
        0.88
      ).to(stageCards[1], { opacity: 0.56, duration: 0.38 }, 1.62);
    }
    if (stageNodes[1]) {
      tl.fromTo(
        stageNodes[1],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1 },
        { backgroundColor: "#ffffff", color: "#000000", scale: 1.06, duration: 0.28 },
        0.88
      ).to(
        stageNodes[1],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1, duration: 0.3 },
        1.62
      );
    }

    // 03 — EVALUATE
    if (stageCards[2]) {
      tl.fromTo(
        stageCards[2],
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.32 },
        1.62
      ).to(stageCards[2], { opacity: 0.56, duration: 0.38 }, 2.35);
    }
    if (stageNodes[2]) {
      tl.fromTo(
        stageNodes[2],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1 },
        { backgroundColor: "#ffffff", color: "#000000", scale: 1.06, duration: 0.28 },
        1.62
      ).to(
        stageNodes[2],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1, duration: 0.3 },
        2.35
      );
    }

    // 04 — AI ASSIST
    if (stageCards[3]) {
      tl.fromTo(
        stageCards[3],
        { autoAlpha: 0, y: 16 },
        { autoAlpha: 1, y: 0, duration: 0.35 },
        2.35
      );
    }
    if (stageNodes[3]) {
      tl.fromTo(
        stageNodes[3],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1 },
        { backgroundColor: "#ffffff", color: "#000000", scale: 1.08, duration: 0.3 },
        2.35
      );
    }
  } else {
    // Mobile: strictly ONE active stage visible at a time
    const progressFill = panel.querySelector<HTMLElement>("[data-mobile-progress]");
    const mobileStages = gsap.utils.toArray<HTMLElement>("[data-mobile-stage]", panel);
    const mobileNodes = gsap.utils.toArray<HTMLElement>("[data-mobile-node]", panel);

    if (progressFill) {
      tl.fromTo(
        progressFill,
        { scaleY: 0 },
        { scaleY: 0.16, duration: 0.22, ease: "none" },
        0.06
      )
        .to(progressFill, { scaleY: 0.44, duration: 0.65, ease: "none" }, 0.85)
        .to(progressFill, { scaleY: 0.72, duration: 0.65, ease: "none" }, 1.6)
        .to(progressFill, { scaleY: 1, duration: 0.6, ease: "none" }, 2.35);
    }

    // Mobile 01
    if (mobileStages[0]) {
      tl.fromTo(
        mobileStages[0],
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.26 },
        0.08
      ).to(mobileStages[0], { autoAlpha: 0, y: -8, duration: 0.2 }, 0.82);
    }
    if (mobileNodes[0]) {
      tl.fromTo(
        mobileNodes[0],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1 },
        { backgroundColor: "#ffffff", color: "#000000", scale: 1.08, duration: 0.24 },
        0.08
      ).to(
        mobileNodes[0],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1, duration: 0.2 },
        0.85
      );
    }

    // Mobile 02
    if (mobileStages[1]) {
      tl.fromTo(
        mobileStages[1],
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.26 },
        0.92
      ).to(mobileStages[1], { autoAlpha: 0, y: -8, duration: 0.2 }, 1.56);
    }
    if (mobileNodes[1]) {
      tl.fromTo(
        mobileNodes[1],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1 },
        { backgroundColor: "#ffffff", color: "#000000", scale: 1.08, duration: 0.24 },
        0.92
      ).to(
        mobileNodes[1],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1, duration: 0.2 },
        1.6
      );
    }

    // Mobile 03
    if (mobileStages[2]) {
      tl.fromTo(
        mobileStages[2],
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.26 },
        1.66
      ).to(mobileStages[2], { autoAlpha: 0, y: -8, duration: 0.2 }, 2.28);
    }
    if (mobileNodes[2]) {
      tl.fromTo(
        mobileNodes[2],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1 },
        { backgroundColor: "#ffffff", color: "#000000", scale: 1.08, duration: 0.24 },
        1.66
      ).to(
        mobileNodes[2],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1, duration: 0.2 },
        2.32
      );
    }

    // Mobile 04
    if (mobileStages[3]) {
      tl.fromTo(
        mobileStages[3],
        { autoAlpha: 0, y: 12 },
        { autoAlpha: 1, y: 0, duration: 0.28 },
        2.38
      );
    }
    if (mobileNodes[3]) {
      tl.fromTo(
        mobileNodes[3],
        { backgroundColor: "#000000", color: "#ffffff", scale: 1 },
        { backgroundColor: "#ffffff", color: "#000000", scale: 1.08, duration: 0.26 },
        2.38
      );
    }
  }

  if (closingEl) {
    tl.fromTo(
      closingEl,
      { autoAlpha: 0, y: 10 },
      { autoAlpha: 1, y: 0, duration: 0.35 },
      2.45
    );
  }

  // RHS Artwork: EXPLORE (0..0.85) -> FILTER (0.85..1.50) -> EVALUATE (1.60..2.25) -> AI ASSIST (2.35..2.95)
  const blockA = panel.querySelector<HTMLElement>('[data-geo="block-a"]');
  const frameB = panel.querySelector<HTMLElement>('[data-geo="frame-b"]');
  const circleC = panel.querySelector<HTMLElement>('[data-geo="circle-c"]');
  const gateTop = panel.querySelector<HTMLElement>('[data-geo="gate-top"]');
  const gateBottom = panel.querySelector<HTMLElement>('[data-geo="gate-bottom"]');
  const clarityCard = panel.querySelector<HTMLElement>('[data-geo="clarity-card"]');
  const gridOverlay = panel.querySelector<HTMLElement>('[data-geo="grid-lines"]');
  const rhsNums = gsap.utils.toArray<HTMLElement>("[data-rhs-num]", panel);
  const rhsWords = gsap.utils.toArray<HTMLElement>("[data-rhs-word]", panel);
  const dots = gsap.utils.toArray<SVGCircleElement>("[data-dot]", panel);

  if (gridOverlay) {
    tl.fromTo(
      gridOverlay,
      { opacity: 0.16 },
      { opacity: 0.34, duration: 0.65, ease: "none" },
      0.85
    )
      .to(gridOverlay, { opacity: 0.52, duration: 0.65, ease: "none" }, 1.6)
      .to(gridOverlay, { opacity: 0.65, duration: 0.6, ease: "none" }, 2.35);
  }

  if (blockA) {
    tl.fromTo(
      blockA,
      { xPercent: -24, yPercent: -18, rotation: -14, scale: 0.92 },
      { xPercent: -6, yPercent: 0, rotation: 0, scale: 1, duration: 0.65, ease: "power1.inOut" },
      0.85
    )
      .to(
        blockA,
        { xPercent: 0, yPercent: 4, rotation: 0, scale: 1.03, duration: 0.65, ease: "power1.inOut" },
        1.6
      )
      .to(
        blockA,
        { xPercent: 0, yPercent: 0, rotation: 0, scale: 1.05, duration: 0.6, ease: "power1.inOut" },
        2.35
      );
  }

  if (frameB) {
    tl.fromTo(
      frameB,
      { xPercent: 26, yPercent: 22, rotation: 18, scale: 0.86 },
      { xPercent: 8, yPercent: 4, rotation: 0, scale: 0.96, duration: 0.65, ease: "power1.inOut" },
      0.85
    )
      .to(
        frameB,
        { xPercent: 0, yPercent: 0, rotation: 0, scale: 1, duration: 0.65, ease: "power1.inOut" },
        1.6
      )
      .to(
        frameB,
        { xPercent: 0, yPercent: 0, rotation: 45, scale: 0.84, duration: 0.6, ease: "power1.inOut" },
        2.35
      );
  }

  if (circleC) {
    tl.fromTo(
      circleC,
      { xPercent: -45, yPercent: 48, scale: 1.15 },
      { xPercent: 6, yPercent: -6, scale: 0.9, duration: 0.65, ease: "power1.inOut" },
      0.85
    )
      .to(
        circleC,
        { xPercent: 22, yPercent: -24, scale: 0.78, duration: 0.65, ease: "power1.inOut" },
        1.6
      )
      .to(
        circleC,
        { xPercent: 0, yPercent: 0, scale: 1.25, duration: 0.6, ease: "power1.inOut" },
        2.35
      );
  }

  if (gateTop) {
    tl.fromTo(
      gateTop,
      { xPercent: -105, opacity: 0.35 },
      { xPercent: 0, opacity: 1, duration: 0.65, ease: "power1.inOut" },
      0.85
    )
      .to(gateTop, { xPercent: 18, opacity: 0.95, duration: 0.65, ease: "power1.inOut" }, 1.6)
      .to(gateTop, { xPercent: 40, opacity: 0.85, duration: 0.6, ease: "power1.inOut" }, 2.35);
  }

  if (gateBottom) {
    tl.fromTo(
      gateBottom,
      { xPercent: 105, opacity: 0.35 },
      { xPercent: 0, opacity: 1, duration: 0.65, ease: "power1.inOut" },
      0.85
    )
      .to(gateBottom, { xPercent: -18, opacity: 0.95, duration: 0.65, ease: "power1.inOut" }, 1.6)
      .to(gateBottom, { xPercent: -40, opacity: 0.85, duration: 0.6, ease: "power1.inOut" }, 2.35);
  }

  if (clarityCard) {
    tl.fromTo(
      clarityCard,
      { autoAlpha: 0, y: 16, scale: 0.94 },
      { autoAlpha: 1, y: 0, scale: 1, duration: 0.45 },
      2.4
    );
  }

  // Oversized numerals & kinetic words: 01 -> 02 -> 03 -> 04
  if (rhsNums[0] && rhsNums[1] && rhsNums[2] && rhsNums[3]) {
    tl.fromTo(rhsNums[0], { autoAlpha: 0.95, y: 0 }, { autoAlpha: 0, y: -16, duration: 0.3 }, 0.85)
      .fromTo(rhsNums[1], { autoAlpha: 0, y: 16 }, { autoAlpha: 0.95, y: 0, duration: 0.35 }, 0.95)
      .to(rhsNums[1], { autoAlpha: 0, y: -16, duration: 0.3 }, 1.6)
      .fromTo(rhsNums[2], { autoAlpha: 0, y: 16 }, { autoAlpha: 0.95, y: 0, duration: 0.35 }, 1.7)
      .to(rhsNums[2], { autoAlpha: 0, y: -16, duration: 0.3 }, 2.35)
      .fromTo(rhsNums[3], { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.35 }, 2.45);
  }

  if (rhsWords[0] && rhsWords[1] && rhsWords[2] && rhsWords[3]) {
    tl.fromTo(rhsWords[0], { autoAlpha: 1, x: 0 }, { autoAlpha: 0, x: -14, duration: 0.28 }, 0.85)
      .fromTo(rhsWords[1], { autoAlpha: 0, x: 14 }, { autoAlpha: 1, x: 0, duration: 0.32 }, 0.95)
      .to(rhsWords[1], { autoAlpha: 0, x: -14, duration: 0.28 }, 1.6)
      .fromTo(rhsWords[2], { autoAlpha: 0, x: 14 }, { autoAlpha: 1, x: 0, duration: 0.32 }, 1.7)
      .to(rhsWords[2], { autoAlpha: 0, x: -14, duration: 0.28 }, 2.35)
      .fromTo(rhsWords[3], { autoAlpha: 0, x: 14 }, { autoAlpha: 1, x: 0, duration: 0.32 }, 2.45);
  }

  // Deterministic scroll-coupled particle interpolation across all 4 stages
  dots.forEach((dot, idx) => {
    const spec = ARTWORK_DOTS[idx];
    if (!spec) return;

    const filterDx = spec.filterX - spec.exploreX;
    const filterDy = spec.filterY - spec.exploreY;
    const clarityDx = spec.clarityX - spec.exploreX;
    const clarityDy = spec.clarityY - spec.exploreY;
    const aiDx = spec.aiX - spec.exploreX;
    const aiDy = spec.aiY - spec.exploreY;

    tl.fromTo(
      dot,
      { x: 0, y: 0, opacity: 0.58 },
      { x: filterDx, y: filterDy, opacity: 0.82, duration: 0.65, ease: "none" },
      0.85
    )
      .to(
        dot,
        { x: clarityDx, y: clarityDy, opacity: 0.92, duration: 0.65, ease: "none" },
        1.6
      )
      .to(
        dot,
        { x: aiDx, y: aiDy, opacity: 1, duration: 0.6, ease: "none" },
        2.35
      );
  });

  // Brief hold at Stage 04 Synthesis before Panel 3 enters from top
  tl.to({}, { duration: 0.2 }, 2.95);

  return tl;
}

function StageCard({ stage }: { stage: JourneyStage }) {
  return (
    <div className="panel2-stage-card bg-black text-white border border-white/25 p-3 md:p-2.5 lg:p-3.5">
      <div className="mb-1">
        <span className="text-[10px] font-black uppercase tracking-[0.22em] text-white/75">
          {stage.number} — {stage.label}
        </span>
      </div>

      <h3 className="panel2-stage-headline font-extrabold text-white mb-1">
        {stage.headline}
      </h3>

      <p className="panel2-stage-desc text-white/85">
        {stage.description}
      </p>
    </div>
  );
}

interface FeaturesSectionProps {
  onNextSection?: () => void;
}

function FeaturesSection({ onNextSection }: FeaturesSectionProps) {
  return (
    <section
      id="features"
      data-panel="2"
      aria-label="The Course Selection Journey"
      className="landing-panel z-20 bg-red-600 text-white"
    >
      <div className="panel2-shell">
        <div className="panel2-grid grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 lg:gap-12 items-center">
          {/* LEFT COLUMN: Section Intro + Vertical Progress Timeline */}
          <div className="panel2-col md:col-span-6 lg:col-span-5 flex flex-col">
            {/* Section Introduction */}
            <div className="panel2-intro mb-3 sm:mb-5">
              <span className="panel2-eyebrow inline-block bg-black text-white text-[10px] sm:text-xs font-bold uppercase tracking-[0.22em] px-2.5 py-1 mb-1.5 sm:mb-2.5 border border-white/25">
                THE COURSE SELECTION JOURNEY
              </span>

              <h2 className="panel2-heading font-black text-white mb-1 sm:mb-2">
                Your next elective deserves more than a guess.
              </h2>

              <p className="panel2-subtext text-white/95 font-medium">
                Every good course decision starts with the right information.
              </p>
            </div>

            {/* DESKTOP & TABLET (md+): 4 Sequential Vertical Stages */}
            <div className="hidden md:block relative pl-11 min-w-0">
              <div
                aria-hidden="true"
                className="absolute left-[13px] top-3.5 bottom-3.5 w-0.5 bg-black/45"
              >
                <div
                  data-desktop-progress
                  className="w-full h-full bg-white origin-top"
                />
              </div>

              <div className="panel2-stages-list flex flex-col gap-3 lg:gap-3.5 min-w-0">
                {JOURNEY_STAGES.map((stage) => (
                  <article
                    key={stage.number}
                    data-desktop-stage={stage.number}
                    className="panel2-stage-hidden relative min-w-0"
                  >
                    <span
                      data-desktop-node={stage.number}
                      aria-hidden="true"
                      className="absolute -left-11 top-3 flex h-7 w-7 items-center justify-center border-2 border-white bg-black text-xs font-black tracking-tight text-white"
                    >
                      {stage.number}
                    </span>

                    <StageCard stage={stage} />
                  </article>
                ))}
              </div>
            </div>

            {/* MOBILE (< md): Vertical Progress Indicator + ONE Active Stage at a Time */}
            <div className="md:hidden relative pl-9 min-w-0 w-full">
              <div
                aria-hidden="true"
                className="absolute left-[10px] top-2 bottom-2 w-0.5 bg-black/45"
              >
                <div
                  data-mobile-progress
                  className="w-full h-full bg-white origin-top"
                />
              </div>

              {/* Four Numbered Progress Indicators along the Vertical Track */}
              <div
                aria-hidden="true"
                className="absolute left-0 top-1 bottom-1 flex flex-col justify-between"
              >
                {JOURNEY_STAGES.map((stage) => (
                  <span
                    key={stage.number}
                    data-mobile-node={stage.number}
                    className="flex h-[22px] w-[22px] items-center justify-center border-2 border-white bg-black text-[9px] font-black text-white"
                  >
                    {stage.number}
                  </span>
                ))}
              </div>

              {/* CSS Grid Single-Slot Container: automatically expands to fit wrapped text */}
              <div className="panel2-mobile-stage-slot">
                {JOURNEY_STAGES.map((stage) => (
                  <article
                    key={stage.number}
                    data-mobile-stage={stage.number}
                    className="panel2-stage-hidden panel2-mobile-stage"
                  >
                    <StageCard stage={stage} />
                  </article>
                ))}
              </div>
            </div>

            {/* Closing Statement */}
            <div
              data-journey-closing
              className="panel2-stage-hidden panel2-closing mt-2.5 sm:mt-4 flex items-center gap-2.5"
            >
              <span aria-hidden="true" className="h-0.5 w-6 bg-black shrink-0" />
              <p className="panel2-closing-pill text-xs sm:text-sm font-black uppercase tracking-[0.14em] bg-black text-white px-3 py-1.5 border border-white/40">
                Explore smarter. Choose confidently.
              </p>
            </div>
          </div>

          {/* RIGHT COLUMN (Desktop RHS / Mobile BOTTOM): Kinetic Artwork */}
          <div className="panel2-col md:col-span-6 lg:col-span-7">
            <div
              aria-hidden="true"
              className="panel2-artwork relative w-full overflow-hidden border-2 border-black bg-red-600 shadow-[8px_8px_0_0_#000000]"
            >
              {/* Architectural Grid & Crosshairs */}
              <div
                data-geo="grid-lines"
                className="pointer-events-none absolute inset-0"
              >
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/40" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/40" />
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/40" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/40" />
                <div className="absolute top-3 left-3 h-3 w-3 border-t-2 border-l-2 border-white" />
                <div className="absolute top-3 right-3 h-3 w-3 border-t-2 border-r-2 border-white" />
                <div className="absolute bottom-3 left-3 h-3 w-3 border-b-2 border-l-2 border-white" />
                <div className="absolute bottom-3 right-3 h-3 w-3 border-b-2 border-r-2 border-white" />
              </div>

              {/* Single SVG Dot Constellation */}
              <svg
                viewBox="0 0 400 300"
                preserveAspectRatio="xMidYMid meet"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                {ARTWORK_DOTS.map((dot) => (
                  <circle
                    key={dot.id}
                    data-dot={dot.id}
                    cx={dot.exploreX}
                    cy={dot.exploreY}
                    r="3.4"
                    fill="#ffffff"
                    className={dot.desktopOnly ? "panel2-dot-desktop-only" : undefined}
                  />
                ))}
              </svg>

              {/* Kinetic Oversized Stage Numerals (01 -> 02 -> 03 -> 04) */}
              <div className="pointer-events-none absolute top-3 right-4 sm:top-5 sm:right-6 h-14 sm:h-28 w-24 sm:w-40 text-right font-black leading-none select-none">
                <span
                  data-rhs-num="1"
                  className="panel2-reduced-hide absolute inset-0 flex items-start justify-end text-5xl sm:text-7xl md:text-8xl text-black"
                >
                  01
                </span>
                <span
                  data-rhs-num="2"
                  className="panel2-reduced-hide absolute inset-0 flex items-start justify-end text-5xl sm:text-7xl md:text-8xl text-black opacity-0"
                >
                  02
                </span>
                <span
                  data-rhs-num="3"
                  className="panel2-reduced-hide absolute inset-0 flex items-start justify-end text-5xl sm:text-7xl md:text-8xl text-white opacity-0"
                >
                  03
                </span>
                <span
                  data-rhs-num="4"
                  className="absolute inset-0 flex items-start justify-end text-5xl sm:text-7xl md:text-8xl text-white"
                >
                  04
                </span>
              </div>

              {/* Filter Framing Gates */}
              <div
                data-geo="gate-top"
                className="pointer-events-none absolute top-[18%] left-0 h-3 sm:h-5 w-1/2 bg-black border-r-2 border-white"
              />
              <div
                data-geo="gate-bottom"
                className="pointer-events-none absolute bottom-[16%] right-0 h-3 sm:h-5 w-1/2 bg-black border-l-2 border-white"
              />

              {/* Geometric Circle Counterbalance */}
              <div
                data-geo="circle-c"
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-14 w-14 sm:h-24 sm:w-24 rounded-full bg-black border-2 border-white"
              />

              {/* White Outline Alignment Frame */}
              <div
                data-geo="frame-b"
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[66%] w-[64%] border-2 border-white"
              >
                <span className="absolute -top-2 -left-2 h-3 w-3 bg-white" />
                <span className="absolute -bottom-2 -right-2 h-3 w-3 bg-white" />
              </div>

              {/* Bold Black Architectural Monolith */}
              <div
                data-geo="block-a"
                className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[62%] sm:w-[50%] bg-black text-white border-2 border-white p-3 sm:p-5 md:p-6"
              >
                <div className="flex items-center justify-between border-b border-white/25 pb-1.5 sm:pb-2 mb-1.5 sm:mb-3">
                  <span className="text-[9px] sm:text-[10px] font-black tracking-[0.25em] uppercase text-white/75">
                    NITT ELECTIVES
                  </span>
                  <span className="text-[9px] sm:text-[10px] font-black tracking-[0.2em] text-white">
                    +
                  </span>
                </div>

                {/* Kinetic State Word */}
                <div className="relative h-6 sm:h-10 overflow-hidden mb-1 sm:mb-2">
                  <span
                    data-rhs-word="1"
                    className="panel2-reduced-hide absolute inset-0 text-base sm:text-2xl md:text-3xl font-black tracking-tight text-white"
                  >
                    CHAOS → DISCOVER
                  </span>
                  <span
                    data-rhs-word="2"
                    className="panel2-reduced-hide absolute inset-0 text-base sm:text-2xl md:text-3xl font-black tracking-tight text-white opacity-0"
                  >
                    ORDER → FILTER
                  </span>
                  <span
                    data-rhs-word="3"
                    className="panel2-reduced-hide absolute inset-0 text-base sm:text-2xl md:text-3xl font-black tracking-tight text-white opacity-0"
                  >
                    CLARITY → EVALUATE
                  </span>
                  <span
                    data-rhs-word="4"
                    className="absolute inset-0 text-base sm:text-2xl md:text-3xl font-black tracking-tight text-white"
                  >
                    SYNTHESIS → AI ASSIST
                  </span>
                </div>

                <p className="hidden sm:block text-[11px] md:text-xs text-white/80 leading-snug">
                  From scattered course codes to AI-backed confidence.
                </p>
              </div>

              {/* Final Clarity Anchor Badge */}
              <div
                data-geo="clarity-card"
                className="panel2-stage-hidden pointer-events-none absolute bottom-3 left-3 sm:bottom-5 sm:left-5 bg-black text-white border-2 border-white px-2.5 py-1.5 sm:px-4 sm:py-2.5"
              >
                <p className="text-[9px] sm:text-[10px] font-black uppercase tracking-[0.22em] text-white/75">
                  STAGE 04 — AI ASSIST
                </p>
                <p className="text-[11px] sm:text-sm font-black uppercase tracking-wider text-white">
                  INFORMED DECISION
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {onNextSection && (
        <button
          type="button"
          onClick={onNextSection}
          aria-label="Scroll to next section: Why CoursePilot"
          className="absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-4 right-3 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-30 inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/30 bg-black/55 text-white/90 hover:bg-black/80 hover:text-white backdrop-blur-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className="landing-scroll-chevron"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      )}
    </section>
  );
}

export default FeaturesSection;
