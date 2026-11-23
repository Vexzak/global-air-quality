/**
 * Chart palette. Hues come from a validated categorical order (the same eight
 * hues, stepped separately for the dark surface), a one-hue sequential ramp for
 * magnitude, and blue<->red diverging with a neutral gray midpoint.
 */
export const SERIES = {
  light: ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'],
  dark: ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#0ca30c', '#9085e9', '#e66767'],
};

export const CHROME = {
  light: { surface: '#fcfcfb', page: '#f9f9f7', grid: '#e1e0d9', axis: '#c3c2b7', text: '#0b0b0b', text2: '#52514e', muted: '#898781' },
  dark: { surface: '#1a1a19', page: '#0d0d0d', grid: '#2c2c2a', axis: '#383835', text: '#f0efec', text2: '#c3c2b7', muted: '#898781' },
};

const SEQUENTIAL = {
  light: ['#cde2fb', '#9ec5f4', '#6da7ec', '#3987e5', '#256abf', '#184f95', '#0d366b'],
  dark: ['#104281', '#1c5cab', '#2a78d6', '#3987e5', '#5598e7', '#86b6ef', '#b7d3f6'],
};
const DIVERGING = {
  light: { neg: '#2a78d6', mid: '#f0efec', pos: '#e34948' },
  dark: { neg: '#3987e5', mid: '#383835', pos: '#e66767' },
};

const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const rgbToHex = (rgb) => `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => {
  const x = hexToRgb(a);
  const y = hexToRgb(b);
  return rgbToHex(x.map((v, i) => v + (y[i] - v) * t));
};

/** t in [0, 1] -> one-hue magnitude colour. */
export function sequential(t, theme = 'light') {
  const steps = SEQUENTIAL[theme] || SEQUENTIAL.light;
  const clamped = Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));
  const pos = clamped * (steps.length - 1);
  const i = Math.min(steps.length - 2, Math.floor(pos));
  return mix(steps[i], steps[i + 1], pos - i);
}

/** v in [-1, 1] -> blue (negative) / gray (zero) / red (positive). */
export function diverging(v, theme = 'light') {
  const d = DIVERGING[theme] || DIVERGING.light;
  const clamped = Math.min(1, Math.max(-1, Number.isFinite(v) ? v : 0));
  return clamped < 0 ? mix(d.mid, d.neg, -clamped) : mix(d.mid, d.pos, clamped);
}

function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** White or near-black text, whichever has the higher WCAG contrast on this fill. */
export function inkOn(hex) {
  const l = luminance(hex);
  const white = 1.05 / (l + 0.05);
  const dark = (l + 0.05) / (luminance('#0b0b0b') + 0.05);
  return dark > white ? '#0b0b0b' : '#ffffff';
}
