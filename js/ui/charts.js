// Courbes épurées : un trait, une aire en dégradé léger, le dernier point mis en avant, pas de grille.
import { dayNum, shortDate } from "../core/dates.js";
import { esc } from "./dom.js";

let uid = 0;

function scale(points, W, H, pad) {
  const xs = points.map((p) => dayNum(p.date));
  const ys = points.map((p) => p.y);
  let x0 = Math.min(...xs), x1 = Math.max(...xs);
  if (x0 === x1) { x0 -= 1; x1 += 1; }
  let y0 = Math.min(...ys), y1 = Math.max(...ys);
  if (y0 === y1) { y0 -= 1; y1 += 1; }
  const sx = (x) => pad.l + ((x - x0) / (x1 - x0)) * (W - pad.l - pad.r);
  const sy = (y) => pad.t + (1 - (y - y0) / (y1 - y0)) * (H - pad.t - pad.b);
  return { xs, sx, sy };
}

// Petite courbe sans axes (carte Poids). `tone` : "sky" ou "orange".
export function sparkline(points, tone = "sky", label = "") {
  if (points.length < 2) return "";
  const W = 300, H = 64;
  const { xs, sx, sy } = scale(points, W, H, { l: 4, r: 4, t: 8, b: 8 });
  const line = points.map((p, i) => `${i ? "L" : "M"}${sx(xs[i]).toFixed(1)} ${sy(p.y).toFixed(1)}`).join(" ");
  const id = `g${++uid}`;
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
    <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--${tone})" stop-opacity=".35"/><stop offset="1" stop-color="var(--${tone})" stop-opacity="0"/></linearGradient></defs>
    <path d="${line} L${W - 4} ${H} L4 ${H} Z" fill="url(#${id})"/>
    <path d="${line}" fill="none" stroke="var(--${tone})" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
  </svg>`;
}

// Courbe avec dates aux extrémités et valeurs min/max. points : [{ date, y, seg?, label? }].
// La ligne se coupe à chaque changement de `seg` (nouveau palier), marqué par un trait vertical.
export function lineChart(points, { tone = "orange", fmt = (v) => String(Math.round(v * 10) / 10).replace(".", ","), label = "" } = {}) {
  if (points.length < 2) return "";
  const W = 320, H = 140, pad = { l: 8, r: 34, t: 14, b: 22 };
  const { xs, sx, sy } = scale(points, W, H, pad);
  const id = `g${++uid}`;
  let svg = "", path = "", area = "", segStart = 0;
  const closeArea = (i) => {
    area += ` L${sx(xs[i]).toFixed(1)} ${H - pad.b} L${sx(xs[segStart]).toFixed(1)} ${H - pad.b} Z`;
  };
  points.forEach((p, i) => {
    const x = sx(xs[i]).toFixed(1), y = sy(p.y).toFixed(1);
    const fresh = i === 0 || p.seg !== points[i - 1].seg;
    if (fresh && i > 0) {
      closeArea(i - 1);
      segStart = i;
      svg += `<line class="mark" x1="${x}" x2="${x}" y1="${pad.t}" y2="${H - pad.b}"/>`;
    }
    path += `${fresh ? "M" : "L"}${x} ${y}`;
    area += `${fresh ? "M" : "L"}${x} ${y}`;
  });
  closeArea(points.length - 1);
  const last = points[points.length - 1];
  const ys = points.map((p) => p.y);
  const lx = sx(xs[xs.length - 1]), ly = sy(last.y);
  svg += `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--${tone})" stop-opacity=".3"/><stop offset="1" stop-color="var(--${tone})" stop-opacity="0"/></linearGradient></defs>`;
  svg += `<path d="${area}" fill="url(#${id})"/><path d="${path}" fill="none" stroke="var(--${tone})" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  svg += `<circle cx="${lx.toFixed(1)}" cy="${ly.toFixed(1)}" r="5" fill="var(--${tone})" stroke="var(--surface)" stroke-width="2"/>`;
  svg += `<text class="axis" x="${W - pad.r + 6}" y="${(sy(Math.max(...ys)) + 4).toFixed(1)}">${fmt(Math.max(...ys))}</text>`;
  if (Math.min(...ys) !== Math.max(...ys)) svg += `<text class="axis" x="${W - pad.r + 6}" y="${(sy(Math.min(...ys)) + 4).toFixed(1)}">${fmt(Math.min(...ys))}</text>`;
  svg += `<text class="axis" x="${pad.l}" y="${H - 4}">${esc(shortDate(points[0].date))}</text>`;
  svg += `<text class="axis" x="${W - pad.r}" y="${H - 4}" text-anchor="end">${esc(shortDate(last.date))}</text>`;
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${svg}</svg></div>`;
}

// Barres verticales, une par période. bars : [{ label, y, tip, now? }]. Le haut des barres est arrondi,
// la base reste droite. La plus haute et la dernière portent leur valeur ; toucher une barre affiche
// son détail dans l'élément #tip-<id>.
export function barChart(bars, { id, tone = "orange", fmt = (v) => String(Math.round(v)), label = "", every = 3 } = {}) {
  if (!bars.length) return "";
  const W = 320, H = 132, pad = { l: 2, r: 2, t: 18, b: 20 };
  const max = Math.max(1, ...bars.map((b) => b.y));
  const slot = (W - pad.l - pad.r) / bars.length;
  const bw = Math.max(4, slot - 6);
  const base = H - pad.b;
  const top = bars.reduce((k, b, i) => (b.y > bars[k].y ? i : k), 0);
  let svg = `<line class="base" x1="0" x2="${W}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
  bars.forEach((b, i) => {
    const x = pad.l + i * slot + (slot - bw) / 2;
    const h = b.y > 0 ? Math.max(3, (b.y / max) * (base - pad.t)) : 0;
    const y = base - h;
    const r = Math.min(4, bw / 2, h);
    if (h > 0) svg += `<path class="b ${tone === "sky" ? "s" : ""}" d="M${x.toFixed(1)} ${base}V${(y + r).toFixed(1)}a${r} ${r} 0 0 1 ${r} ${-r}h${(bw - 2 * r).toFixed(1)}a${r} ${r} 0 0 1 ${r} ${r}V${base}Z" fill="var(--${tone})" ${b.now ? 'opacity=".55"' : ""}/>`;
    if (h > 0 && (i === top || i === bars.length - 1)) svg += `<text class="val" x="${(x + bw / 2).toFixed(1)}" y="${(y - 5).toFixed(1)}" text-anchor="middle">${esc(fmt(b.y))}</text>`;
    if ((bars.length - 1 - i) % every === 0) svg += `<text class="axis" x="${(x + bw / 2).toFixed(1)}" y="${H - 5}" text-anchor="middle">${esc(b.label)}</text>`;
    svg += `<rect class="hit" x="${(pad.l + i * slot).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${H}" data-act="bar-tip" data-id="${id}" data-tip="${esc(b.tip)}"><title>${esc(b.tip)}</title></rect>`;
  });
  return `<div class="bars"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${svg}</svg></div><p class="tip-out" id="tip-${id}"></p>`;
}

// Barres empilées à deux séries (a en orange en bas, b en bleu ciel au-dessus), 2 px d'écart entre segments.
// cols : [{ label, a, b, tip, now? }]. Toucher une colonne affiche son détail dans #tip-<id>.
export function stackChart(cols, { id, label = "", every = 3 } = {}) {
  if (!cols.length) return "";
  const W = 320, H = 120, pad = { l: 2, r: 2, t: 8, b: 20 };
  const max = Math.max(1, ...cols.map((c) => c.a + c.b));
  const slot = (W - pad.l - pad.r) / cols.length;
  const bw = Math.max(4, Math.min(22, slot - 8));
  const base = H - pad.b;
  const unit = (base - pad.t) / max;
  const seg = (x, y0, h, tone, roundTop) => {
    if (h <= 0) return "";
    const r = roundTop ? Math.min(4, bw / 2, h) : 0;
    const y = y0 - h;
    return `<path d="M${x.toFixed(1)} ${y0.toFixed(1)}V${(y + r).toFixed(1)}${r ? `a${r} ${r} 0 0 1 ${r} ${-r}` : ""}h${(bw - 2 * r).toFixed(1)}${r ? `a${r} ${r} 0 0 1 ${r} ${r}` : ""}V${y0.toFixed(1)}Z" fill="var(--${tone})"/>`;
  };
  let svg = "";
  for (let k = 1; k <= max; k++) if (max <= 8) svg += `<line class="grid" x1="0" x2="${W}" y1="${(base - k * unit).toFixed(1)}" y2="${(base - k * unit).toFixed(1)}"/>`;
  svg += `<line class="base" x1="0" x2="${W}" y1="${base + 0.5}" y2="${base + 0.5}"/>`;
  cols.forEach((c, i) => {
    const x = pad.l + i * slot + (slot - bw) / 2;
    const ha = c.a * unit, hb = c.b * unit;
    const gap = ha > 0 && hb > 0 ? 2 : 0;
    svg += `<g ${c.now ? 'opacity=".6"' : ""}>${seg(x, base, ha, "orange", hb <= 0)}${seg(x, base - ha - gap, hb - gap > 0 ? hb - gap : hb, "sky", true)}</g>`;
    if ((cols.length - 1 - i) % every === 0) svg += `<text class="axis" x="${(x + bw / 2).toFixed(1)}" y="${H - 5}" text-anchor="middle">${esc(c.label)}</text>`;
    svg += `<rect class="hit" x="${(pad.l + i * slot).toFixed(1)}" y="0" width="${slot.toFixed(1)}" height="${H}" data-act="bar-tip" data-id="${id}" data-tip="${esc(c.tip)}"><title>${esc(c.tip)}</title></rect>`;
  });
  return `<div class="bars"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${svg}</svg></div><p class="tip-out" id="tip-${id}"></p>`;
}
