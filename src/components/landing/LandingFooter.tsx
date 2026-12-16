import { useNavigate } from "react-router";
import gsap from "gsap";

import "./LandingFooter.css";

export const TPF_LOGO_URL =
  "https://res.cloudinary.com/du1uwq1tu/image/upload/v1766136719/60b7927692b2ab6fabc77b6b_new_white_logo-p-500_molxiw.png";

export type FooterTimelineMode = "desktop" | "mobile";

export function resetFooterTimelineState(panel: HTMLElement) {
  const animatedNodes = panel.querySelectorAll<HTMLElement | SVGElement>(
    "[data-botanical-shoot], [data-botanical-stem], [data-botanical-leaf], [data-botanical-mist], [data-footer-reveal]"
  );
  gsap.set(animatedNodes, {
    clearProps: "transform,opacity,visibility,strokeDashoffset",
  });
}

export function createFooterTimeline(
  panel: HTMLElement,
  mode: FooterTimelineMode = "desktop"
): gsap.core.Timeline {
  const tl = gsap.timeline({ defaults: { ease: "power2.out" } });

  const shoots = gsap.utils.toArray<SVGGElement>("[data-botanical-shoot]", panel);
  const stems = gsap.utils.toArray<SVGPathElement>("[data-botanical-stem]", panel);
  const leaves = gsap.utils.toArray<SVGGElement>("[data-botanical-leaf]", panel);
  const mists = gsap.utils.toArray<SVGGElement>("[data-botanical-mist]", panel);
  const reveals = gsap.utils.toArray<HTMLElement>("[data-footer-reveal]", panel);

  const visibleLeaves =
    mode === "mobile"
      ? leaves.filter((leaf) => !leaf.classList.contains("footer-botanical-desktop-only"))
      : leaves;
  const visibleStems =
    mode === "mobile"
      ? stems.filter((stem) => !stem.closest(".footer-botanical-desktop-only"))
      : stems;

  // 1. Small shoots emerge from the bottom edges as Panel 4 enters from the right
  shoots.forEach((shoot, index) => {
    const origin = shoot.dataset.origin ?? "50% 100%";
    tl.fromTo(
      shoot,
      { autoAlpha: 0, scaleY: 0.08, svgOrigin: origin },
      {
        autoAlpha: 1,
        scaleY: 1,
        svgOrigin: origin,
        duration: 0.24,
        ease: "power2.out",
      },
      0.1 + index * 0.06
    );
  });

  // 2. Stems extend progressively upward
  visibleStems.forEach((stem, index) => {
    tl.fromTo(
      stem,
      { strokeDashoffset: 1, autoAlpha: 0.4 },
      {
        strokeDashoffset: 0,
        autoAlpha: 1,
        duration: 0.42,
        ease: "power1.out",
      },
      0.14 + index * 0.07
    );
  });

  // 3. Leaves unfold along the extending stems
  visibleLeaves.forEach((leaf, index) => {
    const origin = leaf.dataset.origin ?? "50% 50%";
    const startAngle = Number(leaf.dataset.startRotate ?? -14);
    tl.fromTo(
      leaf,
      {
        autoAlpha: 0,
        scale: 0.14,
        rotation: startAngle,
        svgOrigin: origin,
      },
      {
        autoAlpha: 1,
        scale: 1,
        rotation: 0,
        svgOrigin: origin,
        duration: 0.34,
        ease: "power2.out",
      },
      0.26 + index * 0.045
    );
  });

  // 4. Foreground shadow leaves add subtle botanical depth
  mists.forEach((mist, index) => {
    const origin = mist.dataset.origin ?? "50% 100%";
    tl.fromTo(
      mist,
      { autoAlpha: 0, scale: 0.72, svgOrigin: origin },
      {
        autoAlpha: 1,
        scale: 1,
        svgOrigin: origin,
        duration: 0.36,
        ease: "power1.out",
      },
      0.34 + index * 0.08
    );
  });

  // 5. Main content settles cleanly as the plants finish unfolding
  if (reveals.length > 0) {
    tl.fromTo(
      reveals,
      { autoAlpha: 0, y: 16 },
      {
        autoAlpha: 1,
        y: 0,
        duration: 0.32,
        stagger: 0.045,
        ease: "power2.out",
      },
      0.24
    );
  }

  return tl;
}

function LandingFooter() {
  const navigate = useNavigate();

  return (
    <section
      id="community"
      data-panel="4"
      aria-label="CoursePilot Community"
      className="landing-panel z-40 bg-green-700 text-white"
    >
      <div className="footer-atmosphere" aria-hidden="true" />

      {/* Subtle asymmetric botanical framing synced with Panel 4's scroll entrance */}
      <div className="footer-botanical-stage" aria-hidden="true">
        {/* Bottom-left botanical cluster */}
        <svg
          className="footer-botanical-cluster footer-botanical-cluster--left"
          viewBox="0 0 240 340"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Foreground translucent depth leaves */}
          <g data-botanical-mist data-origin="54 340" opacity="0.28">
            <path
              d="M28 340 C18 296, 32 252, 66 226 C80 264, 74 306, 48 340 Z"
              fill="#052e16"
            />
            <path
              d="M84 340 C98 302, 134 276, 174 272 C156 306, 126 330, 96 340 Z"
              fill="#052e16"
            />
          </g>

          {/* Small emerging basal shoot */}
          <g data-botanical-shoot data-origin="48 340">
            <path
              d="M48 340 C42 308, 34 282, 24 260 C44 274, 56 302, 54 340 Z"
              fill="rgba(187, 247, 208, 0.3)"
            />
          </g>

          {/* Extending stems */}
          <path
            data-botanical-stem
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={0}
            d="M72 340 C70 266, 88 188, 134 92"
            stroke="rgba(187, 247, 208, 0.45)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            data-botanical-stem
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={0}
            d="M76 266 C52 226, 34 186, 22 136"
            stroke="rgba(187, 247, 208, 0.36)"
            strokeWidth="1.9"
            strokeLinecap="round"
          />

          {/* Unfolding leaves */}
          <g data-botanical-leaf data-origin="22 136" data-start-rotate="16">
            <g className="footer-leaf-sway--1">
              <path
                d="M22 136 C4 118, 2 84, 16 58 C38 80, 42 112, 22 136 Z"
                fill="rgba(134, 239, 172, 0.42)"
              />
            </g>
          </g>

          <g
            data-botanical-leaf
            data-origin="82 212"
            data-start-rotate="-18"
            className="footer-botanical-desktop-only"
          >
            <g className="footer-leaf-sway--2">
              <path
                d="M82 212 C110 198, 146 206, 168 232 C136 246, 102 238, 82 212 Z"
                fill="rgba(187, 247, 208, 0.36)"
              />
            </g>
          </g>

          <g data-botanical-leaf data-origin="112 138" data-start-rotate="-15">
            <g className="footer-leaf-sway--3">
              <path
                d="M112 138 C134 108, 168 96, 198 104 C180 134, 146 146, 112 138 Z"
                fill="rgba(134, 239, 172, 0.46)"
              />
            </g>
          </g>

          <g
            data-botanical-leaf
            data-origin="134 92"
            data-start-rotate="14"
            className="footer-botanical-desktop-only"
          >
            <g className="footer-leaf-sway--1">
              <path
                d="M134 92 C122 60, 134 26, 158 10 C170 40, 160 72, 134 92 Z"
                fill="rgba(220, 252, 231, 0.44)"
              />
            </g>
          </g>
        </svg>

        {/* Bottom-right botanical cluster (asymmetric taller cadence) */}
        <svg
          className="footer-botanical-cluster footer-botanical-cluster--right"
          viewBox="0 0 260 390"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Foreground translucent depth silhouettes */}
          <g data-botanical-mist data-origin="204 390" opacity="0.32">
            <path
              d="M226 390 C236 340, 222 292, 188 264 C172 306, 180 352, 208 390 Z"
              fill="#052e16"
            />
            <path
              d="M168 390 C152 350, 118 326, 78 322 C96 356, 128 380, 158 390 Z"
              fill="#052e16"
            />
          </g>

          {/* Small emerging basal shoot */}
          <g data-botanical-shoot data-origin="208 390">
            <path
              d="M208 390 C216 356, 226 326, 238 302 C216 318, 204 350, 202 390 Z"
              fill="rgba(187, 247, 208, 0.3)"
            />
          </g>

          {/* Tall slender stem */}
          <path
            data-botanical-stem
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={0}
            d="M184 390 C186 296, 164 198, 112 72"
            stroke="rgba(187, 247, 208, 0.46)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <path
            data-botanical-stem
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={0}
            d="M178 278 C204 236, 222 194, 236 146"
            stroke="rgba(187, 247, 208, 0.36)"
            strokeWidth="1.9"
            strokeLinecap="round"
          />

          {/* Unfolding leaves */}
          <g data-botanical-leaf data-origin="178 278" data-start-rotate="16">
            <g className="footer-leaf-sway--2">
              <path
                d="M178 278 C148 258, 114 260, 90 278 C118 298, 152 296, 178 278 Z"
                fill="rgba(134, 239, 172, 0.4)"
              />
            </g>
          </g>

          <g data-botanical-leaf data-origin="236 146" data-start-rotate="-16">
            <g className="footer-leaf-sway--1">
              <path
                d="M236 146 C252 120, 250 86, 232 62 C214 88, 214 122, 236 146 Z"
                fill="rgba(187, 247, 208, 0.44)"
              />
            </g>
          </g>

          <g
            data-botanical-leaf
            data-origin="152 184"
            data-start-rotate="15"
            className="footer-botanical-desktop-only"
          >
            <g className="footer-leaf-sway--3">
              <path
                d="M152 184 C126 154, 92 142, 62 152 C82 182, 118 194, 152 184 Z"
                fill="rgba(134, 239, 172, 0.44)"
              />
            </g>
          </g>

          <g
            data-botanical-leaf
            data-origin="112 72"
            data-start-rotate="-14"
            className="footer-botanical-desktop-only"
          >
            <g className="footer-leaf-sway--2">
              <path
                d="M112 72 C124 40, 114 10, 92 -2 C80 28, 88 56, 112 72 Z"
                fill="rgba(220, 252, 231, 0.46)"
              />
            </g>
          </g>
        </svg>

        {/* Desktop-only delicate outer-right upper edge sprig */}
        <svg
          className="footer-botanical-edge footer-botanical-desktop-only"
          viewBox="0 0 130 180"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            data-botanical-stem
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={0}
            d="M130 148 C98 134, 70 104, 48 54"
            stroke="rgba(187, 247, 208, 0.34)"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <g data-botanical-leaf data-origin="84 114" data-start-rotate="14">
            <g className="footer-leaf-sway--1">
              <path
                d="M84 114 C64 102, 42 104, 24 118 C46 130, 68 128, 84 114 Z"
                fill="rgba(134, 239, 172, 0.34)"
              />
            </g>
          </g>
          <g data-botanical-leaf data-origin="48 54" data-start-rotate="-14">
            <g className="footer-leaf-sway--3">
              <path
                d="M48 54 C48 32, 34 14, 16 4 C18 28, 30 46, 48 54 Z"
                fill="rgba(187, 247, 208, 0.38)"
              />
            </g>
          </g>
        </svg>
      </div>

      {/* Primary centered content + separated bottom attribution */}
      <div className="landing-panel-inner footer-inner">
        <div className="footer-main-center">
          <div data-footer-reveal className="footer-brand-row">
            <span className="footer-brand-badge" aria-hidden="true">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            </span>
            <span className="footer-brand-name">CoursePilot</span>
          </div>

          <p data-footer-reveal className="footer-eyebrow">
            Your Academic Journey Starts Here
          </p>

          <h2 data-footer-reveal className="footer-headline">
            Every choice is a chance to grow.
          </h2>

          <p data-footer-reveal className="footer-supporting">
            Explore courses, learn from the experiences of fellow students, and
            find the electives that fit your interests.
          </p>

          <div data-footer-reveal>
            <button
              type="button"
              onClick={() => navigate("/explore")}
              className="nav-water-btn footer-cta-btn"
            >
              <span>Explore Courses</span>
              <span className="footer-cta-arrow" aria-hidden="true">
                →
              </span>
            </button>
          </div>

          <div data-footer-reveal className="footer-connect">
            <p className="footer-connect-heading">Connect with us</p>
            <a
              href="mailto:tpf.nitt@gmail.com"
              className="footer-connect-link"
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
                <rect x="2" y="4" width="20" height="16" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
              <span>tpf.nitt@gmail.com</span>
            </a>
          </div>
        </div>

        <footer data-footer-reveal className="footer-attribution-bar">
          <div className="footer-supported-group">
            <span className="footer-supported-label">Supported by</span>
            <img
              src={TPF_LOGO_URL}
              alt="The Product Folks"
              className="footer-tpf-logo"
            />
          </div>

          <p className="footer-copyright">© 2026 CoursePilot</p>
        </footer>
      </div>
    </section>
  );
}

export default LandingFooter;
