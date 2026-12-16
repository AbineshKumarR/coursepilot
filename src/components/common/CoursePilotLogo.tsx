interface CoursePilotLogoProps {
  className?: string;
}

export default function CoursePilotLogo({
  className = "h-8 w-8 sm:h-9 sm:w-9",
}: CoursePilotLogoProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient
          id="cp-midnight-bg"
          x1="8"
          y1="56"
          x2="56"
          y2="8"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#070B14" />
          <stop offset="100%" stopColor="#131B2E" />
        </linearGradient>
      </defs>

      {/* Midnight rounded-square frame */}
      <rect width="64" height="64" rx="16" fill="url(#cp-midnight-bg)" />
      <rect
        x="1"
        y="1"
        width="62"
        height="62"
        rx="15"
        stroke="#94A3B8"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />

      {/* Ascending cool-grey course beam */}
      <path
        d="M16 42L31 27L37 33L22 48L16 42Z"
        fill="#94A3B8"
      />

      {/* Crisp silver north-east directional vector */}
      <path
        d="M20 16H48V44L40 36V24H28L20 16Z"
        fill="#F1F5F9"
      />
    </svg>
  );
}
