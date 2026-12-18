/* ============================================================
 * charts.js — 纯 SVG 图表引擎（无外部依赖）
 * 折线图、柱状图、环形图、水平条形图
 * ============================================================ */
(function (global) {
  'use strict';

  const C = {
    blue: '#3b6ef6', cyan: '#16a6a0', green: '#1fae7a', amber: '#e8a33d',
    red: '#e15b64', purple: '#8b6cf0', slate: '#94a3b8', grid: '#eef1f6'
  };
  const palette = [C.blue, C.cyan, C.green, C.amber, C.purple, C.red, C.slate];
  const money = n => '¥' + Number(n || 0).toLocaleString('zh-CN');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function niceMax(v) {
    if (v <= 0) return 10;
    const exp = Math.floor(Math.log10(v));
    const base = Math.pow(10, exp);
    const n = v / base;
    let m;
    if (n <= 1) m = 1; else if (n <= 2) m = 2; else if (n <= 5) m = 5; else m = 10;
    return m * base;
  }

  /* 折线图：series = [{name, data:[...], color}]，labels = [...] */
  function line(container, labels, series, opts) {
    opts = opts || {};
    const W = opts.width || 720, H = opts.height || 300;
    const pad = { l: 56, r: 20, t: 20, b: 40 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const all = series.reduce((a, s) => a.concat(s.data), []);
    const max = niceMax(Math.max(1, ...all));
    const n = labels.length;
    const x = i => pad.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
    const y = v => pad.t + ih - (v / max) * ih;
    let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block" preserveAspectRatio="xMidYMid meet">`;
    // 网格 + Y 轴刻度
    const ticks = 4;
    for (let t = 0; t <= ticks; t++) {
      const val = max / ticks * t, yy = y(val);
      svg += `<line x1="${pad.l}" y1="${yy}" x2="${W - pad.r}" y2="${yy}" stroke="${C.grid}" stroke-width="1"/>`;
      svg += `<text x="${pad.l - 8}" y="${yy + 4}" text-anchor="end" font-size="11" fill="#94a3b8">${opts.money ? (val >= 10000 ? (val / 10000).toFixed(val % 10000 ? 1 : 0) + '万' : val) : Math.round(val)}</text>`;
    }
    // X 轴标签
    labels.forEach((lb, i) => {
      if (n > 8 && i % Math.ceil(n / 6) !== 0 && i !== n - 1) return;
      svg += `<text x="${x(i)}" y="${H - 12}" text-anchor="middle" font-size="11" fill="#94a3b8">${esc(lb)}</text>`;
    });
    // 折线
    series.forEach((s, si) => {
      const color = s.color || palette[si % palette.length];
      const pts = s.data.map((v, i) => `${x(i)},${y(v)}`).join(' ');
      if (s.area) {
        svg += `<polygon points="${pad.l},${pad.t + ih} ${pts} ${x(n - 1)},${pad.t + ih}" fill="${color}" opacity="0.08"/>`;
      }
      svg += `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
      s.data.forEach((v, i) => {
        svg += `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="#fff" stroke="${color}" stroke-width="2"><title>${esc(s.name)} ${esc(labels[i])}: ${opts.money ? money(v) : v}</title></circle>`;
      });
    });
    svg += '</svg>';
    // 图例
    if (series.length > 1) {
      svg += '<div class="chart-legend">' + series.map((s, si) =>
        `<span><i style="background:${s.color || palette[si % palette.length]}"></i>${esc(s.name)}</span>`).join('') + '</div>';
    }
    container.innerHTML = svg;
  }

  /* 柱状图：items = [{label, value, color}] */
  function bar(container, items, opts) {
    opts = opts || {};
    const W = opts.width || 720, H = opts.height || 300;
    const pad = { l: 56, r: 20, t: 20, b: 42 };
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const max = niceMax(Math.max(1, ...items.map(d => d.value)));
    const n = items.length || 1;
    const slot = iw / n;
    const bw = Math.min(48, slot * 0.6);
    let svg = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="display:block" preserveAspectRatio="xMidYMid meet">`;
    const ticks = 4;
    for (let t = 0; t <= ticks; t++) {
      const val = max / ticks * t, yy = pad.t + ih - (val / max) * ih;
      svg += `<line x1="${pad.l}" y1="${yy}" x2="${W - pad.r}" y2="${yy}" stroke="${C.grid}" stroke-width="1"/>`;
      svg += `<text x="${pad.l - 8}" y="${yy + 4}" text-anchor="end" font-size="11" fill="#94a3b8">${opts.money ? (val >= 10000 ? (val / 10000).toFixed(val % 10000 ? 1 : 0) + '万' : val) : Math.round(val)}</text>`;
    }
    items.forEach((d, i) => {
      const cx = pad.l + slot * (i + 0.5);
      const h = (d.value / max) * ih;
      const yy = pad.t + ih - h;
      const color = d.color || palette[i % palette.length];
      svg += `<rect x="${cx - bw / 2}" y="${yy}" width="${bw}" height="${Math.max(h, 1)}" rx="5" fill="${color}" opacity="0.9"><title>${esc(d.label)}: ${opts.money ? money(d.value) : d.value}</title></rect>`;
      svg += `<text x="${cx}" y="${H - 22}" text-anchor="middle" font-size="11" fill="#64748b">${esc(d.label.length > 8 ? d.label.slice(0, 8) + '…' : d.label)}</text>`;
      if (opts.showValue) svg += `<text x="${cx}" y="${yy - 5}" text-anchor="middle" font-size="10" fill="#475569">${opts.money ? (d.value >= 10000 ? (d.value / 10000).toFixed(1) + '万' : d.value) : d.value}</text>`;
    });
    svg += '</svg>';
    container.innerHTML = svg;
  }

  /* 环形图：items = [{label, value, color}] */
  function donut(container, items, opts) {
    opts = opts || {};
    const size = opts.size || 240;
    const cx = size / 2, cy = size / 2;
    const R = size / 2 - 10, r = R * 0.62;
    const total = items.reduce((s, d) => s + d.value, 0);
    let svg = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="display:block">`;
    if (total <= 0) {
      svg += `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${C.grid}" stroke-width="${R - r}"/>`;
      svg += `<text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="13" fill="#94a3b8">暂无数据</text></svg>`;
      container.innerHTML = svg;
      return;
    }
    let angle = -Math.PI / 2;
    items.forEach((d, i) => {
      const frac = d.value / total;
      const a2 = angle + frac * Math.PI * 2;
      const color = d.color || palette[i % palette.length];
      const large = frac > 0.5 ? 1 : 0;
      const p = (rad, a) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
      const [x1, y1] = p(R, angle), [x2, y2] = p(R, a2);
      const [x3, y3] = p(r, a2), [x4, y4] = p(r, angle);
      const d_path = `M ${x1} ${y1} A ${R} ${R} 0 ${large} 1 ${x2} ${y2} L ${x3} ${y3} A ${r} ${r} 0 ${large} 0 ${x4} ${y4} Z`;
      svg += `<path d="${d_path}" fill="${color}"><title>${esc(d.label)}: ${d.value} (${(frac * 100).toFixed(1)}%)</title></path>`;
      angle = a2;
    });
    svg += `<text x="${cx}" y="${cy - 2}" text-anchor="middle" font-size="22" font-weight="700" fill="#1e293b">${opts.money ? money(total) : total}</text>`;
    svg += `<text x="${cx}" y="${cy + 18}" text-anchor="middle" font-size="11" fill="#94a3b8">${esc(opts.centerLabel || '合计')}</text>`;
    svg += '</svg>';
    const legend = '<div class="chart-legend vertical">' + items.map((d, i) =>
      `<span><i style="background:${d.color || palette[i % palette.length]}"></i>${esc(d.label)} <b>${opts.money ? money(d.value) : d.value}</b></span>`).join('') + '</div>';
    container.innerHTML = `<div class="donut-wrap">${svg}${legend}</div>`;
  }

  global.Charts = { line, bar, donut, palette, money };
})(window);
