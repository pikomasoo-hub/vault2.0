import { z } from "zod";

// Safe, predefined fonts only (loaded by next/font later). No free-form CSS ever reaches the page.
export const FONTS = {
  inter: 'ui-sans-serif, system-ui, "Inter", sans-serif',
  system: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  serif: 'ui-serif, Georgia, "Times New Roman", serif',
  mono: 'ui-monospace, "SF Mono", Menlo, monospace',
} as const;

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const palette = z.object({ bg: hex, surface: hex, text: hex, muted: hex, border: hex, primary: hex, accent: hex });
export const themeSchema = z.object({
  radius: z.number().int().min(0).max(28),
  font: z.enum(Object.keys(FONTS) as [keyof typeof FONTS, ...(keyof typeof FONTS)[]]),
  light: palette,
  dark: palette,
});
export type ThemeConfig = z.infer<typeof themeSchema>;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)).join(" ");
const vars = (p: z.infer<typeof palette>) =>
  `--c-bg:${rgb(p.bg)};--c-surface:${rgb(p.surface)};--c-text:${rgb(p.text)};--c-muted:${rgb(p.muted)};` +
  `--c-border:${rgb(p.border)};--c-primary:${rgb(p.primary)};--c-accent:${rgb(p.accent)};`;

/** Builds CSS from a validated config. Only whitelisted values are interpolated. */
export function themeToCss(raw: unknown): string {
  const t = themeSchema.parse(raw);
  return `:root{--radius:${t.radius}px;--font-body:${FONTS[t.font]};${vars(t.light)}}` +
    `@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${vars(t.dark)}}}` +
    `:root[data-theme="dark"]{${vars(t.dark)}}`;
}
