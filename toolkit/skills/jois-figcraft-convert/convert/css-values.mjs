// Reads the CSS values that design tokens are written in: colours, lengths and shadows. A value in another form gives null.

const byte = (value) => Math.round(Math.min(255, Math.max(0, value))).toString(16).padStart(2, '0');
const hexColor = (parts) => `#${parts.map(byte).join('')}`;
const numberOf = (part, whole) => (part.endsWith('%') ? (parseFloat(part) / 100) * whole : parseFloat(part));

function hslToRgb(h, s, l) {
  const f = (n) => {
    const k = (n + h / 30) % 12;
    return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return [f(0), f(8), f(4)];
}

// -> '#rrggbbaa' or null.
export function parseColor(value) {
  const text = String(value).trim().toLowerCase();
  if (text === 'transparent') return '#00000000';
  const named = { white: '#ffffffff', black: '#000000ff' }[text];
  if (named) return named;
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(text)?.[1];
  if (hex) {
    const long = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex;
    return `#${long.length === 6 ? `${long}ff` : long}`;
  }
  const call = /^(rgba?|hsla?)\(([^)]*)\)$/.exec(text);
  if (!call) return null;
  const parts = call[2].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3 || parts.some((part) => !/^-?[\d.]+(%|deg)?$/.test(part))) return null;
  const alpha = parts.length > 3 ? numberOf(parts[3], 1) * 255 : 255;
  if (call[1].startsWith('rgb')) return hexColor([...parts.slice(0, 3).map((part) => numberOf(part, 255)), alpha]);
  return hexColor([...hslToRgb(((parseFloat(parts[0]) % 360) + 360) % 360, parseFloat(parts[1]) / 100, parseFloat(parts[2]) / 100), alpha]);
}

// A number, or a length in px or rem. -> pixels, or null.
export function parseLength(value) {
  const found = /^(-?\d*\.?\d+)(px|rem)?$/.exec(String(value).trim());
  return found ? Number(found[1]) * (found[2] === 'rem' ? 16 : 1) : null;
}

const COLOR = /(?:rgba?|hsla?)\([^)]*\)|#[0-9a-f]{3,8}\b|\b(?:transparent|white|black)\b/i;

// -> the FigCraft effects of a box-shadow value, or null when a part is not a shadow.
export function parseShadows(value) {
  const parts = String(value).split(/,(?![^(]*\))/);
  const effects = parts.map((part) => {
    const color = parseColor(COLOR.exec(part)?.[0] ?? '');
    const rest = part.replace(COLOR, ' ').trim().split(/\s+/).filter(Boolean);
    const inset = rest.includes('inset');
    const lengths = rest.filter((word) => word !== 'inset').map(parseLength);
    if (!color || lengths.length < 2 || lengths.length > 4 || lengths.includes(null)) return null;
    const [x, y, radius = 0, spread = 0] = lengths;
    return { type: inset ? 'innerShadow' : 'dropShadow', offset: [x, y], radius, spread, color };
  });
  return effects.includes(null) ? null : effects;
}
