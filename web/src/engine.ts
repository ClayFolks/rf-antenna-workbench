// Made by Farbod Yekta.
// RF Spectrum & Antenna Propagation Workbench - RF engineering engine.

export const C0 = 299792458;

export interface Complex { re: number; im: number; }
export const cx = (re: number, im = 0): Complex => ({ re, im });
export const cadd = (a: Complex, b: Complex): Complex => ({ re: a.re + b.re, im: a.im + b.im });
export const csub = (a: Complex, b: Complex): Complex => ({ re: a.re - b.re, im: a.im - b.im });
export const cmul = (a: Complex, b: Complex): Complex => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
export const cdiv = (a: Complex, b: Complex): Complex => { const d = b.re * b.re + b.im * b.im; return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d }; };
export const cabs = (a: Complex) => Math.hypot(a.re, a.im);
export const carg = (a: Complex) => Math.atan2(a.im, a.re);

/** Reflection coefficient of impedance Z relative to Z0. */
export function reflection(Z: Complex, Z0: number): Complex {
  return cdiv(csub(Z, cx(Z0)), cadd(Z, cx(Z0)));
}
export function impedanceFromGamma(g: Complex, Z0: number): Complex {
  return cmul(cx(Z0), cdiv(cadd(cx(1), g), csub(cx(1), g)));
}
export const vswr = (g: Complex) => { const m = Math.min(cabs(g), 0.999999); return (1 + m) / (1 - m); };
export const returnLossDb = (g: Complex) => -20 * Math.log10(Math.max(cabs(g), 1e-12));
export const mismatchLossDb = (g: Complex) => -10 * Math.log10(Math.max(1 - cabs(g) ** 2, 1e-12));

export type Element = { kind: 'seriesL' | 'seriesC' | 'shuntL' | 'shuntC'; value: number };

/** Apply a matching element to impedance Z at frequency f (Hz). L in H, C in F. */
export function applyElement(Z: Complex, el: Element, f: number): Complex {
  const w = 2 * Math.PI * f;
  if (el.kind === 'seriesL') return cadd(Z, cx(0, w * el.value));
  if (el.kind === 'seriesC') return cadd(Z, cx(0, -1 / (w * el.value)));
  const Y = cdiv(cx(1), Z);
  const B = el.kind === 'shuntL' ? -1 / (w * el.value) : w * el.value;
  return cdiv(cx(1), cadd(Y, cx(0, B)));
}

export interface MatchSolution { name: string; elements: Element[]; trace: Complex[]; }

/** Two-element L-network solutions matching load ZL to Z0. Returns up to 4 candidate networks. */
export function lMatch(ZL: Complex, Z0: number, f: number): MatchSolution[] {
  const out: MatchSolution[] = [];
  const RL = ZL.re, XL = ZL.im;
  const w = 2 * Math.PI * f;
  const candidates: Element[][] = [];
  // Topology A: series element next to load? Use analytic solutions.
  // Case RL > Z0: shunt across load, series toward source.
  if (RL > 0) {
    const B = [];
    const disc = RL * ((RL - Z0) ** 2 + XL * XL) / Z0 - XL * XL; // not used directly
    void disc;
    // Shunt susceptance at load: B = (XL ± sqrt(RL/Z0) sqrt(RL^2 + XL^2 - Z0 RL)) / (RL^2 + XL^2)
    const inside = RL * RL + XL * XL - Z0 * RL;
    if (inside >= 0 && RL < Z0 === false) {
      for (const s of [1, -1]) {
        const b = (XL + s * Math.sqrt(RL / Z0) * Math.sqrt(inside)) / (RL * RL + XL * XL);
        // series reactance to cancel
        const denom = RL * RL + (XL + b * (RL * RL + XL * XL)) ** 2;
        void denom;
        B.push(b);
      }
    }
    for (const b of B) {
      // impedance after shunt
      const Y = cadd(cdiv(cx(1), ZL), cx(0, b));
      const Z1 = cdiv(cx(1), Y);
      const xs = -Z1.im;
      const shunt: Element = b >= 0 ? { kind: 'shuntC', value: b / w } : { kind: 'shuntL', value: -1 / (b * w) };
      const series: Element = xs >= 0 ? { kind: 'seriesL', value: xs / w } : { kind: 'seriesC', value: -1 / (xs * w) };
      candidates.push([shunt, series]);
    }
    // Case RL < Z0: series element at load, shunt toward source.
    if (RL < Z0) {
      for (const s of [1, -1]) {
        const xs = -XL + s * Math.sqrt(RL * (Z0 - RL));
        const series: Element = xs >= 0 ? { kind: 'seriesL', value: xs / w } : { kind: 'seriesC', value: -1 / (xs * w) };
        const Z1 = applyElement(ZL, series, f);
        const Y1 = cdiv(cx(1), Z1);
        const b = -Y1.im + 0; // cancel? need susceptance bringing conductance to 1/Z0. Compute properly below.
        void b;
        const G = Y1.re;
        // target: admittance G + jB' with |...| such that... after adding shunt B, real part of impedance = Z0
        // Z = 1/(G + j(B1 + bsh)); Re(Z) = G / (G^2 + B'^2) = Z0 => B'^2 = G/Z0 - G^2
        const bsq = G / Z0 - G * G;
        if (bsq < 0) continue;
        for (const s2 of [1, -1]) {
          const bsh = s2 * Math.sqrt(bsq) - Y1.im;
          const shunt: Element = bsh >= 0 ? { kind: 'shuntC', value: bsh / w } : { kind: 'shuntL', value: -1 / (bsh * w) };
          candidates.push([series, shunt]);
        }
      }
    }
  }
  for (const els of candidates) {
    if (els.some((e) => !isFinite(e.value) || e.value <= 0)) continue;
    const trace: Complex[] = [ZL];
    let Z = ZL;
    for (const e of els) { Z = applyElement(Z, e, f); trace.push(Z); }
    if (Math.abs(Z.re - Z0) / Z0 < 0.02 && Math.abs(Z.im) / Z0 < 0.02) {
      const name = els.map((e) => e.kind.replace('series', 'series ').replace('shunt', 'shunt ')).join(' + ');
      if (!out.some((o) => o.name === name && Math.abs(o.elements[0].value - els[0].value) / els[0].value < 1e-6)) out.push({ name, elements: els, trace });
    }
  }
  return out;
}

export type AntennaKind = 'dipole' | 'yagi' | 'array';

export interface AntennaParams { kind: AntennaKind; elements: number; spacing: number; steerDeg: number; yagiSpacing: number; }

/** Normalised field pattern (linear) vs angle theta from broadside, radians. */
export function pattern(p: AntennaParams, theta: number): number {
  const s = Math.sin(theta);
  if (p.kind === 'dipole') {
    const c = Math.cos(theta);
    if (Math.abs(s) < 1e-9) return 0;
    return Math.abs(Math.cos((Math.PI / 2) * c) / s);
  }
  if (p.kind === 'array') {
    const N = Math.max(2, Math.round(p.elements));
    const beta = -2 * Math.PI * p.spacing * Math.sin((p.steerDeg * Math.PI) / 180);
    const psi = 2 * Math.PI * p.spacing * s + beta;
    const den = Math.sin(psi / 2);
    const af = Math.abs(den) < 1e-9 ? N : Math.abs(Math.sin((N * psi) / 2) / den);
    const elem = Math.abs(s) < 1e-9 ? 0 : Math.abs(Math.cos((Math.PI / 2) * Math.cos(theta)) / s) * 0 + 1;
    return (af / N) * elem;
  }
  // Yagi-Uda: driven dipole with reflector and directors modelled as a parasitic end-fire array (approximate).
  const n = Math.max(3, Math.round(p.elements));
  let re = 0, im = 0;
  for (let k = 0; k < n; k++) {
    const pos = k * p.yagiSpacing; // along axis, end-fire toward theta = 0? define theta from boresight
    const amp = k === 0 ? 1.0 : k === 1 ? 0.9 : 0.7;
    const phase = -2 * Math.PI * pos * (1 + 0.0) - (k === 0 ? 0.0 : k === 1 ? -0.6 : 0.9 * (k - 1));
    const ph = 2 * Math.PI * pos * Math.cos(theta) + phase;
    re += amp * Math.cos(ph); im += amp * Math.sin(ph);
  }
  const dip = 1;
  return Math.hypot(re, im) * Math.min(dip, 1.2);
}

export function patternDb(p: AntennaParams, theta: number, peak: number) {
  return 20 * Math.log10(Math.max(pattern(p, theta) / peak, 1e-3));
}

export function patternPeak(p: AntennaParams) {
  let m = 0;
  for (let i = 0; i <= 720; i++) m = Math.max(m, pattern(p, -Math.PI + (2 * Math.PI * i) / 720));
  return m || 1;
}

export function directivityEstimate(p: AntennaParams) {
  // numerical integration of pattern over sphere for azimuth plane approximation (elevation = dipole-like)
  const peak = patternPeak(p);
  let sum = 0, n = 0;
  const N = 360;
  for (let i = 0; i < N; i++) {
    const th = (2 * Math.PI * i) / N;
    const f = pattern(p, th) / peak;
    sum += f * f; n++;
  }
  const avg = sum / n;
  const base = p.kind === 'dipole' ? 2.15 : 2.15;
  return 10 * Math.log10(1 / Math.max(avg, 1e-6)) + (p.kind === 'dipole' ? 0 : 0) + (base - 2.15) + (p.kind === 'dipole' ? 2.15 : 3.5);
}

// ------------------------------------------------------------ propagation
export const fsplDb = (dKm: number, fMHz: number) => 32.44 + 20 * Math.log10(dKm) + 20 * Math.log10(fMHz);

export interface LinkParams { freqMHz: number; distKm: number; txDbm: number; txGainDbi: number; rxGainDbi: number; txLossDb: number; rxLossDb: number; miscLossDb: number; rxSensDbm: number; }

export function linkBudget(l: LinkParams) {
  const fspl = fsplDb(l.distKm, l.freqMHz);
  const eirp = l.txDbm - l.txLossDb + l.txGainDbi;
  const rx = eirp - fspl - l.miscLossDb + l.rxGainDbi - l.rxLossDb;
  return { fspl, eirp, rxPower: rx, margin: rx - l.rxSensDbm };
}

export function fresnelRadius(n: number, fMHz: number, d1Km: number, d2Km: number) {
  // r = 17.32 sqrt(n d1 d2 / (f (d1+d2))) with d in km, f in GHz -> metres
  const fGHz = fMHz / 1000;
  return 17.32 * Math.sqrt((n * d1Km * d2Km) / (fGHz * (d1Km + d2Km)));
}

export function earthBulge(d1Km: number, d2Km: number, k = 4 / 3) {
  return (d1Km * d2Km) / (12.75 * k);
}

// ------------------------------------------------------------ transmission lines
export interface LineParams { kind: 'coax' | 'waveguide'; freqMHz: number; lengthM: number; }
export interface CoaxParams { innerMm: number; outerMm: number; epsR: number; tanD: number; sigma: number; }
export function coaxAttenuation(f: number, c: CoaxParams) {
  // conductor loss + dielectric loss, dB/m
  const a = c.innerMm / 2000, b = c.outerMm / 2000;
  const Rs = Math.sqrt((Math.PI * f * 4e-7 * Math.PI) / c.sigma);
  const Z0 = (59.9585 / Math.sqrt(c.epsR)) * Math.log(b / a) * 2 / 2;
  const z = (59.9584916 / Math.sqrt(c.epsR)) * Math.log(b / a);
  void Z0;
  const alphaC = (Rs / (4 * Math.PI * z)) * (1 / a + 1 / b);
  const alphaD = (Math.PI * f * Math.sqrt(c.epsR) * c.tanD) / C0;
  return { dbPerM: 8.685889638 * (alphaC + alphaD), z0: z, conductor: 8.685889638 * alphaC, dielectric: 8.685889638 * alphaD };
}

export function waveguideCutoff(aMm: number, m = 1, n = 0, bMm = aMm / 2) {
  const a = aMm / 1000, b = bMm / 1000;
  return (C0 / 2) * Math.sqrt((m / a) ** 2 + (n / b) ** 2);
}

export function waveguideAttenuation(f: number, aMm: number, bMm: number, sigma = 5.8e7) {
  const fc = waveguideCutoff(aMm, 1, 0, bMm);
  if (f <= fc) return { dbPerM: Infinity, fc, zTE: Infinity };
  const a = aMm / 1000, b = bMm / 1000;
  const Rs = Math.sqrt((Math.PI * f * 4e-7 * Math.PI) / sigma);
  const eta = 376.730313668;
  const k = Math.sqrt(1 - (fc / f) ** 2);
  const alpha = (Rs / (b * eta * k)) * (1 + (2 * b / a) * (fc / f) ** 2);
  return { dbPerM: 8.685889638 * alpha, fc, zTE: eta / k };
}
