/**
 * @file Design-token system (spec 6.2) + resolution engine (spec 6.3). Tokens
 * are a structured palette/type/spacing scale; styles reference them with a
 * `$path` syntax (e.g. `$colors.primary`). The resolver can expand refs either
 * to literal values (static export) or to CSS custom properties (live theming).
 */

/** The full design-token shape (spec 6.2). */
export interface DesignTokens {
  colors: {
    primary: string;
    secondary: string;
    background: string;
    surface: string;
    text: string;
    textMuted: string;
    border: string;
    success: string;
    warning: string;
    error: string;
    info: string;
  };
  typography: {
    fontFamily: { heading: string; body: string; mono: string };
    fontSize: Record<string, string>;
    fontWeight: Record<string, number>;
    lineHeight: Record<string, number>;
    letterSpacing: Record<string, string>;
  };
  spacing: Record<string, string>;
  borderRadius: Record<string, string>;
  shadows: Record<string, string>;
  transitions: Record<string, string>;
}

/** Shared typography/spacing scale reused across presets. */
const baseScale = {
  typography: {
    fontFamily: { heading: 'system-ui, sans-serif', body: 'system-ui, sans-serif', mono: 'ui-monospace, monospace' },
    fontSize: { xs: '12px', sm: '14px', md: '16px', lg: '20px', xl: '28px', '2xl': '36px', '3xl': '48px' },
    fontWeight: { normal: 400, medium: 500, semibold: 600, bold: 700 },
    lineHeight: { tight: 1.2, normal: 1.5, relaxed: 1.75 },
    letterSpacing: { tight: '-0.02em', normal: '0', wide: '0.05em' },
  },
  spacing: { xs: '4px', sm: '8px', md: '16px', lg: '24px', xl: '40px', '2xl': '64px' },
  borderRadius: { none: '0', sm: '4px', md: '8px', lg: '16px', full: '9999px' },
  shadows: {
    none: 'none',
    sm: '0 1px 2px rgba(0,0,0,0.06)',
    md: '0 4px 12px rgba(0,0,0,0.1)',
    lg: '0 12px 32px rgba(0,0,0,0.16)',
  },
  transitions: { fast: '120ms ease', base: '200ms ease', slow: '320ms ease' },
} satisfies Omit<DesignTokens, 'colors'>;

/** Default light-mode tokens. */
export const LIGHT_TOKENS: DesignTokens = {
  colors: {
    primary: '#2563eb',
    secondary: '#7c3aed',
    background: '#ffffff',
    surface: '#f8fafc',
    text: '#0f172a',
    textMuted: '#64748b',
    border: '#e2e8f0',
    success: '#16a34a',
    warning: '#d97706',
    error: '#dc2626',
    info: '#0ea5e9',
  },
  ...baseScale,
};

/** Default dark-mode tokens. */
export const DARK_TOKENS: DesignTokens = {
  colors: {
    primary: '#60a5fa',
    secondary: '#a78bfa',
    background: '#0f172a',
    surface: '#1e293b',
    text: '#f1f5f9',
    textMuted: '#94a3b8',
    border: '#334155',
    success: '#4ade80',
    warning: '#fbbf24',
    error: '#f87171',
    info: '#38bdf8',
  },
  ...baseScale,
};

/** A named theme with light + dark token variants (spec 6.3 presets). */
export interface ThemePreset {
  name: string;
  light: DesignTokens;
  dark: DesignTokens;
}

/** Light/dark colour mode. */
export type ThemeMode = 'light' | 'dark';

/** Deep-merge a partial patch of colours onto a token set. */
function withColors(tokens: DesignTokens, colors: Partial<DesignTokens['colors']>): DesignTokens {
  return { ...tokens, colors: { ...tokens.colors, ...colors } };
}

/** Override typography font families. */
function withFonts(tokens: DesignTokens, heading: string, body: string): DesignTokens {
  return {
    ...tokens,
    typography: {
      ...tokens.typography,
      fontFamily: { ...tokens.typography.fontFamily, heading, body },
    },
  };
}

/** The four built-in theme presets (spec 6.3). */
export const THEME_PRESETS: Record<string, ThemePreset> = {
  Modern: { name: 'Modern', light: LIGHT_TOKENS, dark: DARK_TOKENS },
  Minimal: {
    name: 'Minimal',
    light: withColors(LIGHT_TOKENS, { primary: '#111827', secondary: '#6b7280', surface: '#ffffff', border: '#e5e7eb' }),
    dark: withColors(DARK_TOKENS, { primary: '#e5e7eb', secondary: '#9ca3af' }),
  },
  Bold: {
    name: 'Bold',
    light: withFonts(withColors(LIGHT_TOKENS, { primary: '#e11d48', secondary: '#f59e0b' }), 'Georgia, serif', 'system-ui, sans-serif'),
    dark: withFonts(withColors(DARK_TOKENS, { primary: '#fb7185', secondary: '#fbbf24' }), 'Georgia, serif', 'system-ui, sans-serif'),
  },
  Elegant: {
    name: 'Elegant',
    light: withFonts(withColors(LIGHT_TOKENS, { primary: '#0f766e', secondary: '#a16207', background: '#fdfcfb' }), '"Playfair Display", serif', 'Georgia, serif'),
    dark: withFonts(withColors(DARK_TOKENS, { primary: '#2dd4bf', secondary: '#eab308' }), '"Playfair Display", serif', 'Georgia, serif'),
  },
};

/** Resolve a preset + mode to a concrete token set. */
export function resolveTheme(presetName: string, mode: ThemeMode): DesignTokens {
  const preset = THEME_PRESETS[presetName] ?? THEME_PRESETS.Modern;
  if (!preset) return mode === 'dark' ? DARK_TOKENS : LIGHT_TOKENS;
  return mode === 'dark' ? preset.dark : preset.light;
}

/** Flatten nested tokens into `path -> value` pairs (e.g. `colors.primary`). */
export function flattenTokens(tokens: DesignTokens): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (obj: Record<string, unknown>, prefix: string) => {
    for (const [key, value] of Object.entries(obj)) {
      const path = prefix ? `${prefix}.${key}` : key;
      if (value !== null && typeof value === 'object') {
        walk(value as Record<string, unknown>, path);
      } else {
        out[path] = String(value);
      }
    }
  };
  walk(tokens as unknown as Record<string, unknown>, '');
  return out;
}

/** CSS custom-property name for a token path (`colors.primary` → `--colors-primary`). */
export function tokenVarName(path: string): string {
  return `--${path.replace(/\./g, '-')}`;
}

/** Generate a `:root { … }` block of CSS variables for a token set. */
export function tokensToCssVars(tokens: DesignTokens, selector = ':root'): string {
  const decls = Object.entries(flattenTokens(tokens))
    .map(([path, value]) => `  ${tokenVarName(path)}: ${value};`)
    .join('\n');
  return `${selector} {\n${decls}\n}`;
}

/** Matches a `$path.to.token` reference. */
const TOKEN_REF = /\$([a-zA-Z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9]+)+)/g;

/**
 * Replace `$token.refs` in a value with CSS `var(--…)` references, preserving
 * the token path so a theme change (which rewrites the `:root` vars) updates
 * the value live.
 */
export function resolveRefsToVars(value: string): string {
  return value.replace(TOKEN_REF, (_m, path: string) => `var(${tokenVarName(path)})`);
}

/**
 * Replace `$token.refs` in a value with literal token values (for static export
 * or previews without a `:root` var block). Unknown refs are left intact.
 */
export function resolveRefsToValues(value: string, tokens: DesignTokens): string {
  const flat = flattenTokens(tokens);
  return value.replace(TOKEN_REF, (m, path: string) => flat[path] ?? m);
}

/** Apply a resolver to every value in a style map. */
export function resolveStyleTokens(
  styles: Record<string, string | number>,
  resolve: (value: string) => string,
): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [prop, value] of Object.entries(styles)) {
    out[prop] = typeof value === 'string' ? resolve(value) : value;
  }
  return out;
}
