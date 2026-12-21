import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

import UnderwaterCausticsCanvas from "./UnderwaterCausticsCanvas";
import "./AboutSection.css";

gsap.registerPlugin(useGSAP);

interface ContentSlab {
  number: string;
  heading: string;
  body: string;
}

const OPENING_PARAGRAPHS = [
  "Every semester, students have decisions to make. Which elective should I take? Is the course interesting? How demanding is it? What's the professor's teaching style like?",
  "The course catalogue gives you the basics, but there's often a lot more you'd like to know before making a choice. So you ask seniors, message friends, search through old group chats, and try to piece everything together.",
  "That's where CoursePilot comes in.",
];

const CONTENT_SLABS: ContentSlab[] = [
  {
    number: "01",
    heading: "Built around our campus",
    body: "NIT Trichy has its own departments, electives, minors, professors, and academic culture. CoursePilot is designed around that ecosystem, with the needs of our students at the centre.",
  },
  {
    number: "02",
    heading: "Experiences worth sharing",
    body: "A student who has already taken a course has something valuable to share with the next person considering it. We want to make those experiences easier to find and contribute.",
  },
  {
    number: "03",
    heading: "More information. Better decisions.",
    body: "No two students have exactly the same interests or priorities. CoursePilot helps you explore the available information, but the final choice is always yours.",
  },
];

export function getAboutPanDistance(panel: HTMLElement): number {
  const panEl = panel.querySelector<HTMLElement>("[data-about-pan]");
  if (!panEl) return 0;

  const viewportHeight = panel.clientHeight || window.innerHeight || 1;
  const overflow = panEl.scrollHeight - viewportHeight;
  return overflow > 4 ? Math.ceil(overflow + 12) : 0;
}

export function resetAboutScrollState(panel: HTMLElement) {
  const panEl = panel.querySelector<HTMLElement>("[data-about-pan]");
  if (panEl) {
    gsap.set(panEl, { clearProps: "transform" });
  }
}

const ABOUT_OPENING_HOLD_UNITS = 0.4;
const ABOUT_MAIN_PHASE_UNITS = 1.4;
const ABOUT_CLOSING_HOLD_UNITS = 0.3;

export function createAboutScrollTimeline(panel: HTMLElement): gsap.core.Timeline {
  const tl = gsap.timeline();
  const panEl = panel.querySelector<HTMLElement>("[data-about-pan]");
  const distance = getAboutPanDistance(panel);

  // Reduced overall Section 3 scroll allocation (~27% shorter reading phase) while preserving entry, mobile pan, and closing breath
  tl.addLabel("aboutOpening", 0)
    .to({}, { duration: ABOUT_OPENING_HOLD_UNITS }, 0)
    .addLabel("aboutSlabs", ABOUT_OPENING_HOLD_UNITS);

  if (panEl && distance > 0) {
    // Mobile: hold opening first, pan naturally across slabs, then hold closing statement before Panel 4
    tl.fromTo(
      panEl,
      { y: 0 },
      {
        y: () => -getAboutPanDistance(panel),
        ease: "none",
        duration: ABOUT_MAIN_PHASE_UNITS,
      },
      ABOUT_OPENING_HOLD_UNITS
    );
  } else {
    // Desktop: keep settled composition still while users absorb the slabs and underwater caustics
    tl.to({}, { duration: ABOUT_MAIN_PHASE_UNITS }, ABOUT_OPENING_HOLD_UNITS);
  }

  tl.addLabel("aboutClosing", ABOUT_OPENING_HOLD_UNITS + ABOUT_MAIN_PHASE_UNITS)
    .to({}, { duration: ABOUT_CLOSING_HOLD_UNITS }, ABOUT_OPENING_HOLD_UNITS + ABOUT_MAIN_PHASE_UNITS);

  return tl;
}

interface AboutSectionProps {
  onNextSection?: () => void;
}

function AboutSection({ onNextSection }: AboutSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const panel3 = sectionRef.current;
      if (!panel3) return;

      const eyebrow = panel3.querySelector<HTMLElement>('[data-about-reveal="eyebrow"]');
      const headline = panel3.querySelector<HTMLElement>('[data-about-reveal="headline"]');
      const paragraphs = gsap.utils.toArray<HTMLElement>('[data-about-reveal="para"]', panel3);
      const slabs = gsap.utils.toArray<HTMLElement>('[data-about-reveal="slab"]', panel3);
      const closing = panel3.querySelector<HTMLElement>('[data-about-reveal="closing"]');
      const allTargets = [eyebrow, headline, ...paragraphs, ...slabs, closing].filter(
        (el): el is HTMLElement => Boolean(el)
      );

      const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

      if (motionQuery.matches) {
        gsap.set(allTargets, { clearProps: "transform,opacity,visibility" });
        return;
      }

      gsap.set([eyebrow, headline, ...paragraphs], { autoAlpha: 0, y: 20 });
      gsap.set(slabs, { autoAlpha: 0, y: 26 });
      if (closing) {
        gsap.set(closing, { autoAlpha: 0, y: 16 });
      }

      const revealTl = gsap.timeline({ paused: true });

      if (eyebrow) {
        revealTl.to(
          eyebrow,
          { autoAlpha: 1, y: 0, duration: 0.45, ease: "power3.out" },
          0
        );
      }

      if (headline) {
        revealTl.to(
          headline,
          { autoAlpha: 1, y: 0, duration: 0.65, ease: "power3.out" },
          0.06
        );
      }

      if (paragraphs.length > 0) {
        revealTl.to(
          paragraphs,
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.55,
            stagger: 0.1,
            ease: "power2.out",
          },
          0.18
        );
      }

      if (slabs.length > 0) {
        revealTl.to(
          slabs,
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.65,
            stagger: 0.13,
            ease: "power3.out",
          },
          0.34
        );
      }

      if (closing) {
        revealTl.to(
          closing,
          { autoAlpha: 1, y: 0, duration: 0.6, ease: "power2.out" },
          0.72
        );
      }

      let isRevealed = false;
      let initRafId: number | null = null;
      const panel4 = document.querySelector<HTMLElement>('[data-panel="4"]');

      const evaluateSectionPresence = () => {
        if (motionQuery.matches) {
          gsap.set(allTargets, { clearProps: "transform,opacity,visibility" });
          return;
        }

        const vh = window.innerHeight || 1;
        const vw = window.innerWidth || 1;
        const p3Top = panel3.getBoundingClientRect().top;
        const p4Left = panel4 ? panel4.getBoundingClientRect().left : vw;

        const shouldEnter = p3Top >= -vh * 0.45 && p4Left > vw * 0.25;
        const exitedUpward = p3Top < -vh * 0.88;
        const coveredByPanel4 = p4Left <= vw * 0.16;

        if (!isRevealed && shouldEnter) {
          isRevealed = true;
          revealTl.play(0);
        } else if (isRevealed && (exitedUpward || coveredByPanel4)) {
          isRevealed = false;
          revealTl.pause(0);
        }
      };

      const observer = new MutationObserver(() => {
        evaluateSectionPresence();
      });

      observer.observe(panel3, {
        attributes: true,
        attributeFilter: ["style", "inert"],
      });

      if (panel4) {
        observer.observe(panel4, {
          attributes: true,
          attributeFilter: ["style", "inert"],
        });
      }

      window.addEventListener("scroll", evaluateSectionPresence, { passive: true });
      window.addEventListener("resize", evaluateSectionPresence, { passive: true });

      const handleMotionChange = () => {
        if (motionQuery.matches) {
          revealTl.kill();
          gsap.set(allTargets, { clearProps: "transform,opacity,visibility" });
        }
      };
      motionQuery.addEventListener("change", handleMotionChange);

      // Evaluate after parent LandingPage useGSAP positions panels on initial mount
      initRafId = window.requestAnimationFrame(() => {
        evaluateSectionPresence();
      });

      return () => {
        if (initRafId !== null) {
          window.cancelAnimationFrame(initRafId);
        }
        observer.disconnect();
        window.removeEventListener("scroll", evaluateSectionPresence);
        window.removeEventListener("resize", evaluateSectionPresence);
        motionQuery.removeEventListener("change", handleMotionChange);
        revealTl.kill();
        gsap.set(allTargets, { clearProps: "transform,opacity,visibility" });
      };
    },
    { scope: sectionRef }
  );

  return (
    <section
      ref={sectionRef}
      id="about"
      data-panel="3"
      aria-label="Why CoursePilot Exists"
      className="landing-panel z-30 bg-blue-600 text-white"
    >
      <UnderwaterCausticsCanvas />
      <div className="about-atmosphere" aria-hidden="true" />
      <div className="about-light-rays" aria-hidden="true" />

      <div data-about-pan="" className="about-scroll-shell">
        <div className="about-content-frame">
          <header className="about-opening">
            <div className="min-w-0">
              <div data-about-reveal="eyebrow" className="about-eyebrow mb-3">
                <span className="about-eyebrow-line" aria-hidden="true" />
                <span>Why CoursePilot Exists</span>
              </div>

              <div data-about-reveal="headline">
                <h2 className="about-headline about-float-soft">
                  Choosing an elective shouldn&apos;t feel like a guessing game.
                </h2>
              </div>
            </div>

            <div className="about-opening-copy">
              {OPENING_PARAGRAPHS.map((paragraph, index) => (
                <p
                  key={paragraph}
                  data-about-reveal="para"
                  className={
                    index === OPENING_PARAGRAPHS.length - 1
                      ? "font-semibold text-white pt-0.5"
                      : undefined
                  }
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </header>

          <div className="about-slabs-grid">
            {CONTENT_SLABS.map((slab, index) => {
              const depthVariant = index + 1;
              return (
                <div
                  key={slab.number}
                  data-about-reveal="slab"
                  className={`about-slab-reveal about-slab-wrap--${depthVariant}`}
                >
                  <article
                    className={`about-slab about-slab--${depthVariant} about-float-${depthVariant}`}
                  >
                    <div className="about-slab-index">
                      <span className="about-slab-dot" aria-hidden="true" />
                      <span>{slab.number}</span>
                    </div>

                    <h3 className="about-slab-heading">{slab.heading}</h3>
                    <p className="about-slab-body">{slab.body}</p>
                  </article>
                </div>
              );
            })}
          </div>

          <footer data-about-reveal="closing" className="about-closing-wrap">
            <div className="about-closing about-float-soft">
              <p className="about-closing-statement">
                One campus. Different experiences. A better way to choose.
              </p>
              <p className="about-closing-label shrink-0">
                Made for the students of NIT Trichy
              </p>
            </div>
          </footer>
        </div>
      </div>

      {onNextSection && (
        <button
          type="button"
          onClick={onNextSection}
          aria-label="Scroll to next section: Get Started"
          className="absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-4 right-3 sm:right-auto sm:left-1/2 sm:-translate-x-1/2 z-30 inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-white/30 bg-black/35 text-white/90 hover:bg-black/60 hover:text-white backdrop-blur-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white cursor-pointer"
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

export default AboutSection;
