/**
 * Check that a quote from Gemini really appears in the label text we fetched.
 * Whitespace, letter case, curly quotes, dashes and bullet characters are
 * ignored, but every word must match in order.
 */
export function normalizeForQuote(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/[•·▪●]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Strip trailing punctuation and wrapping quote marks that the model may add. */
function trimQuote(q: string): string {
  return q
    .replace(/^["'\s.…]+/, "")
    .replace(/["'\s.…]+$/, "")
    .trim();
}

export const MIN_QUOTE_CHARS = 12;

export function quoteAppearsIn(quote: string, sources: string[]): boolean {
  const q = trimQuote(normalizeForQuote(quote));
  if (q.length < MIN_QUOTE_CHARS) return false;
  // An ellipsis means the model joined pieces; every piece must appear.
  const pieces = q.split(/\s*(?:\.\.\.|…)\s*/).map(trimQuote).filter(Boolean);
  if (pieces.some((p) => p.length < MIN_QUOTE_CHARS && pieces.length > 1)) return false;
  return sources.some((src) => {
    const s = normalizeForQuote(src);
    let from = 0;
    for (const piece of pieces) {
      const idx = s.indexOf(piece, from);
      if (idx === -1) return false;
      from = idx + piece.length;
    }
    return true;
  });
}
