/** Deliberately bounded classroom examples. No real key or arbitrary curve inputs. */
export const RSA_MODULI = [15, 21, 33, 35, 55, 77, 143, 221] as const;

export function gcd(a: number, b: number): number {
  while (b) [a, b] = [b, a % b];
  return Math.abs(a);
}

export type RsaResult = ReturnType<typeof runToyRSA>;
export function runToyRSA(n: number, a: number) {
  if (!(RSA_MODULI as readonly number[]).includes(n))
    throw new Error('Choose a built-in toy modulus (15–221).');
  if (!Number.isInteger(a) || a < 2 || a >= n)
    throw new Error('Base must be an integer from 2 to N − 1.');
  const common = gcd(a, n);
  if (common > 1)
    return {
      n,
      a,
      period: null,
      residues: [1],
      factors: [common, n / common],
      halfPower: null,
      status: 'shared-factor' as const,
    };
  const residues = [1];
  let residue = 1;
  let period = 0;
  for (let r = 1; r <= n; r++) {
    residue = (residue * a) % n;
    residues.push(residue);
    if (residue === 1) {
      period = r;
      break;
    }
  }
  if (!period) throw new Error('Toy period not found.');
  if (period % 2)
    return {
      n,
      a,
      period,
      residues,
      factors: null,
      halfPower: null,
      status: 'odd-period' as const,
    };
  const halfPower = residues[period / 2];
  const p = gcd(halfPower - 1, n);
  const q = gcd(halfPower + 1, n);
  const factors = p > 1 && p < n && q > 1 && q < n ? [p, q] : null;
  return {
    n,
    a,
    period,
    residues,
    halfPower,
    factors,
    status: factors ? ('factored' as const) : ('trivial-factors' as const),
  };
}

export type Point = { x: number; y: number } | null;
export const CURVE = { p: 17, a: 2, b: 2, generator: { x: 5, y: 1 }, order: 19 } as const;
const mod = (n: number) => ((n % CURVE.p) + CURVE.p) % CURVE.p;
function inverse(n: number) {
  for (let x = 1; x < CURVE.p; x++) if (mod(n * x) === 1) return x;
  throw new Error('No modular inverse.');
}
export function addPoints(p: Point, q: Point): Point {
  if (!p) return q;
  if (!q) return p;
  if (p.x === q.x && mod(p.y + q.y) === 0) return null;
  const slope =
    p.x === q.x && p.y === q.y
      ? mod((3 * p.x * p.x + CURVE.a) * inverse(2 * p.y))
      : mod((q.y - p.y) * inverse(q.x - p.x));
  const x = mod(slope * slope - p.x - q.x);
  return { x, y: mod(slope * (p.x - x) - p.y) };
}
export const formatPoint = (point: Point) => (point ? `(${point.x}, ${point.y})` : '∞');
export function curvePoints() {
  const points: NonNullable<Point>[] = [];
  for (let x = 0; x < CURVE.p; x++)
    for (let y = 0; y < CURVE.p; y++) {
      if (mod(y * y) === mod(x ** 3 + CURVE.a * x + CURVE.b)) points.push({ x, y });
    }
  return points;
}
export function runToyECC(scalar: number) {
  if (!Number.isInteger(scalar) || scalar < 1 || scalar >= CURVE.order)
    throw new Error('Toy scalar must be 1–18.');
  let point: Point = null;
  const walk: Point[] = [null];
  for (let i = 1; i < CURVE.order; i++) {
    point = addPoints(point, CURVE.generator);
    walk.push(point);
  }
  const publicPoint = walk[scalar];
  // Exhaustive enumeration is the classical teaching substitute, not a quantum circuit.
  const recovered = walk.findIndex((p) => p?.x === publicPoint?.x && p?.y === publicPoint?.y);
  return {
    scalar,
    publicPoint,
    recovered,
    walk: walk.slice(0, recovered + 1),
    additions: recovered,
  };
}
