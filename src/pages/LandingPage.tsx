import { useCallback, useEffect, useRef } from "react";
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
import "./LandingPage.css";

gsap.registerPlugin(ScrollTrigger, useGSAP);

function LandingPage() {
  const stageRef = useRef<HTMLDivElement>(null);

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
        const totalUnits = timelineUnitsRef.total;
        const panel3Mid = totalUnits - 1.5 - timelineUnitsRef.aboutDuration;
        const panel4Mid = totalUnits - 0.5;
        const activeIndex =
          progress < 0.5 / totalUnits
            ? 0
            : progress < panel3Mid / totalUnits
              ? 1
              : progress < panel4Mid / totalUnits
                ? 2
                : 3;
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
            return () => {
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
            // Pan through tall mobile Section 3 content via document scroll
            .add(panel3Scroll)
            // Panel 4 (Green): slides in from RIGHT over Panel 3 (Blue) with synchronized botanical growth
            .addLabel("panel4Start")
            .fromTo(
              panel4,
              { x: 0, y: 0, xPercent: 100, yPercent: 0 },
              { x: 0, y: 0, xPercent: 0, yPercent: 0, immediateRender: true }
            )
            .add(createFooterTimeline(panel4, mode), "panel4Start");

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

  const handleLearnMore = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      document.getElementById("features")?.scrollIntoView({ behavior: "auto" });
      return;
    }

    const st = ScrollTrigger.getAll().find((trigger) => trigger.trigger === stage);
    if (st) {
      const targetScroll = st.labelToScroll("panel2Stage1") ?? st.labelToScroll("panel2Ready");
      window.scrollTo({ top: targetScroll, behavior: "smooth" });
    }
  }, []);

  return (
    <div ref={stageRef} className="landing-stage">
      <HeroSection onLearnMore={handleLearnMore} />
      <FeaturesSection />
      <AboutSection />
      <LandingFooter />
    </div>
  );
}

export default LandingPage;
