/** Plain-English one-liners for recap and Stats ⓘ popovers. */
export const STAT_HELP = {
  putts: "Total putts on the greens. Fewer is usually better.",
  greens: "Holes where you reached the green with 2 strokes left for par.",
  fairways: "Tee shots on par 4s and 5s that ended in the fairway.",
  scramble: "Holes where you missed the green in regulation but still made par or better.",
  penalties: "Extra strokes from balls in the water, out of bounds, or lost.",
  net: "Your score minus your handicap strokes.",
  handicapScore: "Your score with very bad holes capped; this is what counts for your OG Index.",
  gross: "All strokes taken, including penalties.",
} as const;

export type StatHelpKey = keyof typeof STAT_HELP;
