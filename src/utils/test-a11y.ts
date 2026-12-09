/**
 * Test helpers (not exported from the barrel) for accessibility checks that jsdom cannot run through axe: axe marks
 * `label-content-name-mismatch` and `color-contrast` as incomplete without a layout engine.
 */

/** Lower-case words of a label, without parentheticals and punctuation (as axe's `label-content-name-mismatch`). */
export function nameTokens(text: string): string[] {
  let s = text.normalize("NFKD");
  let previous: string;
  do {
    previous = s;
    s = s.replace(/\([^()]*\)/g, "");
  } while (s !== previous);
  return s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/**
 * WCAG 2.5.3 label in name: the words of the visible text appear, in order and contiguously, in the accessible name.
 * `visibleText` is the element's text content as rendered (aria-hidden badges included, as axe reads them).
 */
export function labelInName(accessibleName: string, visibleText: string): boolean {
  const label = nameTokens(visibleText);
  const name = nameTokens(accessibleName);
  if (label.length === 0) return true;
  for (let i = 0; i + label.length <= name.length; i += 1) {
    if (label.every((word, j) => word === name[i + j])) return true;
  }
  return false;
}
