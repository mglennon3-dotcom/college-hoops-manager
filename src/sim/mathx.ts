/**
 * Exponential and logarithm built only from IEEE-754 basic arithmetic.
 *
 * Math.exp, Math.log and friends may differ in the last bit between browsers,
 * which would let one shared link play out differently on two machines. Basic
 * arithmetic and Math.sqrt are exactly specified, so these do not.
 */
const LN2 = 0.6931471805599453;

export function exp(x: number): number {
  if (x > 700) return Infinity;
  if (x < -700) return 0;
  const k = Math.round(x / LN2);
  const r = x - k * LN2;
  let term = 1;
  let sum = 1;
  for (let i = 1; i <= 13; i++) {
    term *= r / i;
    sum += term;
  }
  let scale = 1;
  const step = k < 0 ? 0.5 : 2;
  for (let i = k < 0 ? -k : k; i > 0; i--) scale *= step;
  return sum * scale;
}

export function ln(x: number): number {
  if (!(x > 0)) return -Infinity;
  let k = 0;
  while (x > 1.5) { x /= 2; k++; }
  while (x < 0.75) { x *= 2; k--; }
  const s = (x - 1) / (x + 1);
  const s2 = s * s;
  let term = s;
  let sum = 0;
  for (let i = 1; i < 30; i += 2) {
    sum += term / i;
    term *= s2;
  }
  return 2 * sum + k * LN2;
}

export const logistic = (x: number): number => 1 / (1 + exp(-x));
export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
