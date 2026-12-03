type Tone = "amber" | "rose" | "indigo" | "emerald" | "sky";

const TONE_STYLES: Record<Tone, { bg: string; ring: string; text: string }> = {
  amber: {
    bg: "from-amber-200 via-orange-200 to-rose-200",
    ring: "ring-amber-300/50",
    text: "text-amber-900",
  },
  rose: {
    bg: "from-rose-200 via-pink-200 to-fuchsia-200",
    ring: "ring-rose-300/50",
    text: "text-rose-900",
  },
  indigo: {
    bg: "from-indigo-200 via-violet-200 to-sky-200",
    ring: "ring-indigo-300/50",
    text: "text-indigo-900",
  },
  emerald: {
    bg: "from-emerald-200 via-teal-200 to-cyan-200",
    ring: "ring-emerald-300/50",
    text: "text-emerald-900",
  },
  sky: {
    bg: "from-sky-200 via-blue-200 to-indigo-200",
    ring: "ring-sky-300/50",
    text: "text-sky-900",
  },
};

export function BookMockup({
  title,
  author = "By an indie author",
  tone = "amber",
  className = "",
  rotate = 0,
  decoration,
  imageSrc,
}: {
  title: string;
  author?: string;
  tone?: Tone;
  className?: string;
  rotate?: number;
  decoration?: React.ReactNode;
  imageSrc: string;
}) {
  const t = TONE_STYLES[tone];

  // Real cover image: render full-bleed, no synthetic frame
  if (imageSrc) {
    return (
      <div
        style={{ transform: `rotate(${rotate}deg)` }}
        className={`relative aspect-[2/3] w-[30vw] min-w-[92px] max-w-[170px] overflow-hidden rounded-md shadow-2xl ring-1 sm:w-[240px] sm:max-w-none ${t.ring} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageSrc}
          alt={`${title} cover`}
          className="absolute inset-0 h-full w-full object-cover"
        />
        {/* Spine highlight */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-white/40 via-white/0 to-white/30" />
      </div>
    );
  }

  // Fallback CSS mockup
  return (
    <div
      style={{ transform: `rotate(${rotate}deg)` }}
      className={`relative aspect-[2/3] w-full max-w-[220px] overflow-hidden rounded-md shadow-2xl ring-1 ${t.ring} ${className}`}
    >
      <div className={`absolute inset-0 bg-gradient-to-br ${t.bg}`} />
      <div className="absolute inset-0 [background:radial-gradient(circle_at_50%_120%,rgba(255,255,255,0.6),transparent_60%)]" />
      <div className="relative z-10 flex h-full flex-col p-4">
        <div className="flex-1">{decoration}</div>
        <div className="flex flex-col gap-1">
          <h3
            className={`font-display text-xl leading-tight font-semibold ${t.text}`}
          >
            {title}
          </h3>
          <p className={`text-[10px] uppercase tracking-widest ${t.text}/70`}>
            {author}
          </p>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-white/40 via-white/0 to-white/30" />
    </div>
  );
}
