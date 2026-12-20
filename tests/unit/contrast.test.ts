import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('../../src/app/globals.css', import.meta.url), 'utf8');

function tokens(block: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of block.matchAll(/--([a-z-]+):\s*(#[0-9a-fA-F]{6})\b/g)) out[m[1]!] = m[2]!.toLowerCase();
  return out;
}
const lightBlock = /:root\s*{([^}]*)}/.exec(css)![1]!;
const darkBlock = /\.dark\s*{([^}]*)}/.exec(css)![1]!;
const light = tokens(lightBlock);
const dark = tokens(darkBlock);

function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}
const ratio = (a: string, b: string) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

// [foreground token, background token, minimum ratio]. 4.5 = WCAG AA for normal text, 3 = large text / UI components.
const TEXT_PAIRS: [string, string, number][] = [
  ['foreground', 'background', 4.5],
  ['foreground', 'card', 4.5],
  ['foreground', 'surface', 4.5],
  ['muted-foreground', 'background', 4.5],
  ['muted-foreground', 'card', 4.5],
  ['muted-foreground', 'surface', 4.5],
  ['primary-foreground', 'primary', 4.5],
  ['accent-foreground', 'accent', 4.5],
  ['income', 'card', 4.5],
  ['income', 'income-soft', 4.5],
  ['expense', 'card', 4.5],
  ['expense', 'expense-soft', 4.5],
  ['pending', 'card', 4.5],
  ['pending', 'pending-soft', 4.5],
  ['danger', 'card', 4.5],
  ['danger', 'danger-soft', 4.5],
  ['danger-foreground', 'danger', 4.5],
  ['hero-foreground', 'hero-from', 4.5],
  ['hero-foreground', 'hero-to', 4.5],
];

describe.each([
  ['light', light],
  ['dark', dark],
])('WCAG contrast — %s theme', (_name, t) => {
  it.each(TEXT_PAIRS)('%s on %s ≥ %s:1', (fg, bg, min) => {
    expect(t[fg], `missing token --${fg}`).toBeDefined();
    expect(t[bg], `missing token --${bg}`).toBeDefined();
    expect(ratio(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(min);
  });

  it('focus ring is visible against the page (≥ 3:1)', () => {
    expect(ratio(t.ring!, t.background!)).toBeGreaterThanOrEqual(3);
  });

  it('chart series are distinguishable from the card surface (≥ 3:1)', () => {
    expect(ratio(t['chart-income']!, t.card!)).toBeGreaterThanOrEqual(3);
    expect(ratio(t['chart-expense']!, t.card!)).toBeGreaterThanOrEqual(3);
  });
});

describe('palette follows the spec', () => {
  it('dark surfaces', () => {
    expect([dark.background, dark.card, dark.surface]).toEqual(['#081c16', '#102d23', '#17392c']);
    expect(dark.primary).toBe('#21a66b');
    expect(dark.accent).toBe('#b8df69');
  });
  it('light surfaces', () => {
    expect([light.background, light.card, light.surface]).toEqual(['#f4f6ef', '#ffffff', '#eaf0e8']);
    expect(light.primary).toBe('#174b37');
    expect(light.accent).toBe('#21865d');
  });
});
