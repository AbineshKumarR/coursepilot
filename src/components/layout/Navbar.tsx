import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import ReviewButton from "../common/ReviewButton";
import CoursePilotLogo from "../common/CoursePilotLogo";
import "./Navbar.css";

gsap.registerPlugin(useGSAP);

const FORM_URL = "https://forms.gle/zd6nTbFLMtp8dofd7";
const TOP_VISIBLE_OFFSET = 12;
const DIRECTION_THRESHOLD = 10;

export default function Navbar() {
  const headerRef = useRef<HTMLElement>(null);
  const isHiddenRef = useRef(false);
  const anchorYRef = useRef(0);
  const ignoreScrollUntilRef = useRef(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const isLandingRoute = pathname === "/";

  const { contextSafe } = useGSAP({ scope: headerRef });

  const animateVisibility = useCallback(
    contextSafe((shouldHide: boolean) => {
      const header = headerRef.current;
      if (!header || isHiddenRef.current === shouldHide) return;

      isHiddenRef.current = shouldHide;
      if (shouldHide) {
        setMobileMenuOpen(false);
      }

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      header.style.pointerEvents = shouldHide ? "none" : "auto";

      gsap.to(header, {
        yPercent: shouldHide && !reduceMotion ? -100 : 0,
        opacity: shouldHide ? 0 : 1,
        duration: reduceMotion ? 0.15 : 0.28,
        ease: shouldHide ? "power2.out" : "power3.out",
        overwrite: true,
      });
    }),
    [contextSafe]
  );

  // Reset visibility and close mobile menu on route changes
  useEffect(() => {
    setMobileMenuOpen(false);
    ignoreScrollUntilRef.current = performance.now() + 150;
    anchorYRef.current = Math.max(0, window.scrollY);
    animateVisibility(false);
  }, [pathname, animateVisibility]);

  useEffect(() => {
    let rafId: number | null = null;
    anchorYRef.current = Math.max(0, window.scrollY);

    const updateFromScroll = () => {
      rafId = null;
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const currentY = Math.max(0, Math.min(window.scrollY, maxScroll));

      // Ignore synthetic scroll clamping during route DOM transitions
      if (performance.now() < ignoreScrollUntilRef.current) {
        anchorYRef.current = currentY;
        return;
      }

      // Always keep navbar visible at the very top of the page
      if (currentY <= TOP_VISIBLE_OFFSET) {
        anchorYRef.current = currentY;
        animateVisibility(false);
        return;
      }

      const delta = currentY - anchorYRef.current;

      if (delta > DIRECTION_THRESHOLD) {
        animateVisibility(true);
        anchorYRef.current = currentY;
      } else if (delta < -DIRECTION_THRESHOLD) {
        animateVisibility(false);
        anchorYRef.current = currentY;
      } else if (isHiddenRef.current && currentY > anchorYRef.current) {
        // Track deepest downward position while hidden so upward reversals feel immediate
        anchorYRef.current = currentY;
      } else if (!isHiddenRef.current && currentY < anchorYRef.current) {
        // Track highest upward position while visible so downward reversals feel immediate
        anchorYRef.current = currentY;
      }
    };

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(updateFromScroll);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });

    return () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener("scroll", handleScroll);
    };
  }, [animateVisibility]);

  const handleMobilePostReview = () => {
    setMobileMenuOpen(false);
    window.open(FORM_URL, "_blank", "noopener,noreferrer");
  };

  return (
    <header
      ref={headerRef}
      onFocusCapture={() => animateVisibility(false)}
      className={`${
        isLandingRoute ? "fixed inset-x-0" : "sticky"
      } top-0 z-50 w-full border-b border-white/15 bg-neutral-950/70 backdrop-blur-md shadow-[0_4px_20px_rgba(0,0,0,0.28)] will-change-transform`}
    >
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-3.5 py-3 sm:px-6 sm:py-4">
        {/* Brand */}
        <Link
          to="/"
          onClick={() => setMobileMenuOpen(false)}
          className="group inline-flex items-center gap-2.5 rounded-xl transition-transform duration-200 ease-out hover:scale-[1.02] focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-200 focus-visible:outline-offset-2"
        >
          <CoursePilotLogo className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 rounded-xl shadow-sm shadow-black/50 transition-transform duration-200 group-hover:brightness-110" />

          <span
            style={{ fontFamily: "'Manrope', 'Inter', sans-serif" }}
            className="text-[1.125rem] sm:text-[1.4rem] font-extrabold tracking-[-0.025em] text-slate-50 leading-none select-none"
          >
            Course<span className="text-slate-400">Pilot</span>
          </span>
        </Link>

        {/* Desktop & Mobile Navigation Actions */}
        <div className="flex items-center gap-3 sm:gap-4">
          <Link
            to="/explore"
            className="nav-water-btn hidden sm:inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-sm font-bold"
          >
            <span>Explore Courses</span>
          </Link>

          <div className="nav-water-review-wrap">
            <ReviewButton variant="navbar" />
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="sm:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/10 hover:text-white transition-colors"
          >
            <i className={`fa-solid ${mobileMenuOpen ? "fa-xmark" : "fa-bars"} text-base leading-none`} />
          </button>
        </div>
      </nav>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="sm:hidden border-t border-white/15 bg-neutral-950/85 backdrop-blur-md px-3.5 py-2.5 space-y-2">
          <Link
            to="/explore"
            onClick={() => setMobileMenuOpen(false)}
            className="nav-water-btn flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-sm font-bold"
          >
            <span>Explore Courses</span>
          </Link>
          <button
            type="button"
            onClick={handleMobilePostReview}
            className="nav-water-btn flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-sm font-bold"
          >
            <span>Post Review</span>
          </button>
        </div>
      )}
    </header>
  );
}
