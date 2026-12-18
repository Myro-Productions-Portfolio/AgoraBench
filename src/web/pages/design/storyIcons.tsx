/* DESIGN.md story glyphs: lead, breaking, developing, analysis. Plain characters so they take the header's ink. */
const glyph = (char: string) =>
  function Glyph() {
    return (
      <span aria-hidden className="w-4 text-center leading-none">
        {char}
      </span>
    );
  };

export const DiamondIcon = glyph('◆');
export const CircleDotIcon = glyph('●');
export const HalfIcon = glyph('◐');
export const BookOpenIcon = glyph('▤');
