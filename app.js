// Made by Farbod Yekta.
// RF Spectrum & Antenna Propagation Workbench - interactive UI.
import { reflection, vswr, returnLossDb, mismatchLossDb, lMatch, pattern, patternPeak, directivityEstimate, linkBudget, fresnelRadius, earthBulge, coaxAttenuation, waveguideAttenuation, carg, cabs, } from './engine.js';
const $ = (id) => document.getElementById(id);
const num = (id) => parseFloat($(id).value) || 0;
const pro = ClayFolksPro.init({ app: 'rf-antenna-workbench', mount: '#pro-slot', freeLabel: 'Free Preview', onChange: () => applyGating() });
const isPro = () => !!pro.isUnlocked();
// Band plan mirrored from sql/band_allocation.sql
const BANDS = [
    { service: 'Amateur', band: '160 m', lo: 1.8, hi: 2.0, unit: 'MHz', region: 'ITU R1/R2/R3' },
    { service: 'Amateur', band: '80 m', lo: 3.5, hi: 4.0, unit: 'MHz', region: 'ITU R2' },
    { service: 'Amateur', band: '40 m', lo: 7.0, hi: 7.3, unit: 'MHz', region: 'ITU R2' },
    { service: 'Amateur', band: '20 m', lo: 14.0, hi: 14.35, unit: 'MHz', region: 'Worldwide' },
    { service: 'Amateur', band: '2 m', lo: 144, hi: 148, unit: 'MHz', region: 'ITU R2' },
    { service: 'Amateur', band: '70 cm', lo: 420, hi: 450, unit: 'MHz', region: 'ITU R2' },
    { service: 'Broadcast', band: 'AM MW', lo: 0.535, hi: 1.705, unit: 'MHz', region: 'Worldwide' },
    { service: 'Broadcast', band: 'FM', lo: 88, hi: 108, unit: 'MHz', region: 'Worldwide' },
    { service: 'Broadcast', band: 'UHF TV', lo: 470, hi: 608, unit: 'MHz', region: 'US' },
    { service: 'ISM', band: '915 MHz', lo: 902, hi: 928, unit: 'MHz', region: 'ITU R2' },
    { service: 'ISM', band: '2.4 GHz', lo: 2400, hi: 2483.5, unit: 'MHz', region: 'Worldwide' },
    { service: 'ISM', band: '5.8 GHz', lo: 5725, hi: 5875, unit: 'MHz', region: 'Worldwide' },
    { service: 'Mobile', band: 'LTE B5 / 850', lo: 824, hi: 894, unit: 'MHz', region: 'US' },
    { service: 'Mobile', band: 'PCS 1900', lo: 1850, hi: 1990, unit: 'MHz', region: 'US' },
    { service: 'Mobile', band: 'AWS', lo: 1710, hi: 2155, unit: 'MHz', region: 'US' },
    { service: 'Mobile', band: 'C-band 5G', lo: 3700, hi: 3980, unit: 'MHz', region: 'US' },
    { service: 'Public Safety', band: 'VHF', lo: 150, hi: 174, unit: 'MHz', region: 'US' },
    { service: 'Public Safety', band: 'UHF', lo: 450, hi: 470, unit: 'MHz', region: 'US' },
    { service: 'Public Safety', band: '700 MHz', lo: 758, hi: 775, unit: 'MHz', region: 'US' },
    { service: 'Public Safety', band: '800 MHz', lo: 851, hi: 869, unit: 'MHz', region: 'US' },
    { service: 'Satellite', band: 'GPS L1', lo: 1575.42, hi: 1575.42, unit: 'MHz', region: 'Worldwide' },
    { service: 'Satellite', band: 'Ku downlink', lo: 10.7, hi: 12.75, unit: 'GHz', region: 'Worldwide' },
];
const state = {
    Z: { re: 25, im: -40 },
    Z0: 50,
    fMHz: 1000,
    chart: 'z',
    match: 0,
    solutions: [],
    ant: { kind: 'dipole', elements: 8, spacing: 0.5, steerDeg: 0, yagiSpacing: 0.25 },
    line: 'coax',
    phase: 0,
};
function toast(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2200); }
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function prep(c, cssHeight) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = c.clientWidth || 600, h = cssHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
    }
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
}
// ------------------------------------------------------------ Smith chart
function gammaOf(Z) { return reflection(Z, state.Z0); }
function drawSmith() {
    const c = $('smith');
    const size = Math.max(360, Math.min(600, c.clientWidth));
    c.style.height = size + 'px';
    const { ctx, w, h } = prep(c, size);
    const cx0 = w / 2, cy0 = h / 2, R = Math.min(w, h) / 2 - 26;
    const P = (g) => ({ x: cx0 + g.re * R, y: cy0 - g.im * R });
    ctx.fillStyle = '#050a0d';
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx0, cy0, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#07130f';
    ctx.fillRect(0, 0, w, h);
    // constant resistance circles
    const rs = [0, 0.2, 0.5, 1, 2, 5];
    ctx.lineWidth = 1;
    for (const r of rs) {
        const cc = r / (r + 1), rad = 1 / (r + 1);
        ctx.strokeStyle = r === 1 ? 'rgba(120, 230, 190, 0.55)' : 'rgba(120, 200, 170, 0.28)';
        ctx.beginPath();
        ctx.arc(cx0 + cc * R, cy0, rad * R, 0, Math.PI * 2);
        ctx.stroke();
    }
    for (const x of [0.2, 0.5, 1, 2, 5]) {
        for (const s of [1, -1]) {
            ctx.strokeStyle = 'rgba(120, 200, 170, 0.28)';
            ctx.beginPath();
            ctx.arc(cx0 + R, cy0 - (s * R) / x, R / x, 0, Math.PI * 2);
            ctx.stroke();
        }
    }
    if (state.chart === 'zy') {
        for (const r of rs) {
            const cc = r / (r + 1), rad = 1 / (r + 1);
            ctx.strokeStyle = 'rgba(120, 160, 240, 0.22)';
            ctx.beginPath();
            ctx.arc(cx0 - cc * R, cy0, rad * R, 0, Math.PI * 2);
            ctx.stroke();
        }
        for (const x of [0.2, 0.5, 1, 2, 5])
            for (const s of [1, -1]) {
                ctx.strokeStyle = 'rgba(120, 160, 240, 0.22)';
                ctx.beginPath();
                ctx.arc(cx0 - R, cy0 - (s * R) / x, R / x, 0, Math.PI * 2);
                ctx.stroke();
            }
    }
    ctx.strokeStyle = 'rgba(120, 200, 170, 0.4)';
    ctx.beginPath();
    ctx.moveTo(cx0 - R, cy0);
    ctx.lineTo(cx0 + R, cy0);
    ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = '#9df0d2';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx0, cy0, R, 0, Math.PI * 2);
    ctx.stroke();
    // labels
    ctx.fillStyle = 'rgba(170, 220, 200, 0.8)';
    ctx.font = '10px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const r of [0, 0.2, 0.5, 1, 2, 5]) {
        const x = cx0 + ((r - 1) / (r + 1)) * R;
        ctx.fillText(String(r), x, cy0 + 12);
    }
    for (const x of [0.2, 0.5, 1, 2, 5])
        for (const s of [1, -1]) {
            // intersection of reactance arc with unit circle
            const ang = 2 * Math.atan(1 / x) * 0 + Math.atan2(2 * x, x * x - 1);
            const gx = (x * x - 1) / (x * x + 1), gy = (2 * x) / (x * x + 1) * s;
            void ang;
            ctx.fillText((s > 0 ? '+' : '−') + x + 'j', cx0 + gx * (R + 14), cy0 - gy * (R + 14) + 3);
        }
    // VSWR circle of load
    const gL = gammaOf(state.Z);
    ctx.strokeStyle = 'rgba(240, 190, 90, 0.55)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(cx0, cy0, cabs(gL) * R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // matching trace: sample element sweeps
    const sol = state.solutions[state.match];
    if (sol) {
        ctx.strokeStyle = '#f0b24a';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        let Z = state.Z;
        let started = false;
        const plot = (zz) => { const q = P(gammaOf(zz)); if (!started) {
            ctx.moveTo(q.x, q.y);
            started = true;
        }
        else
            ctx.lineTo(q.x, q.y); };
        plot(Z);
        for (const el of sol.elements) {
            const steps = 40;
            for (let i = 1; i <= steps; i++) {
                const frac = i / steps;
                const partial = { kind: el.kind, value: el.kind.endsWith('C') ? el.value / Math.max(frac, 1e-3) * 1 : el.value * frac };
                // For capacitors, value scales inversely? Reactance of C is -1/(wC). Sweeping reactance linearly is clearer.
                void partial;
                const w0 = 2 * Math.PI * state.fMHz * 1e6;
                let Zs;
                if (el.kind === 'seriesL' || el.kind === 'seriesC') {
                    const Xfull = el.kind === 'seriesL' ? w0 * el.value : -1 / (w0 * el.value);
                    Zs = { re: Z.re, im: Z.im + Xfull * frac };
                }
                else {
                    const Y = { re: Z.re / (Z.re ** 2 + Z.im ** 2), im: -Z.im / (Z.re ** 2 + Z.im ** 2) };
                    const Bfull = el.kind === 'shuntC' ? w0 * el.value : -1 / (w0 * el.value);
                    const B = Y.im + Bfull * frac;
                    const d = Y.re ** 2 + B ** 2;
                    Zs = { re: Y.re / d, im: -B / d };
                }
                plot(Zs);
            }
            const last = sol.trace[sol.elements.indexOf(el) + 1];
            Z = last;
        }
        ctx.stroke();
        sol.trace.forEach((zz, i) => {
            const q = P(gammaOf(zz));
            ctx.fillStyle = i === sol.trace.length - 1 ? '#9df0d2' : '#f0b24a';
            ctx.beginPath();
            ctx.arc(q.x, q.y, 4.5, 0, Math.PI * 2);
            ctx.fill();
        });
    }
    // load point
    const q = P(gL);
    const pulse = 6 + 2 * Math.sin(state.phase);
    ctx.strokeStyle = 'rgba(255, 110, 100, 0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(q.x, q.y, pulse + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff6e64';
    ctx.beginPath();
    ctx.arc(q.x, q.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd2cc';
    ctx.textAlign = 'left';
    ctx.font = '11px Inter, system-ui, sans-serif';
    ctx.fillText('Z L', q.x + 10, q.y - 8);
    // centre
    ctx.fillStyle = '#9df0d2';
    ctx.beginPath();
    ctx.arc(cx0, cy0, 2.5, 0, Math.PI * 2);
    ctx.fill();
}
function fmtEl(e) {
    const isL = e.kind.endsWith('L');
    const v = isL ? e.value * 1e9 : e.value * 1e12;
    const unit = isL ? (v >= 1000 ? ' µH' : ' nH') : (v >= 1000 ? ' nF' : ' pF');
    const val = isL ? (v >= 1000 ? v / 1000 : v) : (v >= 1000 ? v / 1000 : v);
    return (e.kind.startsWith('series') ? 'Series ' : 'Shunt ') + (isL ? 'L ' : 'C ') + val.toFixed(2) + unit;
}
function updateSmith() {
    state.Z = { re: num('rl'), im: num('xl') };
    state.Z0 = Math.max(1, num('z0'));
    state.fMHz = Math.max(0.1, num('fm'));
    const g = gammaOf(state.Z);
    $('r-gamma').textContent = cabs(g).toFixed(3) + ' ∠ ' + ((carg(g) * 180) / Math.PI).toFixed(1) + '°';
    $('r-vswr').textContent = vswr(g).toFixed(2);
    $('r-rl').textContent = returnLossDb(g).toFixed(1) + ' dB';
    $('r-ml').textContent = mismatchLossDb(g).toFixed(2) + ' dB';
    state.solutions = lMatch(state.Z, state.Z0, state.fMHz * 1e6);
    if (state.match >= state.solutions.length)
        state.match = 0;
    const host = $('matches');
    host.innerHTML = '';
    if (!state.solutions.length)
        host.innerHTML = '<p class="muted">Load already matched to Z₀, or no two-element solution.</p>';
    state.solutions.forEach((s, i) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip' + (i === state.match ? ' active' : '');
        const locked = i > 0 && !isPro();
        b.innerHTML = '<strong>Solution ' + (i + 1) + (locked ? ' · PRO' : '') + '</strong><span>' + s.elements.map(fmtEl).join(' → ') + '</span>';
        b.addEventListener('click', () => { if (i > 0 && !pro.requirePro('Alternate L-network topologies'))
            return; state.match = i; updateSmith(); });
        host.appendChild(b);
    });
    drawSmith();
}
// ------------------------------------------------------------ patterns
function drawPolar() {
    const c = $('polar');
    const { ctx, w, h } = prep(c, 330);
    ctx.fillStyle = '#050a0d';
    ctx.fillRect(0, 0, w, h);
    const cx0 = w / 2, cy0 = h / 2, R = Math.min(w, h) / 2 - 24;
    const range = 40;
    ctx.font = '10px Inter, system-ui, sans-serif';
    for (let db = 0; db >= -range; db -= 10) {
        const rr = R * (1 + db / range);
        ctx.strokeStyle = 'rgba(120, 200, 170, 0.22)';
        ctx.beginPath();
        ctx.arc(cx0, cy0, rr, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#7f9a90';
        ctx.textAlign = 'left';
        ctx.fillText(db + '', cx0 + 3, cy0 - rr + 11);
    }
    for (let a = 0; a < 360; a += 30) {
        const t = (a * Math.PI) / 180;
        ctx.strokeStyle = 'rgba(120, 200, 170, 0.18)';
        ctx.beginPath();
        ctx.moveTo(cx0, cy0);
        ctx.lineTo(cx0 + R * Math.sin(t), cy0 - R * Math.cos(t));
        ctx.stroke();
        ctx.fillStyle = '#7f9a90';
        ctx.textAlign = 'center';
        ctx.fillText(a + '°', cx0 + (R + 13) * Math.sin(t), cy0 - (R + 13) * Math.cos(t) + 3);
    }
    const p = state.ant;
    const pk = patternPeak(p);
    ctx.beginPath();
    for (let i = 0; i <= 720; i++) {
        const a = -Math.PI + (2 * Math.PI * i) / 720; // angle from boresight (top)
        const f = pattern(p, a) / pk;
        const db = Math.max(-range, 20 * Math.log10(Math.max(f, 1e-4)));
        const rr = R * (1 + db / range);
        const x = cx0 + rr * Math.sin(a), y = cy0 - rr * Math.cos(a);
        if (i === 0)
            ctx.moveTo(x, y);
        else
            ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(79, 209, 165, 0.18)';
    ctx.fill();
    ctx.strokeStyle = '#4fd1a5';
    ctx.lineWidth = 2;
    ctx.stroke();
}
function patternMetrics() {
    const p = state.ant;
    const pk = patternPeak(p);
    const N = 1440;
    const vals = [];
    for (let i = 0; i < N; i++) {
        const a = -Math.PI + (2 * Math.PI * i) / N;
        vals.push({ a, db: 20 * Math.log10(Math.max(pattern(p, a) / pk, 1e-4)) });
    }
    let peakIdx = 0;
    vals.forEach((v, i) => { if (v.db > vals[peakIdx].db)
        peakIdx = i; });
    // beamwidth around peak
    let l = peakIdx, r = peakIdx;
    while (vals[(l - 1 + N) % N].db > -3 && l !== r)
        l = (l - 1 + N) % N;
    while (vals[(r + 1) % N].db > -3)
        r = (r + 1) % N;
    const hpbw = (((r - l + N) % N) / N) * 360;
    const peakA = vals[peakIdx].a;
    const backA = peakA + Math.PI > Math.PI ? peakA - Math.PI : peakA + Math.PI;
    let back = vals[0];
    vals.forEach((v) => { if (Math.abs(v.a - backA) < Math.abs(back.a - backA))
        back = v; });
    return { hpbw, fb: -back.db, peakDeg: (peakA * 180) / Math.PI, vals };
}
function drawRect() {
    const c = $('rect');
    const { ctx, w, h } = prep(c, 330);
    ctx.fillStyle = '#050a0d';
    ctx.fillRect(0, 0, w, h);
    const box = { x: 42, y: 12, w: w - 56, h: h - 42 };
    ctx.font = '10px Inter, system-ui, sans-serif';
    for (let db = 0; db >= -40; db -= 10) {
        const y = box.y + (-db / 40) * box.h;
        ctx.strokeStyle = 'rgba(120,200,170,0.15)';
        ctx.beginPath();
        ctx.moveTo(box.x, y);
        ctx.lineTo(box.x + box.w, y);
        ctx.stroke();
        ctx.fillStyle = '#7f9a90';
        ctx.textAlign = 'right';
        ctx.fillText(String(db), box.x - 5, y + 3);
    }
    for (let a = -180; a <= 180; a += 60) {
        const x = box.x + ((a + 180) / 360) * box.w;
        ctx.strokeStyle = 'rgba(120,200,170,0.15)';
        ctx.beginPath();
        ctx.moveTo(x, box.y);
        ctx.lineTo(x, box.y + box.h);
        ctx.stroke();
        ctx.fillStyle = '#7f9a90';
        ctx.textAlign = 'center';
        ctx.fillText(a + '°', x, box.y + box.h + 14);
    }
    const m = patternMetrics();
    ctx.strokeStyle = '#f0b24a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    m.vals.forEach((v, i) => {
        const x = box.x + ((v.a * 180) / Math.PI + 180) / 360 * box.w;
        const y = box.y + (Math.min(40, -v.db) / 40) * box.h;
        if (i === 0)
            ctx.moveTo(x, y);
        else
            ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.strokeStyle = 'rgba(160,200,240,0.4)';
    ctx.strokeRect(box.x, box.y, box.w, box.h);
    $('r-dir').textContent = directivityEstimate(state.ant).toFixed(1) + ' dBi';
    $('r-hpbw').textContent = m.hpbw.toFixed(1) + '°';
    $('r-fb').textContent = m.fb.toFixed(1) + ' dB';
    $('r-peak').textContent = m.peakDeg.toFixed(0) + '°';
}
// ------------------------------------------------------------ fresnel
function terrain(x) {
    // x in 0..1
    return 6 + 9 * Math.exp(-((x - 0.42) ** 2) / 0.012) + 5 * Math.exp(-((x - 0.7) ** 2) / 0.02) + 2 * Math.sin(x * 18);
}
function drawFresnel() {
    const c = $('fresnel');
    const { ctx, w, h } = prep(c, 260);
    ctx.fillStyle = '#050a0d';
    ctx.fillRect(0, 0, w, h);
    const D = parseFloat($('plen').value);
    const htx = parseFloat($('htx').value);
    const hrx = parseFloat($('hrx').value);
    const f = num('lf');
    const box = { x: 46, y: 14, w: w - 62, h: h - 44 };
    const ymax = Math.max(htx, hrx) + 25;
    const X = (km) => box.x + (km / D) * box.w;
    const Y = (m) => box.y + box.h - (m / ymax) * box.h;
    ctx.font = '10px Inter, system-ui, sans-serif';
    for (let i = 0; i <= 4; i++) {
        const y = box.y + (box.h * i) / 4;
        ctx.strokeStyle = 'rgba(120,200,170,0.12)';
        ctx.beginPath();
        ctx.moveTo(box.x, y);
        ctx.lineTo(box.x + box.w, y);
        ctx.stroke();
        ctx.fillStyle = '#7f9a90';
        ctx.textAlign = 'right';
        ctx.fillText((ymax * (1 - i / 4)).toFixed(0), box.x - 5, y + 3);
    }
    // terrain + bulge
    ctx.beginPath();
    ctx.moveTo(X(0), Y(0));
    const N = 160;
    const ground = [];
    for (let i = 0; i <= N; i++) {
        const d1 = (D * i) / N, d2 = D - d1;
        const g = terrain(i / N) + earthBulge(d1, d2);
        ground.push(g);
        ctx.lineTo(X(d1), Y(g));
    }
    ctx.lineTo(X(D), Y(0));
    ctx.closePath();
    ctx.fillStyle = 'rgba(120, 100, 70, 0.55)';
    ctx.fill();
    ctx.strokeStyle = '#b89a68';
    ctx.stroke();
    // line of sight
    const los = (d1) => htx + ((hrx - htx) * d1) / D;
    // fresnel zone
    ctx.beginPath();
    for (let i = 1; i < N; i++) {
        const d1 = (D * i) / N;
        const r = fresnelRadius(1, f, d1, D - d1);
        const x = X(d1), y = Y(los(d1) + r);
        if (i === 1)
            ctx.moveTo(x, y);
        else
            ctx.lineTo(x, y);
    }
    for (let i = N - 1; i >= 1; i--) {
        const d1 = (D * i) / N;
        const r = fresnelRadius(1, f, d1, D - d1);
        ctx.lineTo(X(d1), Y(los(d1) - r));
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(79, 209, 165, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(79, 209, 165, 0.7)';
    ctx.stroke();
    ctx.strokeStyle = '#f0b24a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(htx));
    ctx.lineTo(X(D), Y(hrx));
    ctx.stroke();
    // towers
    ctx.strokeStyle = '#cfe8df';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(X(0), Y(ground[0]));
    ctx.lineTo(X(0), Y(htx));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(X(D), Y(ground[N]));
    ctx.lineTo(X(D), Y(hrx));
    ctx.stroke();
    let minClear = Infinity;
    for (let i = 1; i < N; i++) {
        const d1 = (D * i) / N;
        const r = fresnelRadius(1, f, d1, D - d1);
        minClear = Math.min(minClear, (los(d1) - ground[i]) / r);
    }
    ctx.fillStyle = minClear >= 0.6 ? '#9df0d2' : '#ef6b6b';
    ctx.textAlign = 'left';
    ctx.font = '12px Inter, system-ui, sans-serif';
    ctx.fillText('Minimum clearance: ' + (minClear * 100).toFixed(0) + ' % of F₁ · mid-path F₁ radius ' + fresnelRadius(1, f, D / 2, D / 2).toFixed(1) + ' m', box.x + 8, box.y + 16);
    ctx.fillStyle = '#7f9a90';
    ctx.textAlign = 'center';
    ctx.fillText('distance (km) · 0 to ' + D.toFixed(1), box.x + box.w / 2, h - 4);
}
// ------------------------------------------------------------ link & lines
function updateLink() {
    const l = linkBudget({ freqMHz: num('lf'), distKm: num('ld'), txDbm: num('lp'), txGainDbi: num('lgt'), rxGainDbi: num('lgr'), txLossDb: num('llt'), rxLossDb: num('llr'), miscLossDb: 0, rxSensDbm: num('ls') });
    $('r-fspl').textContent = l.fspl.toFixed(1) + ' dB';
    $('r-eirp').textContent = l.eirp.toFixed(1) + ' dBm';
    $('r-rx').textContent = l.rxPower.toFixed(1) + ' dBm';
    const m = $('r-margin');
    m.textContent = l.margin.toFixed(1) + ' dB';
    m.className = l.margin >= 10 ? 'ok' : l.margin >= 0 ? 'warn' : 'bad';
    drawFresnel();
    return l;
}
function updateLine() {
    if (state.line === 'coax') {
        const a = coaxAttenuation(state.fMHz * 1e6, { innerMm: num('cd'), outerMm: num('cD'), epsR: num('ce'), tanD: 0.0002, sigma: 5.8e7 });
        $('r-att').textContent = (a.dbPerM * 100).toFixed(2) + ' dB/100 m';
        $('r-loss').textContent = (a.dbPerM * num('clen')).toFixed(2) + ' dB';
        $('r-zc').textContent = a.z0.toFixed(1) + ' Ω';
        $('r-fc').textContent = '—';
    }
    else {
        const f = num('wf') * 1e9;
        const a = waveguideAttenuation(f, num('wa'), num('wb'));
        $('r-att').textContent = isFinite(a.dbPerM) ? (a.dbPerM * 100).toFixed(2) + ' dB/100 m' : 'below cutoff';
        $('r-loss').textContent = isFinite(a.dbPerM) ? (a.dbPerM * num('wlen')).toFixed(2) + ' dB' : '—';
        $('r-zc').textContent = isFinite(a.zTE) ? a.zTE.toFixed(0) + ' Ω' : '—';
        $('r-fc').textContent = (a.fc / 1e9).toFixed(2) + ' GHz';
    }
}
function renderBands() {
    const sel = $('bands');
    const services = [...new Set(BANDS.map((b) => b.service))];
    sel.innerHTML = services.map((s) => '<option>' + s + '</option>').join('');
    const fill = () => {
        const locked = !isPro();
        const tb = $('band-table').querySelector('tbody');
        const rows = BANDS.filter((b) => b.service === sel.value);
        tb.innerHTML = rows.map((b, i) => (locked && i >= 3 ? '' : '<tr><td>' + b.band + '</td><td>' + b.lo + (b.hi !== b.lo ? ' – ' + b.hi : '') + ' ' + b.unit + '</td><td>' + b.region + '</td></tr>')).join('');
        if (locked && rows.length > 3)
            tb.innerHTML += '<tr><td colspan="3" class="muted">Full allocation table unlocks with Pro.</td></tr>';
    };
    sel.addEventListener('change', () => { if (!isPro() && sel.value !== 'Amateur' && !pro.requirePro('Full band-allocation table')) {
        sel.value = 'Amateur';
    } fill(); });
    sel._fill = fill;
    fill();
}
function applyGating() {
    const locked = !isPro();
    document.querySelectorAll('[data-pro]').forEach((el) => {
        el.classList.toggle('pro-locked', locked);
        el.querySelectorAll('button').forEach((c) => { if (!c.classList.contains('pro-unlock-inline'))
            c.disabled = locked; });
    });
    if (locked && state.match > 0)
        state.match = 0;
    const sel = $('bands');
    if (locked && sel.value !== 'Amateur')
        sel.value = 'Amateur';
    if (sel._fill)
        sel._fill();
    updateSmith();
}
function report() {
    const l = updateLink();
    return {
        application: 'RF Spectrum & Antenna Propagation Workbench', publisher: 'ClayFolks', generated: new Date().toISOString(),
        load: { R: state.Z.re, X: state.Z.im, Z0: state.Z0, frequency_MHz: state.fMHz, vswr: vswr(gammaOf(state.Z)), return_loss_dB: returnLossDb(gammaOf(state.Z)) },
        matching_solutions: state.solutions.map((s) => ({ topology: s.name, elements: s.elements.map((e) => ({ kind: e.kind, value: e.value })) })),
        antenna: { ...state.ant, directivity_dBi: directivityEstimate(state.ant), hpbw_deg: patternMetrics().hpbw },
        link_budget: l,
    };
}
function init() {
    ['rl', 'xl', 'z0', 'fm'].forEach((id) => $(id).addEventListener('input', updateSmith));
    ['lf', 'ld', 'lp', 'ls', 'lgt', 'lgr', 'llt', 'llr', 'plen', 'htx', 'hrx'].forEach((id) => $(id).addEventListener('input', () => {
        if (id === 'plen')
            $('plen-out').textContent = parseFloat($('plen').value).toFixed(1);
        if (id === 'htx')
            $('htx-out').textContent = $('htx').value;
        if (id === 'hrx')
            $('hrx-out').textContent = $('hrx').value;
        updateLink();
    }));
    ['cd', 'cD', 'ce', 'clen', 'wa', 'wb', 'wf', 'wlen'].forEach((id) => $(id).addEventListener('input', updateLine));
    document.querySelectorAll('#chart-mode button').forEach((b) => b.addEventListener('click', () => {
        state.chart = b.dataset.chart;
        document.querySelectorAll('#chart-mode button').forEach((x) => x.classList.toggle('active', x === b));
        drawSmith();
    }));
    document.querySelectorAll('#ant-kind button').forEach((b) => b.addEventListener('click', () => {
        const k = b.dataset.ant;
        if (k !== 'dipole' && !pro.requirePro((k === 'yagi' ? 'Yagi-Uda' : 'Phased array') + ' pattern analysis'))
            return;
        state.ant.kind = k;
        document.querySelectorAll('#ant-kind button').forEach((x) => x.classList.toggle('active', x === b));
        drawPolar();
        drawRect();
    }));
    document.querySelectorAll('#line-kind button').forEach((b) => b.addEventListener('click', () => {
        state.line = b.dataset.line;
        document.querySelectorAll('#line-kind button').forEach((x) => x.classList.toggle('active', x === b));
        $('coax-fields').hidden = state.line !== 'coax';
        $('wg-fields').hidden = state.line !== 'waveguide';
        updateLine();
    }));
    const slider = (id, out, fn, fmt) => {
        $(id).addEventListener('input', () => { const v = parseFloat($(id).value); fn(v); $(out).textContent = fmt(v); drawPolar(); drawRect(); });
    };
    slider('nelem', 'nelem-out', (v) => { state.ant.elements = v; }, (v) => String(v));
    slider('dsp', 'dsp-out', (v) => { state.ant.spacing = v; state.ant.yagiSpacing = v / 2; }, (v) => v.toFixed(2));
    slider('steer', 'steer-out', (v) => { state.ant.steerDeg = v; }, (v) => v.toFixed(0) + '°');
    $('export-json').addEventListener('click', () => { if (!pro.requirePro('JSON link-budget export'))
        return; download(new Blob([JSON.stringify(report(), null, 2)], { type: 'application/json' }), 'rf-link-budget.json'); toast('JSON exported'); });
    $('export-csv').addEventListener('click', () => {
        if (!pro.requirePro('CSV link-budget export'))
            return;
        const r = report();
        const rows = ['quantity,value', 'load_R_ohm,' + r.load.R, 'load_X_ohm,' + r.load.X, 'vswr,' + r.load.vswr, 'return_loss_dB,' + r.load.return_loss_dB, 'fspl_dB,' + r.link_budget.fspl, 'eirp_dBm,' + r.link_budget.eirp, 'rx_power_dBm,' + r.link_budget.rxPower, 'fade_margin_dB,' + r.link_budget.margin];
        r.matching_solutions.forEach((s, i) => rows.push('match_' + (i + 1) + ',' + s.elements.map((e) => e.kind + '=' + e.value).join(';')));
        download(new Blob([rows.join('\n')], { type: 'text/csv' }), 'rf-link-budget.csv');
        toast('CSV exported');
    });
    document.querySelectorAll('.pro-unlock-inline').forEach((b) => b.addEventListener('click', () => pro.open()));
    renderBands();
    applyGating();
    updateLink();
    updateLine();
    drawPolar();
    drawRect();
    const loop = (now) => { state.phase = now / 500; drawSmith(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    window.addEventListener('resize', () => { drawSmith(); drawPolar(); drawRect(); drawFresnel(); });
    if ('serviceWorker' in navigator && location.protocol.startsWith('http'))
        navigator.serviceWorker.register('sw.js').catch(() => undefined);
}
init();
