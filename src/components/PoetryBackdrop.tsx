import type {Poem} from '../types.ts';

interface PoetryBackdropProps {
  poem: Poem;
  allPoems: Poem[];
}

export function PoetryBackdrop({poem, allPoems}: PoetryBackdropProps) {
  const secondaryPoem = allPoems.find((p) => p.id !== poem.id) ?? poem;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#FBF9F5] select-none"
    >
      {/* Subtle archival manuscript margin lines */}
      <div className="absolute inset-y-0 left-6 hidden w-px bg-[#E7E2D8]/80 xl:block" />
      <div className="absolute inset-y-0 right-6 hidden w-px bg-[#E7E2D8]/80 xl:block" />

      {/* Curated poetry stanzas arranged in calm typographic manuscript columns */}
      <div className="mx-auto grid h-full max-w-[1600px] grid-cols-1 gap-12 px-8 py-24 md:grid-cols-2 lg:grid-cols-3">
        {/* Column 1: Active poem verses */}
        <div className="flex flex-col justify-between py-4">
          <div className="space-y-2.5 font-serif text-lg italic leading-relaxed text-[#1C1917]/[0.18]">
            <p className="font-sans text-[11px] font-semibold not-italic tracking-widest text-[#1E3A5F]/[0.24]">
              {poem.poet} — {poem.title}
            </p>
            {poem.lines.map((line, idx) => (
              <p key={`col1-${idx}`}>{line}</p>
            ))}
          </div>

          <div className="hidden space-y-2 font-serif text-base italic leading-relaxed text-[#1C1917]/[0.14] lg:block">
            {secondaryPoem.lines.slice(0, 4).map((line, idx) => (
              <p key={`col1b-${idx}`}>{line}</p>
            ))}
            <p className="font-sans text-[11px] not-italic tracking-wider text-[#854D0E]/[0.24]">
              {secondaryPoem.poet}
            </p>
          </div>
        </div>

        {/* Column 2: Centered literary stanza cadence */}
        <div className="hidden flex-col justify-center space-y-3 py-12 font-serif text-lg italic leading-relaxed text-[#1C1917]/[0.12] md:flex">
          {poem.lines.map((line, idx) => (
            <p key={`col2-${idx}`}>{line}</p>
          ))}
        </div>

        {/* Column 3: Right margin verse block */}
        <div className="hidden flex-col justify-between py-6 text-right lg:flex">
          <div className="space-y-2.5 font-serif text-lg italic leading-relaxed text-[#1C1917]/[0.16]">
            {secondaryPoem.lines.map((line, idx) => (
              <p key={`col3-${idx}`}>{line}</p>
            ))}
            <p className="font-sans text-[11px] font-semibold not-italic tracking-widest text-[#1E3A5F]/[0.24]">
              {secondaryPoem.poet} — {secondaryPoem.title}
            </p>
          </div>

          <div className="space-y-2 font-serif text-lg italic leading-relaxed text-[#1C1917]/[0.18]">
            {poem.lines.slice(0, 4).map((line, idx) => (
              <p key={`col3b-${idx}`}>{line}</p>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
