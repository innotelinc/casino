// Shared helpers for Edge Lab.

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

const currency0 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

const currency2 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 2,
  minimumFractionDigits: 2,
});

export function money(value, digits = 0) {
  const v = Number.isFinite(Number(value)) ? Number(value) : 0;
  return digits > 0 ? currency2.format(v) : currency0.format(v);
}

export function signedMoney(value, digits = 0) {
  const v = Number.isFinite(Number(value)) ? Number(value) : 0;
  const formatted = money(Math.abs(v), digits);
  if (v > 0) return `+${formatted}`;
  if (v < 0) return `−${formatted}`;
  return formatted;
}

export function pct(fraction, digits = 2) {
  const v = Number.isFinite(Number(fraction)) ? Number(fraction) : 0;
  return `${(v * 100).toFixed(digits)}%`;
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function comb(n, k) {
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let result = 1;
  for (let i = 1; i <= k; i += 1) {
    result = (result * (n - k + i)) / i;
  }
  return Math.round(result * 1e6) / 1e6;
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function pick(list, rng = Math.random) {
  return list[Math.floor(rng() * list.length)];
}

export function setSignedClass(el, value) {
  el.classList.remove("pos", "neg", "gold");
  if (value > 0.000001) el.classList.add("pos");
  else if (value < -0.000001) el.classList.add("neg");
}

let chartId = 0;

function sampleValues(values, maxPoints = 260) {
  if (values.length <= maxPoints) {
    return values.map((value, index) => ({ value, index }));
  }
  const out = [];
  const step = (values.length - 1) / (maxPoints - 1);
  for (let k = 0; k < maxPoints; k += 1) {
    const index = Math.round(k * step);
    out.push({ value: values[index], index });
  }
  return out;
}

/**
 * Render a responsive inline SVG line chart.
 * series: [{ name, color, values: number[] }]
 */
export function lineChart(series, options = {}) {
  const lines = (series || []).filter((s) => s && Array.isArray(s.values) && s.values.length);
  if (!lines.length) return "";

  chartId += 1;
  const id = `chart-${chartId}`;
  const W = 720;
  const H = options.height || 250;
  const margin = { top: 16, right: 14, bottom: 30, left: 62 };
  const plotW = W - margin.left - margin.right;
  const plotH = H - margin.top - margin.bottom;
  const formatY = options.formatY || ((v) => money(v));
  const baseline = Number.isFinite(options.baseline) ? options.baseline : null;
  const longest = Math.max(...lines.map((s) => s.values.length));

  const allValues = lines.flatMap((s) => s.values).filter(Number.isFinite);
  let min = Math.min(...allValues);
  let max = Math.max(...allValues);
  if (baseline !== null) {
    min = Math.min(min, baseline);
    max = Math.max(max, baseline);
  }
  if (min === max) {
    const bump = Math.max(Math.abs(max) * 0.04, 1);
    min -= bump;
    max += bump;
  }
  const pad = (max - min) * 0.1;
  min -= pad;
  max += pad;
  if (baseline !== null && min > baseline) min = baseline - pad;
  if (baseline !== null && max < baseline) max = baseline + pad;

  const xAt = (index) => margin.left + (longest <= 1 ? plotW / 2 : (index / (longest - 1)) * plotW);
  const yAt = (value) => margin.top + (1 - (value - min) / (max - min)) * plotH;
  const bottomY = margin.top + plotH;

  const parts = [];
  parts.push(
    `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(options.ariaLabel || "Line chart")}" preserveAspectRatio="xMidYMid meet">`,
  );
  parts.push("<defs>");
  lines.forEach((line, index) => {
    const color = line.color || "#e9b949";
    parts.push(
      `<linearGradient id="${id}-fill-${index}" x1="0" y1="0" x2="0" y2="1">` +
        `<stop offset="0%" stop-color="${color}" stop-opacity="0.26"/>` +
        `<stop offset="100%" stop-color="${color}" stop-opacity="0"/>` +
        "</linearGradient>",
    );
  });
  parts.push("</defs>");

  // Horizontal grid and y-axis labels.
  const tickCount = 4;
  for (let t = 0; t <= tickCount; t += 1) {
    const value = min + ((max - min) * t) / tickCount;
    const y = yAt(value);
    parts.push(
      `<line x1="${margin.left}" y1="${y.toFixed(1)}" x2="${W - margin.right}" y2="${y.toFixed(1)}" stroke="rgba(245,238,220,0.08)" stroke-width="1"/>`,
    );
    parts.push(
      `<text x="${margin.left - 9}" y="${(y + 4).toFixed(1)}" fill="#7f9589" font-size="11" font-family="Segoe UI, Arial, sans-serif" text-anchor="end">${escapeHtml(formatY(value))}</text>`,
    );
  }

  if (baseline !== null) {
    const by = yAt(baseline);
    parts.push(
      `<line x1="${margin.left}" y1="${by.toFixed(1)}" x2="${W - margin.right}" y2="${by.toFixed(1)}" stroke="rgba(233,185,73,0.45)" stroke-width="1.2" stroke-dasharray="4 5"/>`,
    );
  }

  // X-axis labels.
  const startLabel = options.xStartLabel || "Start";
  const endLabel = options.xEndLabel || `${Math.max(0, longest - 1)} spins`;
  parts.push(
    `<text x="${margin.left}" y="${H - 7}" fill="#7f9589" font-size="11" font-family="Segoe UI, Arial, sans-serif" text-anchor="start">${escapeHtml(startLabel)}</text>`,
  );
  parts.push(
    `<text x="${W - margin.right}" y="${H - 7}" fill="#7f9589" font-size="11" font-family="Segoe UI, Arial, sans-serif" text-anchor="end">${escapeHtml(endLabel)}</text>`,
  );

  lines.forEach((line, index) => {
    const color = line.color || "#e9b949";
    const points = sampleValues(line.values);
    const coords = points
      .filter((p) => Number.isFinite(p.value))
      .map((p) => ({ x: xAt(p.index), y: yAt(p.value), value: p.value }));

    if (!coords.length) return;

    const linePath = coords
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
      .join(" ");

    if (options.area !== false && index === 0 && coords.length > 1) {
      const areaPath =
        `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${bottomY.toFixed(1)} ` +
        `L${coords[0].x.toFixed(1)},${bottomY.toFixed(1)} Z`;
      parts.push(`<path d="${areaPath}" fill="url(#${id}-fill-${index})"/>`);
    }

    if (coords.length > 1) {
      parts.push(
        `<path d="${linePath}" fill="none" stroke="${color}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }

    const last = coords[coords.length - 1];
    parts.push(
      `<circle cx="${last.x.toFixed(1)}" cy="${last.y.toFixed(1)}" r="4" fill="${color}" stroke="#0b2019" stroke-width="2"/>`,
    );
  });

  parts.push("</svg>");

  let legend = "";
  if (lines.length > 1) {
    legend =
      `<div class="chart-legend">` +
      lines
        .map(
          (line) =>
            `<span><i style="background:${line.color || "#e9b949"}"></i>${escapeHtml(line.name || "")}</span>`,
        )
        .join("") +
      `</div>`;
  }

  return `<div class="chart-wrap">${parts.join("")}${legend}</div>`;
}
