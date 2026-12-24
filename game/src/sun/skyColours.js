// The colour of the world at every hour: a handful of painted moments, blended between.
const MOMENTS = [
  // hour, sky top, sky low, light, strength, ambient, deep sea, shallow sea, shadow road, stars
  [0, '#0d1440', '#2f4a92', '#9db8ff', 1.35, '#4a5ca8', '#10245c', '#2b6b9a', '#0a0b2c', 1],
  [4.6, '#1b1f5c', '#6a62ae', '#a9b4ff', 1.3, '#6562b0', '#1a2f6e', '#3f7fa8', '#110f3a', 0.8],
  [5.6, '#4a57ab', '#ffb3a0', '#ffc7a0', 2.1, '#a596d2', '#2f62a0', '#7cc3c8', '#33206a', 0.15],
  [6.8, '#4f8fd0', '#ffd0a6', '#ffd09a', 2.5, '#a8a8dc', '#2377a6', '#66cfc6', '#3a2470', 0],
  [10, '#3f9be0', '#c8ecf0', '#fff0cc', 2.7, '#a9c4e8', '#1583b4', '#58d6cc', '#33267c', 0],
  [14, '#3b97de', '#d9f0e4', '#fff0c4', 2.7, '#a9c4e4', '#1482b2', '#5ad8c8', '#33267c', 0],
  [16.4, '#4a8fcf', '#ffe0a4', '#ffd68c', 2.7, '#a8a6d6', '#1c7aa4', '#6ed2bd', '#3a2474', 0],
  [17.9, '#5a66bc', '#ffa66e', '#ffb468', 2.4, '#a58fd0', '#3767a6', '#f0a58c', '#35195e', 0.1],
  [18.9, '#33307c', '#e8729a', '#e69ac0', 1.6, '#7a68b8', '#2a3c80', '#8a7ab8', '#1d1248', 0.6],
  [20.5, '#131a50', '#4556a4', '#a4bcff', 1.4, '#5263b0', '#142a66', '#3174a2', '#0c0c32', 1],
];

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const PARSED = MOMENTS.map(([hour, ...rest]) => [hour, ...rest.map((v) => (typeof v === 'string' ? channels(v) : v))]);
const NAMES = ['top', 'low', 'light', 'strength', 'ambient', 'deep', 'shallow', 'road', 'stars'];

/** Every colour (as display red, green, blue from 0 to 1) and strength at `hour`. */
export function skyAt(hour) {
  let after = PARSED.findIndex(([h]) => h > hour);
  if (after < 0) after = 0;
  const a = PARSED[(after + PARSED.length - 1) % PARSED.length];
  const b = PARSED[after];
  const span = (b[0] - a[0] + 24) % 24;
  const t = ((hour - a[0] + 24) % 24) / span;
  const out = {};
  NAMES.forEach((name, i) => {
    const from = a[i + 1];
    const to = b[i + 1];
    out[name] = Array.isArray(from) ? from.map((v, k) => v + (to[k] - v) * t) : from + (to - from) * t;
  });
  return out;
}
