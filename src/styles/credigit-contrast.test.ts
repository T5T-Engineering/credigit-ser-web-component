import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/*
 * Text contrast of the design tokens in credigit.css (CONVENTIONS §2: text ≥ 4.5:1 on default themes).
 * jsdom has no CSS engine, so this test reads the stylesheet and evaluates the custom properties itself:
 * hex colours, white / black / transparent, var() and color-mix(in oklab, …) as CSS Color 5 defines it
 * (premultiplied alpha, missing percentage = the rest of 100 %). Tailwind's `bg-fg/5` style overlays are
 * composited in sRGB. Results are clipped to the sRGB gamut, as browsers do for these colours.
 */

type Rgba = [number, number, number, number];
type Lab = [number, number, number];

const css = readFileSync(join(process.cwd(), "src/styles/credigit.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Custom properties declared in the first rule whose selector list contains `selector`. */
function block(selector: string): Record<string, string> {
  const rule = new RegExp(`(^|[},])\\s*${selector.replace(/[[\]"=]/g, "\\$&")}\\s*(?:,[^{]*)?\\{([^}]*)\\}`, "m").exec(css);
  if (!rule) throw new Error(`No rule for ${selector}`);
  const vars: Record<string, string> = {};
  for (const [, name = "", value = ""] of (rule[2] ?? "").matchAll(/(--cg-[\w-]+)\s*:\s*([^;]+);/g)) vars[name] = value.trim();
  return vars;
}

const base = block(":root");
const themes = {
  xlight: block('[data-cg-theme="xlight"]'),
  light: block('[data-cg-theme="light"]'),
  dark: block('[data-cg-theme="dark"]'),
  xdark: block('[data-cg-theme="xdark"]'),
};
type Theme = keyof typeof themes;

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLinear = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp = (c: number) => Math.min(1, Math.max(0, c));

function toOklab([r, g, b]: Rgba): Lab {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function fromOklab([L, a, b]: Lab, alpha: number): Rgba {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const srgb = (c: number) => clamp(fromLinear(clamp(c)));
  return [
    srgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    srgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    srgb(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s),
    alpha,
  ];
}

function hex(value: string): Rgba {
  const h = value.replace("#", "");
  const channel = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255;
  return [channel(0), channel(2), channel(4), 1];
}

/** Splits a function's arguments on top-level commas. */
function args(inner: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < inner.length; i += 1) {
    if (inner[i] === "(") depth += 1;
    else if (inner[i] === ")") depth -= 1;
    else if (inner[i] === "," && depth === 0) {
      out.push(inner.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(inner.slice(start).trim());
  return out;
}

/** CSS Color 5 color-mix in oklab with premultiplied alpha. */
function mixOklab(a: Rgba, pa: number, b: Rgba, pb: number): Rgba {
  const alpha = a[3] * pa + b[3] * pb;
  if (alpha === 0) return [0, 0, 0, 0];
  const la = toOklab(a);
  const lb = toOklab(b);
  const wa = (a[3] * pa) / alpha;
  const wb = (b[3] * pb) / alpha;
  return fromOklab([la[0] * wa + lb[0] * wb, la[1] * wa + lb[1] * wb, la[2] * wa + lb[2] * wb], alpha);
}

/** Evaluates a token expression with the given custom properties in scope. */
function evaluate(expr: string, scope: Record<string, string>): Rgba {
  const e = expr.trim();
  if (e.startsWith("#")) return hex(e);
  if (e === "white") return [1, 1, 1, 1];
  if (e === "black") return [0, 0, 0, 1];
  if (e === "transparent") return [0, 0, 0, 0];
  const name = /^var\((--[\w-]+)\)$/.exec(e)?.[1];
  if (name) {
    const value = scope[name];
    if (value === undefined) throw new Error(`Undefined ${name}`);
    return evaluate(value, scope);
  }
  const mix = /^color-mix\((.*)\)$/.exec(e)?.[1];
  if (mix) {
    const [space, first, second] = args(mix);
    if (space !== "in oklab" || first === undefined || second === undefined) throw new Error(`Unsupported color-mix: ${e}`);
    const part = (s: string) => {
      const m = /^(.*?)\s+([\d.]+)%$/.exec(s);
      return m ? { color: m[1] ?? "", pct: Number(m[2]) / 100 } : { color: s, pct: undefined };
    };
    const a = part(first);
    const b = part(second);
    const pa = a.pct ?? (b.pct !== undefined ? 1 - b.pct : 0.5);
    const pb = b.pct ?? 1 - pa;
    return mixOklab(evaluate(a.color, scope), pa / (pa + pb), evaluate(b.color, scope), pb / (pa + pb));
  }
  throw new Error(`Unsupported colour expression: ${e}`);
}

/** Source-over compositing in sRGB (how a translucent fill is painted on its backdrop). */
function over(top: Rgba, backdrop: Rgba): Rgba {
  const a = top[3] + backdrop[3] * (1 - top[3]);
  const channel = (t: number, b: number) => (t * top[3] + b * backdrop[3] * (1 - top[3])) / a;
  return [channel(top[0], backdrop[0]), channel(top[1], backdrop[1]), channel(top[2], backdrop[2]), a];
}

const luminance = ([r, g, b]: Rgba) => 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
function contrast(a: Rgba, b: Rgba): number {
  const [la, lb] = [luminance(a), luminance(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

type Brand = { primary: string; accent: string; neutral: string };

/** Resolved token values of a theme, with brand inputs as BrandProvider would set them. */
function tokens(theme: Theme, brand?: Brand) {
  const scope = { ...base, ...themes[theme] };
  if (brand) Object.assign(scope, { "--cg-brand-primary": brand.primary, "--cg-brand-accent": brand.accent, "--cg-brand-neutral": brand.neutral });
  return (name: string) => evaluate(`var(--cg-${name})`, scope);
}

/** Backgrounds text sits on in a theme: the theme surfaces, the accent tint and the soft `bg-fg/5` fill (boxes, inputs). */
function backgrounds(t: (name: string) => Rgba) {
  const surface = t("surface");
  const fg = t("fg");
  return {
    bg: t("bg"),
    surface,
    "surface-sunken": t("surface-sunken"),
    "accent-tint": t("accent-tint"),
    "bg-fg/5 on surface": over([fg[0], fg[1], fg[2], 0.05], surface),
  };
}

const AA = 4.5;
const textTokens = ["fg", "fg-muted", "fg-subtle", "accent-text"];

describe("design token text contrast (default Credigit brand)", () => {
  for (const theme of Object.keys(themes) as Theme[]) {
    it(`${theme}: fg, fg-muted, fg-subtle and accent-text reach ${AA}:1 on every theme background`, () => {
      const t = tokens(theme);
      const failures: string[] = [];
      for (const [bgName, bg] of Object.entries(backgrounds(t))) {
        for (const token of textTokens) {
          if (token === "accent-text" && bgName === "accent-tint") continue; // accent text is not set on the accent tint
          const ratio = contrast(t(token), bg);
          if (ratio < AA) failures.push(`${token} on ${bgName}: ${ratio.toFixed(2)}:1`);
        }
      }
      expect(failures).toEqual([]);
    });
  }

  it("keeps the subtle → muted → fg hierarchy on the default surface", () => {
    for (const theme of Object.keys(themes) as Theme[]) {
      const t = tokens(theme);
      const surface = t("surface");
      expect(contrast(t("fg-subtle"), surface)).toBeLessThanOrEqual(contrast(t("fg-muted"), surface));
      expect(contrast(t("fg-muted"), surface)).toBeLessThan(contrast(t("fg"), surface));
    }
  });

  it("fg-subtle was below AA before this release and is AA now (regression guard for the light theme)", () => {
    const t = tokens("xlight");
    const formerSubtle = t("neutral-400");
    expect(contrast(formerSubtle, t("surface"))).toBeLessThan(AA);
    expect(contrast(t("fg-subtle"), t("surface"))).toBeGreaterThanOrEqual(AA);
  });
});

/*
 * Dark themes (the SideNav uses xdark) derive secondary text from white and the theme's own surface, so contrast
 * follows the tenant's primary colour instead of a fixed neutral tint. Sample tenant brands whose primary is dark
 * enough for white text (≥ 7:1) and whose neutral is AA on white.
 */
const sampleBrands: Record<string, Brand> = {
  "mid-dark green": { primary: "#1A5C30", accent: "#15803D", neutral: "#4B5563" },
  "deep green, gold accent": { primary: "#123F22", accent: "#B7791F", neutral: "#475569" },
  "corporate blue": { primary: "#0F2A4A", accent: "#0B6BCB", neutral: "#4B5563" },
  burgundy: { primary: "#5A1A2B", accent: "#C2410C", neutral: "#57534E" },
};

describe("dark side-navigation surface (xdark) with tenant brands", () => {
  for (const [name, brand] of Object.entries(sampleBrands)) {
    it(`${name}: fg-muted, fg-subtle and accent-text reach ${AA}:1 on the surface and its bg-fg/5 boxes`, () => {
      const t = tokens("xdark", brand);
      const fg = t("fg");
      const b = { ...backgrounds(t), "bg-fg/10 on surface": over([fg[0], fg[1], fg[2], 0.1], t("surface")) };
      expect(contrast(t("fg"), b.surface)).toBeGreaterThanOrEqual(7);
      const failures: string[] = [];
      const checks: [string, keyof typeof b][] = [
        ["fg-muted", "surface"],
        ["fg-muted", "bg-fg/5 on surface"],
        ["fg-muted", "bg-fg/10 on surface"], // SideNav item badges
        ["fg-subtle", "surface"], // SideNav group labels
        ["fg-subtle", "bg-fg/5 on surface"], // SideNav environment label
        ["accent-text", "surface"], // collapsed SideNav environment
        ["accent-text", "bg-fg/5 on surface"], // SideNav environment name
      ];
      for (const [token, bgName] of checks) {
        const ratio = contrast(t(token), b[bgName]);
        if (ratio < AA) failures.push(`${token} on ${bgName}: ${ratio.toFixed(2)}:1`);
      }
      expect(failures).toEqual([]);
    });
  }

  it("light-theme fg-subtle stays AA for tenant neutrals that are AA on white with margin (≥ 5.7:1)", () => {
    for (const brand of Object.values(sampleBrands)) {
      const t = tokens("xlight", { ...brand });
      expect(contrast(t("fg-muted"), t("surface"))).toBeGreaterThanOrEqual(5.7);
      expect(contrast(t("fg-subtle"), t("surface"))).toBeGreaterThanOrEqual(AA);
      expect(contrast(t("fg-subtle"), t("surface-sunken"))).toBeGreaterThanOrEqual(AA);
    }
  });
});
