import { useRef } from "react";
import { useNavigate } from "react-router";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

import ParticleWaveCanvas from "./ParticleWaveCanvas";
import "./HeroSection.css";

gsap.registerPlugin(useGSAP);

const TPF_LOGO_URL =
  "https://res.cloudinary.com/du1uwq1tu/image/upload/v1766136719/60b7927692b2ab6fabc77b6b_new_white_logo-p-500_molxiw.png";

interface HeroSectionProps {
  onLearnMore?: () => void;
}

function HeroSection({ onLearnMore }: HeroSectionProps) {
  const navigate = useNavigate();
  const heroRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const hero = heroRef.current;
      if (!hero) return;

      const eyebrow = hero.querySelector<HTMLElement>("[data-hero-eyebrow]");
      const line1 = hero.querySelector<HTMLElement>('[data-hero-line="1"]');
      const line2 = hero.querySelector<HTMLElement>('[data-hero-line="2"]');
      const lead = hero.querySelector<HTMLElement>("[data-hero-lead]");
      const ctas = gsap.utils.toArray<HTMLElement>("[data-hero-cta]", hero);
      const collab = hero.querySelector<HTMLElement>("[data-hero-collab]");

      const allTargets = [eyebrow, line1, line2, lead, ...ctas, collab].filter(
        (el): el is HTMLElement => Boolean(el)
      );

      const reduceMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;

      // Skip animation immediately for reduced motion or if page loaded already scrolled past Panel 1
      const alreadyPastHero =
        window.scrollY > (window.innerHeight || 720) * 0.45;

      if (reduceMotion || alreadyPastHero) {
        gsap.set(allTargets, { clearProps: "transform,opacity,visibility" });
        return;
      }

      const isMobile = window.innerWidth < 768;

      const tl = gsap.timeline({
        defaults: { overwrite: "auto" },
      });

      // Stage 1: Eyebrow fade-up
      if (eyebrow) {
        tl.fromTo(
          eyebrow,
          { autoAlpha: 0, y: 12 },
          {
            autoAlpha: 1,
            y: 0,
            duration: isMobile ? 0.36 : 0.42,
            ease: "power2.out",
            clearProps: "transform",
          },
          isMobile ? 0.04 : 0.06
        );
      }

      // Stage 2: Masked bottom-to-top heading lines
      if (line1) {
        tl.fromTo(
          line1,
          { yPercent: 112 },
          {
            yPercent: 0,
            duration: isMobile ? 0.58 : 0.7,
            ease: "power3.out",
            clearProps: "transform",
          },
          isMobile ? 0.14 : 0.2
        );
      }

      if (line2) {
        tl.fromTo(
          line2,
          { yPercent: 112 },
          {
            yPercent: 0,
            duration: isMobile ? 0.58 : 0.7,
            ease: "power3.out",
            clearProps: "transform",
          },
          isMobile ? 0.25 : 0.36
        );
      }

      // Stage 3: Supporting paragraph
      if (lead) {
        tl.fromTo(
          lead,
          { autoAlpha: 0, y: 14 },
          {
            autoAlpha: 1,
            y: 0,
            duration: isMobile ? 0.44 : 0.52,
            ease: "power2.out",
            clearProps: "transform",
          },
          isMobile ? 0.52 : 0.72
        );
      }

      // Stage 4: CTA buttons
      if (ctas.length > 0) {
        tl.fromTo(
          ctas,
          { autoAlpha: 0, y: 12 },
          {
            autoAlpha: 1,
            y: 0,
            duration: isMobile ? 0.38 : 0.44,
            stagger: isMobile ? 0.05 : 0.09,
            ease: "power2.out",
            clearProps: "transform",
          },
          isMobile ? 0.76 : 1.02
        );
      }

      // Stage 5: Collaboration attribution (pure opacity fade, no movement/scale)
      if (collab) {
        tl.fromTo(
          collab,
          { autoAlpha: 0 },
          {
            autoAlpha: 1,
            duration: isMobile ? 0.4 : 0.48,
            ease: "power1.out",
          },
          isMobile ? 1.0 : 1.32
        );
      }

      return () => {
        tl.kill();
        gsap.set(allTargets, { clearProps: "transform,opacity,visibility" });
      };
    },
    { scope: heroRef }
  );

  const handleLearnMore = () => {
    if (onLearnMore) {
      onLearnMore();
      return;
    }
    document.getElementById("features")?.scrollIntoView({
      behavior: "smooth",
    });
  };

  return (
    <section
      ref={heroRef}
      id="hero"
      data-panel="1"
      aria-label="CoursePilot Introduction"
      className="landing-panel z-10 bg-black text-white"
    >
      <ParticleWaveCanvas />

      <div className="landing-panel-inner relative z-10 text-center">
        <div className="max-w-4xl mx-auto">
          <span
            data-hero-eyebrow
            className="landing-short-hide inline-block px-3.5 py-1 mb-3 sm:mb-5 text-xs sm:text-sm font-bold tracking-widest text-white uppercase bg-white/10 rounded-full border border-white/20"
          >
            Your Ultimate Course Guide
          </span>

          <h1 className="landing-hero-title landing-short-compact font-black text-white mb-3 sm:mb-5">
            <span className="hero-line-mask">
              <span data-hero-line="1" className="hero-line-inner">
                Your Gateway to{" "}
              </span>
            </span>
            <span className="hero-line-mask">
              <span
                data-hero-line="2"
                className="hero-line-inner text-indigo-400"
              >
                Perfect Electives
              </span>
            </span>
          </h1>

          <p
            data-hero-lead
            className="landing-lead landing-short-compact text-white/85 mb-5 sm:mb-7 max-w-2xl mx-auto"
          >
            Discover, filter, and explore elective courses at NIT Trichy with
            detailed reviews, grading patterns, and professor insights all in
            one platform.
          </p>

          <div className="landing-short-compact flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-4 mb-5 sm:mb-8">
            <button
              type="button"
              data-hero-cta
              onClick={() => navigate("/explore")}
              className="w-full sm:w-auto px-6 sm:px-8 py-2.5 sm:py-3.5 bg-white text-black font-bold rounded-2xl hover:bg-white/90 transition-colors text-sm sm:text-base"
            >
              Explore Now
            </button>

            <button
              type="button"
              data-hero-cta
              onClick={handleLearnMore}
              className="w-full sm:w-auto px-6 sm:px-8 py-2.5 sm:py-3.5 bg-transparent text-white font-bold rounded-2xl border border-white/30 hover:bg-white/10 transition-colors text-sm sm:text-base"
            >
              Learn More
            </button>
          </div>

          <div
            data-hero-collab
            className="pt-3 sm:pt-5 border-t border-white/15 max-w-xs sm:max-w-sm mx-auto"
          >
            <p className="landing-short-hide text-[10px] font-bold text-white/60 uppercase tracking-[0.3em] mb-2">
              In Collaboration with
            </p>

            <div className="flex items-center justify-center">
              <img
                src={TPF_LOGO_URL}
                alt="The Product Folks"
                className="h-7 sm:h-10 w-auto object-contain opacity-90"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default HeroSection;
