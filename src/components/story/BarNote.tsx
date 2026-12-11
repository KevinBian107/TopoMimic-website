interface Props {
  /** CSS position the note starts at. */
  at: string;
  text: string;
  className?: string;
}

/** A direct label for one bar that stays inside the chart at every width. */
export default function BarNote({
  at,
  text,
  className = "top-1/2 ml-1 -translate-y-1/2 text-zinc-600",
}: Props) {
  // One ch is at least as wide as an average letter, so reserving a ch per character keeps the note inside the track.
  const left = `max(0px, min(${at}, calc(100% - ${text.length + 3}ch)))`;
  return (
    <span
      className={`absolute bg-white px-1 py-0.5 text-[11px] leading-none whitespace-nowrap ${className}`}
      style={{ left }}
    >
      {text}
    </span>
  );
}
