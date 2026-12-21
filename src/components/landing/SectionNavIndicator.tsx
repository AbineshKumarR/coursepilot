export interface LandingSectionMeta {
  id: string;
  label: string;
}

interface SectionNavIndicatorProps {
  sections: readonly LandingSectionMeta[];
  activeIndex: number;
  onSelect: (index: number) => void;
}

export default function SectionNavIndicator({
  sections,
  activeIndex,
  onSelect,
}: SectionNavIndicatorProps) {
  const isRedActive = activeIndex === 1;

  return (
    <nav
      aria-label="Landing page sections"
      className="hidden md:flex fixed right-4 lg:right-6 top-1/2 -translate-y-1/2 z-40 flex-col items-end gap-1"
    >
      {sections.map((section, index) => {
        const isActive = index === activeIndex;
        return (
          <button
            key={section.id}
            type="button"
            onClick={() => onSelect(index)}
            aria-label={`Scroll to ${section.label}`}
            aria-current={isActive ? "location" : undefined}
            className="group relative flex h-8 w-8 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:ring-offset-2 focus-visible:ring-offset-black/40 cursor-pointer"
          >
            {/* Hover / Focus label */}
            <span
              className={`pointer-events-none absolute right-full mr-2.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide transition-all duration-200 motion-reduce:transition-none opacity-0 translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0 ${
                isRedActive
                  ? "border-white/25 bg-black/85 text-white"
                  : "border-white/20 bg-black/75 text-white/95 backdrop-blur-md"
              }`}
            >
              {section.label}
            </span>

            {/* Dot / active pill marker */}
            <span
              aria-hidden="true"
              className={`block rounded-full transition-all duration-300 motion-reduce:transition-none ${
                isActive
                  ? "h-5 w-1.5 bg-white shadow-[0_0_8px_rgba(255,255,255,0.45)]"
                  : isRedActive
                    ? "h-2 w-2 bg-black/45 ring-1 ring-white/55 group-hover:bg-white group-hover:scale-110"
                    : "h-2 w-2 bg-white/40 group-hover:bg-white/90 group-hover:scale-110"
              }`}
            />
          </button>
        );
      })}
    </nav>
  );
}
