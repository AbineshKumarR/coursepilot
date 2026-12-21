import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

import HeroSection from "../components/landing/HeroSection";
import FeaturesSection, {
  createFeaturesTimeline,
  resetFeaturesTimelineState,
} from "../components/landing/FeaturesSection";
import AboutSection, {
  createAboutScrollTimeline,
  resetAboutScrollState,
} from "../components/landing/AboutSection";
import LandingFooter, {
  createFooterTimeline,
  resetFooterTimelineState,
} from "../components/landing/LandingFooter";
import SectionNavIndicator, {
  type LandingSectionMeta,
} from "../components/landing/SectionNavIndicator";
import "./LandingPage.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);
ScrollTrigger.config({ ignoreMobileResize: true });

const LANDING_SECTIONS: readonly LandingSectionMeta[] = [
  { id: "hero", label: "Overview" },
  { id: "features", label: "Journey" },
  { id: "about", label: "NIT Trichy" },
  { id: "community", label: "Get Started" },
];

function computeActivePanelIndex(
  progress: number,
  totalUnits: number,
  aboutDuration: number
): number {
  const panel3Mid = totalUnits - 1.5 - aboutDuration;
  const panel4Mid = totalUnits - 0.5;
  if (progress < 0.5 / totalUnits) return 0;
  if (progress < panel3Mid / totalUnits) return 1;
  if (progress < panel4Mid / totalUnits) return 2;
  return 3;
}

function LandingPage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [activeSectionIndex, setActiveSectionIndex] = useState(0);

  useGSAP(
    () => {
      const stage = stageRef.current;
      if (!stage) return;

      const panels = gsap.utils.toArray<HTMLElement>("[data-panel]", stage);
      const [panel1, panel2, panel3, panel4] = panels;
      if (!panel1 || !panel2 || !panel3 || !panel4) return;

      // Start at top of the stage when navigating back to the landing page
      window.scrollTo(0, 0);

      // Defensively remove any stale ScrollTriggers targeting this stage
      ScrollTrigger.getAll().forEach((trigger) => {
        if (trigger.trigger === stage) {
          trigger.kill(true);
        }
      });

      // Clear any leftover inline transform properties before initializing
      gsap.set(panels, { clearProps: "transform" });
      resetFeaturesTimelineState(panel2);
      resetAboutScrollState(panel3);
      resetFooterTimelineState(panel4);

      const timelineUnitsRef = { total: 5.4, panel2Start: 1, aboutDuration: 0 };

      const setPanelInertStates = (progress: number, isReducedMotion: boolean) => {
        if (isReducedMotion) {
          panels.forEach((panel) => {
            if (panel.inert) panel.inert = false;
          });
          return;
        }

        // Only allow keyboard focus inside whichever panel covers >50% of the viewport
        const activeIndex = computeActivePanelIndex(
          progress,
          timelineUnitsRef.total,
          timelineUnitsRef.aboutDuration
        );
        setActiveSectionIndex((prev) => (prev === activeIndex ? prev : activeIndex));
        panels.forEach((panel, index) => {
          const shouldBeInert = index !== activeIndex;
          if (panel.inert !== shouldBeInert) {
            panel.inert = shouldBeInert;
          }
        });
      };

      const mm = gsap.matchMedia();

      mm.add(
        {
          isDesktop: "(min-width: 768px)",
          isMobile: "(max-width: 767px)",
          reduceMotion: "(prefers-reduced-motion: reduce)",
        },
        (context) => {
          const reduceMotion = Boolean(context.conditions?.reduceMotion);
          const mode = context.conditions?.isMobile ? "mobile" : "desktop";

          resetFeaturesTimelineState(panel2);
          resetAboutScrollState(panel3);
          resetFooterTimelineState(panel4);

          if (reduceMotion) {
            gsap.set(panels, { clearProps: "transform" });
            setPanelInertStates(0, true);

            // Track visible section cleanly in stacked reduced-motion layout
            let reducedObserver: IntersectionObserver | null = null;
            if (typeof IntersectionObserver !== "undefined") {
              reducedObserver = new IntersectionObserver(
                (entries) => {
                  let bestIndex = -1;
                  let bestRatio = 0;
                  entries.forEach((entry) => {
                    if (entry.isIntersecting && entry.intersectionRatio > bestRatio) {
                      const idx = panels.indexOf(entry.target as HTMLElement);
                      if (idx !== -1) {
                        bestIndex = idx;
                        bestRatio = entry.intersectionRatio;
                      }
                    }
                  });
                  if (bestIndex !== -1) {
                    setActiveSectionIndex((prev) =>
                      prev === bestIndex ? prev : bestIndex
                    );
                  }
                },
                { threshold: [0.35, 0.55, 0.75] }
              );
              panels.forEach((panel) => reducedObserver?.observe(panel));
            }

            return () => {
              reducedObserver?.disconnect();
              resetFeaturesTimelineState(panel2);
              resetAboutScrollState(panel3);
              resetFooterTimelineState(panel4);
            };
          }

          gsap.set(panel1, { x: 0, y: 0, xPercent: 0, yPercent: 0 });
          const panel2Story = createFeaturesTimeline(panel2, mode);
          const panel3Scroll = createAboutScrollTimeline(panel3);
          timelineUnitsRef.aboutDuration = panel3Scroll.duration();
          timelineUnitsRef.total =
            3 + panel2Story.duration() + timelineUnitsRef.aboutDuration;
          setPanelInertStates(0, false);

          const tl = gsap.timeline({
            defaults: {
              ease: "none",
              duration: 1,
            },
            scrollTrigger: {
              trigger: stage,
              start: "top top",
              end: () => `+=${stage.offsetHeight * timelineUnitsRef.total}`,
              pin: true,
              pinSpacing: true,
              scrub: 0.35,
              anticipatePin: 1,
              invalidateOnRefresh: true,
              onUpdate: (self) => {
                setPanelInertStates(self.progress, false);
              },
            },
          });

          // Panel 2 (Red): slides in from LEFT over Panel 1 (Black)
          tl.fromTo(
            panel2,
            { x: 0, y: 0, xPercent: -100, yPercent: 0 },
            { x: 0, y: 0, xPercent: 0, yPercent: 0, immediateRender: true }
          )
            .addLabel("panel2Ready")
            // Panel 2 internal story progression (EXPLORE -> FILTER -> EVALUATE)
            .add(panel2Story)
            .addLabel("panel2Stage1", 1.38)
            // Panel 3 (Blue): slides in from TOP over Panel 2 (Red)
            .fromTo(
              panel3,
              { x: 0, y: 0, xPercent: 0, yPercent: -100 },
              { x: 0, y: 0, xPercent: 0, yPercent: 0, immediateRender: true }
            )
            .addLabel("panel3Ready")
            // Pan through tall mobile Section 3 content via document scroll
            .add(panel3Scroll)
            // Panel 4 (Green): slides in from RIGHT over Panel 3 (Blue) with synchronized botanical growth
            .addLabel("panel4Start")
            .fromTo(
              panel4,
              { x: 0, y: 0, xPercent: 100, yPercent: 0 },
              { x: 0, y: 0, xPercent: 0, yPercent: 0, immediateRender: true }
            )
            .add(createFooterTimeline(panel4, mode), "panel4Start")
            .addLabel("panel4Ready");

          return () => {
            resetFeaturesTimelineState(panel2);
            resetAboutScrollState(panel3);
            resetFooterTimelineState(panel4);
          };
        }
      );

      ScrollTrigger.refresh();

      return () => {
        mm.revert();
        ScrollTrigger.getAll().forEach((trigger) => {
          if (trigger.trigger === stage) {
            trigger.kill(true);
          }
        });
        gsap.set(panels, { clearProps: "transform" });
        resetFeaturesTimelineState(panel2);
        resetAboutScrollState(panel3);
        resetFooterTimelineState(panel4);
        panels.forEach((panel) => {
          panel.inert = false;
        });
      };
    },
    { scope: stageRef }
  );

  // Recalculate ScrollTrigger cleanly after orientation changes settle
  useEffect(() => {
    let timerId: number | undefined;

    const handleOrientationChange = () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }

      timerId = window.setTimeout(() => {
        ScrollTrigger.refresh();
      }, 150);
    };

    const refreshIfStartShifted = () => {
      const stage = stageRef.current;
      if (!stage) return;
      const st = ScrollTrigger.getAll().find((trigger) => trigger.trigger === stage);
      if (st && st.start > 2 && Math.abs(stage.getBoundingClientRect().top) <= 2) {
        ScrollTrigger.refresh();
      }
    };

    refreshIfStartShifted();
    const rafId = window.requestAnimationFrame(refreshIfStartShifted);

    const headObserver = new MutationObserver(() => {
      refreshIfStartShifted();
    });
    headObserver.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    const handleWindowLoad = () => {
      ScrollTrigger.refresh();
    };

    window.addEventListener("orientationchange", handleOrientationChange);
    window.addEventListener("load", handleWindowLoad);

    return () => {
      if (timerId !== undefined) {
        window.clearTimeout(timerId);
      }
      window.cancelAnimationFrame(rafId);
      headObserver.disconnect();
      window.removeEventListener("orientationchange", handleOrientationChange);
      window.removeEventListener("load", handleWindowLoad);
    };
  }, []);

  const scrollToSection = useCallback((index: number) => {
    const stage = stageRef.current;
    const sectionMeta = LANDING_SECTIONS[index];
    if (!stage || !sectionMeta) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document
        .getElementById(sectionMeta.id)
        ?.scrollIntoView({ behavior: "auto" });
      return;
    }

    const st = ScrollTrigger.getAll().find((trigger) => trigger.trigger === stage);
    if (!st) return;

    let targetScroll = 0;
    if (index === 0) {
      targetScroll = 0;
    } else if (index === 1) {
      targetScroll =
        st.labelToScroll("panel2Stage1") ?? st.labelToScroll("panel2Ready");
    } else if (index === 2) {
      targetScroll = st.labelToScroll("panel3Ready");
    } else {
      targetScroll = st.end;
    }

    window.scrollTo({ top: targetScroll, behavior: "smooth" });
  }, []);

  const handleLearnMore = useCallback(() => {
    scrollToSection(1);
  }, [scrollToSection]);

  const handleGoToAbout = useCallback(() => {
    scrollToSection(2);
  }, [scrollToSection]);

  const handleGoToCommunity = useCallback(() => {
    scrollToSection(3);
  }, [scrollToSection]);

  return (
    <>
      <div ref={stageRef} className="landing-stage">
        <HeroSection onLearnMore={handleLearnMore} />
        <FeaturesSection onNextSection={handleGoToAbout} />
        <AboutSection onNextSection={handleGoToCommunity} />
        <LandingFooter />
      </div>

      <SectionNavIndicator
        sections={LANDING_SECTIONS}
        activeIndex={activeSectionIndex}
        onSelect={scrollToSection}
      />
    </>
  );
}

export default LandingPage;
