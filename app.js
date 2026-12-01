import { compute, monthLabel, monthKey, monthIndex, normalize, fmt, fmtShort, uid } from './engine.js';
import { importPresupuesto } from './xlsx.js';
import { demoData } from './demo.js';

const KEY = 'billete.v1';
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let data = load();
let tab = location.hash.slice(1) || 'resumen';
let sim = { debtId: '', amount: 0, from: 0, saving: 0, salaryPct: 0, end: '' };
let installEvt = null;

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
  } catch (e) { /* datos corruptos: arrancamos con el ejemplo */ }
  return demoData();
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { toast('No pude guardar en este navegador'); }
}
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600);
}
const S = () => data.settings;
const lab = (i, short = true) => monthLabel(S().startMonth, i, short);
const curIdx = () => {
  const n = new Date(); const k = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
  const i = monthIndex(S().startMonth, k); return i >= 0 && i < S().months ? i : -1;
};
const cls = v => (v < 0 ? 'neg' : 'pos');
const monthOptions = (sel, from = 0, none) => {
  let o = none ? `<option value="">${none}</option>` : '';
  for (let i = from; i < S().months; i++) o += `<option value="${i}" ${String(sel) === String(i) ? 'selected' : ''}>${esc(lab(i, false))}</option>`;
  return o;
};
const parseNum = s => {
  let t = String(s ?? '').trim().replace(/[\s$]/g, '');
  if (t === '') return null;
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); // 1.234,5 estilo es-CO
  else t = t.replace(',', '.');
  const n = Number(t); return isFinite(n) ? n : NaN;
};

// ---------- gráficas ----------
function axisRange(vals) {
  let lo = Math.min(0, ...vals), hi = Math.max(0, ...vals);
  if (hi === lo) hi = lo + 1;
  const pad = (hi - lo) * 0.08; return [lo < 0 ? lo - pad : 0, hi + pad];
}
function frame(W, H, L, R, T, B, lo, hi, labels) {
  const y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
  let g = '';
  [lo < 0 ? lo : null, 0, hi].forEach(v => {
    if (v == null) return;
    g += `<line class="${v === 0 ? 'zero' : 'grid'}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 4}" y="${y(v) + 3}" text-anchor="end">${fmtShort(v)}</text>`;
  });
  const step = Math.ceil(labels.length / 7);
  labels.forEach((t, i) => {
    if (i % step) return;
    const x = L + (W - L - R) * ((i + .5) / labels.length);
    g += `<text x="${x}" y="${H - 6}" text-anchor="middle">${esc(t)}</text>`;
  });
  return { g, y };
}
function barChart(vals, labels) {
  const W = 640, H = 200, L = 44, R = 6, T = 8, B = 22;
  const [lo, hi] = axisRange(vals); const { g, y } = frame(W, H, L, R, T, B, lo, hi, labels);
  const bw = (W - L - R) / vals.length;
  const bars = vals.map((v, i) => {
    const x = L + i * bw + bw * .15, y0 = y(0), y1 = y(v);
    return `<rect class="${v < 0 ? 'bneg' : 'bpos'}" x="${x}" y="${Math.min(y0, y1)}" width="${bw * .7}" height="${Math.max(1, Math.abs(y1 - y0))}" rx="2"><title>${esc(labels[i])}: ${fmt(v)}</title></rect>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Barras por mes">${g}${bars}</svg>`;
}
function lineChart(series, labels) {
  const W = 640, H = 200, L = 44, R = 6, T = 8, B = 22;
  const all = series.flatMap(s => s.values); const [lo, hi] = axisRange(all);
  const { g, y } = frame(W, H, L, R, T, B, lo, hi, labels);
  const x = i => L + (W - L - R) * ((i + .5) / labels.length);
  const paths = series.map(s => `<polyline fill="none" stroke="${s.color}" stroke-width="2.5" stroke-linejoin="round" ${s.dash ? 'stroke-dasharray="5 4"' : ''} points="${s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/>`).join('');
  const legend = series.map(s => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Líneas por mes">${g}${paths}</svg><div class="legend">${legend}</div>`;
}

// ---------- vistas ----------
function viewResumen(res) {
  const { months, summary: s } = res; const c = curIdx();
  const labels = months.map(m => lab(m.i));
  const alerts = buildAlerts(res);
  const lm = months[Math.max(0, c)];
  return `
  ${data.demo ? `<div class="banner"><b>Estás viendo datos de ejemplo.</b> Ve a <button class="link" data-go="ajustes">Ajustes</button> e importa tu Excel; se queda solo en este dispositivo.</div>` : ''}
  <div class="grid">
    <div class="kpi"><div class="l">Ahorro al final</div><div class="v">${fmtShort(s.savingsEnd)}</div><div class="s">hoy ${fmtShort(S().savingsStart)}</div></div>
    <div class="kpi"><div class="l">Deuda al final</div><div class="v">${fmtShort(s.debtEnd)}</div><div class="s">al inicio ${fmtShort(s.debtStart)}</div></div>
    <div class="kpi"><div class="l">Libre por mes (prom.)</div><div class="v ${cls(s.avgFinal)}">${fmtShort(s.avgFinal)}</div><div class="s">después de ahorrar</div></div>
    <div class="kpi"><div class="l">Meses en rojo</div><div class="v ${s.negative.length ? 'neg' : 'pos'}">${s.negative.length}</div><div class="s">de ${S().months}</div></div>
  </div>
  <section class="card"><h2>Libre cada mes (FINAL)</h2>${barChart(months.map(m => m.final), labels)}</section>
  <section class="card"><h2>Ahorro y deuda</h2>${lineChart([
    { name: 'Ahorro', color: 'var(--c1)', values: months.map(m => m.savings) },
    { name: 'Deuda', color: 'var(--c2)', values: months.map(m => m.debtTotal) }], labels)}</section>
  <section class="card"><h2>Para revisar</h2>${alerts || '<div class="muted">Todo en orden.</div>'}</section>
  <section class="card"><h2>Si se acaba el contrato en ${esc(lab(lm.i, false))}</h2>
    <div class="v" style="font-size:1.4rem;font-weight:700">${fmt(lm.liquidacion)}</div>
    <details><summary>Ver desglose</summary><table class="mini">
      <tr><td>Intereses de cesantías</td><td>${fmt(lm.cesInt)}</td></tr><tr><td>Cesantías acumuladas</td><td>${fmt(lm.ces)}</td></tr>
      <tr><td>Vacaciones</td><td>${fmt(lm.vac)}</td></tr><tr><td>Prima</td><td>${fmt(lm.pri)}</td></tr>
      <tr><td>Vacaciones vencidas</td><td>${fmt(data.benefits.vacVencidas)}</td></tr></table></details>
  </section>`;
}

function buildAlerts(res) {
  const { months, summary: s } = res; const out = []; const A = (icon, html) => out.push(`<div class="alert"><span>${icon}</span><div>${html}</div></div>`);
  if (s.negative.length) {
    const first = s.negative.slice(0, 4).map(i => `${lab(i)} (<span class="neg">${fmt(months[i].final)}</span>)`).join(', ');
    A('⚠️', `<b>${s.negative.length} ${s.negative.length > 1 ? 'meses quedan' : 'mes queda'} en rojo:</b> ${first}${s.negative.length > 4 ? ` y ${s.negative.length - 4} más` : ''}.`);
  }
  if (s.tight.length) A('🟡', `<b>${s.tight.length} meses muy ajustados</b> (te sobra menos del 5% del ingreso): ${s.tight.slice(0, 4).map(i => lab(i)).join(', ')}${s.tight.length > 4 ? '…' : ''}.`);
  for (const d of data.debts) {
    const line = data.lines.find(l => l.id === d.lineId);
    const pays = line && months.some(m => (line.source ? 1 : (line.values[m.i] || 0)) > 0);
    if (!pays) { A('🔗', `<b>${esc(d.name)}</b> no tiene abonos registrados, así que la deuda no baja. Asócia una línea de gasto en <button class="link" data-go="deudas">Deudas</button>.`); continue; }
    const p = s.payoff[d.id];
    if (p != null) A('✅', `<b>${esc(d.name)}</b> queda pagada en ${esc(lab(p, false))}.`);
    else A('📉', `<b>${esc(d.name)}</b>: al final del horizonte aún quedan ${fmtShort(months[months.length - 1].debts[d.id])}.`);
  }
  return out.join('');
}

function viewPresupuesto(res) {
  const { months } = res; const c = curIdx(); const n = S().months;
  const head = `<tr><th>Cifras en miles</th>${months.map(m => `<th class="${m.i === c ? 'cur' : ''}">${esc(lab(m.i))}</th>`).join('')}</tr>`;
  const sal = `<tr><td>Sueldo neto</td>${months.map(m => `<td class="ro ${m.i === c ? 'cur' : ''}" data-ro="salary">${fmt(m.salary)}</td>`).join('')}</tr>`;
  const group = (title, kind, key, totalKey, totalLabel) => {
    const ls = data.lines.filter(l => l.kind === kind);
    const rows = ls.map(l => `<tr><td><button class="rn" data-line="${l.id}">${esc(l.name)}</button></td>${months.map(m => {
      const v = m[key].find(x => x.id === l.id)?.v; const ro = !!l.source;
      return `<td class="${ro ? 'ro' : 'edit'} ${m.i === c ? 'cur' : ''}" ${ro ? `data-ro="${l.source}"` : `data-cell="${l.id}:${m.i}"`}>${v ? fmt(v) : '·'}</td>`;
    }).join('')}</tr>`).join('');
    return `<tr class="sec"><td colspan="${n + 1}">${title} <button class="link" data-add="${kind}">+ línea</button></td></tr>${rows}
      <tr class="tot"><td>${totalLabel}</td>${months.map(m => `<td class="${m.i === c ? 'cur' : ''}">${fmt(m[totalKey])}</td>`).join('')}</tr>`;
  };
  const fin = `<tr class="fin"><td>FINAL (libre)</td>${months.map(m => `<td class="${m.final < 0 ? 'bad' : ''} ${m.i === c ? 'cur' : ''}">${fmt(m.final)}</td>`).join('')}</tr>
    <tr><td>Ahorro acumulado</td>${months.map(m => `<td class="ro">${fmt(m.savings)}</td>`).join('')}</tr>`;
  return `<p class="muted">Toca un valor para editarlo (puedes aplicarlo a varios meses). Las cifras son en miles de pesos: $1.000 = $1.000.000.</p>
  <div class="gridwrap"><table class="bud"><thead>${head}</thead><tbody>
    <tr class="sec"><td colspan="${n + 1}">Ingresos</td></tr>${sal}
    ${group('Otros ingresos', 'income', 'income', 'incomeTotal', 'Total ingresos')}
    ${group('Gastos', 'expense', 'expense', 'expenseTotal', 'Total gastos')}
    ${group('Ahorro', 'saving', 'saving', 'savingTotal', 'Total ahorro')}
    ${fin}</tbody></table></div>`;
}

function viewDeudas(res) {
  const { months, summary: s } = res;
  const cards = data.debts.map(d => {
    const line = data.lines.find(l => l.id === d.lineId);
    const last = months[months.length - 1].debts[d.id];
    const paid = d.initial - Math.max(0, last); const pct = d.initial > 0 ? Math.min(100, Math.max(0, paid / d.initial * 100)) : 0;
    const p = s.payoff[d.id];
    const total = months.reduce((a, m) => a + (line ? (line.source ? 1 : (line.values[m.i] || 0)) : 0), 0);
    return `<section class="card"><div class="row"><h2 class="grow" style="margin:0">${esc(d.name)}</h2><button class="link" data-debt="${d.id}">Editar</button></div>
      <div class="muted">Inicial ${fmt(d.initial)} · abono en: ${line ? esc(line.name) : '<span class="warn">sin línea asociada</span>'}</div>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div class="row"><span><b>${fmt(Math.max(0, last))}</b> <span class="muted">restan al final</span></span><span class="pill">${p != null ? 'Pagada en ' + esc(lab(p, false)) : (total > 0 ? 'No se termina en el horizonte' : 'Sin abonos')}</span></div>
      ${last < 0 ? `<div class="warn">Abonas ${fmt(-last)} de más de lo que debes.</div>` : ''}</section>`;
  }).join('');
  return `${cards || '<div class="card muted">Aún no tienes deudas registradas.</div>'}<button class="primary" data-debt="new">+ Agregar deuda</button>
  <p class="muted">Cada deuda se descuenta con los abonos de la línea de gastos que le asocies (por ejemplo "Tarjeta"). Edita los abonos en Presupuesto.</p>`;
}

function viewSimular() {
  const debtOpts = data.debts.map(d => `<option value="${d.id}" ${sim.debtId === d.id ? 'selected' : ''}>${esc(d.name)}</option>`).join('');
  return `<p class="muted">Prueba cambios sin tocar tus datos y compara contra el plan actual.</p>
  <section class="card"><h2>Abono extra a una deuda</h2>
    <label class="f">Deuda</label><select data-sim="debtId"><option value="">— ninguna —</option>${debtOpts}</select>
    <div class="row"><div class="grow"><label class="f">Extra por mes (miles)</label><input data-sim="amount" inputmode="decimal" value="${sim.amount || ''}" placeholder="0"></div>
    <div class="grow"><label class="f">Desde</label><select data-sim="from">${monthOptions(sim.from)}</select></div></div></section>
  <section class="card"><h2>Otros cambios</h2>
    <div class="row"><div class="grow"><label class="f">Ahorro extra por mes (miles)</label><input data-sim="saving" inputmode="decimal" value="${sim.saving || ''}" placeholder="0"></div>
    <div class="grow"><label class="f">Cambio de sueldo (%)</label><input data-sim="salaryPct" inputmode="decimal" value="${sim.salaryPct || ''}" placeholder="0"></div></div>
    <label class="f">¿Y si se acaba el contrato en…?</label><select data-sim="end">${monthOptions(sim.end, 1, 'No se acaba')}</select></section>
  <section class="card" id="simres"></section>`;
}
function simScenario() {
  return {
    extraDebt: sim.debtId && sim.amount ? { debtId: sim.debtId, amount: sim.amount, from: Number(sim.from) || 0 } : null,
    extraSaving: sim.saving || 0, extraSavingFrom: 0, salaryPct: sim.salaryPct || 0,
    endContract: sim.end === '' ? null : Number(sim.end),
  };
}
function renderSimResult() {
  const el = $('#simres'); if (!el) return;
  const base = compute(data), alt = compute(data, simScenario());
  const row = (l, a, b, f, goodUp = true) => {
    const d = b - a; const good = goodUp ? d > 0 : d < 0;
    return `<tr><td>${l}</td><td>${f(a)}</td><td>${f(b)}</td><td class="${Math.abs(d) < .5 ? '' : good ? 'pos' : 'neg'}">${Math.abs(d) < .5 ? '—' : (d > 0 ? '+' : '') + f(d)}</td></tr>`;
  };
  const pay = data.debts.map(d => {
    const a = base.summary.payoff[d.id], b = alt.summary.payoff[d.id];
    const t = i => (i == null ? 'No termina' : lab(i));
    return `<tr><td>${esc(d.name)} se paga</td><td>${t(a)}</td><td>${t(b)}</td><td>${a === b ? '—' : (a == null ? 'antes' : b == null ? 'después' : (b < a ? `${a - b} m antes` : `${b - a} m después`))}</td></tr>`;
  }).join('');
  el.innerHTML = `<h2>Plan actual vs. escenario</h2><div style="overflow:auto"><table class="mini"><tr><td></td><td><b>Hoy</b></td><td><b>Escenario</b></td><td><b>Dif.</b></td></tr>
    ${row('Ahorro final', base.summary.savingsEnd, alt.summary.savingsEnd, fmtShort)}
    ${row('Deuda final', base.summary.debtEnd, alt.summary.debtEnd, fmtShort, false)}
    ${row('Libre prom./mes', base.summary.avgFinal, alt.summary.avgFinal, fmtShort)}
    ${row('Meses en rojo', base.summary.negative.length, alt.summary.negative.length, v => String(Math.round(v)), false)}
    ${pay}</table></div>
    ${lineChart([{ name: 'Ahorro hoy', color: 'var(--c1)', values: base.months.map(m => m.savings), dash: true }, { name: 'Ahorro escenario', color: 'var(--c3)', values: alt.months.map(m => m.savings) }], base.months.map(m => lab(m.i)))}`;
}

function viewAjustes() {
  const s = S(); const b = data.benefits;
  const fld = (label, path, val, type = 'number') => `<label class="f">${label}</label><input data-path="${path}" data-type="${type}" ${type === 'month' ? 'type="month"' : 'inputmode="decimal"'} value="${esc(val)}">`;
  const list = k => data.lists[k].map((x, i) => `<div class="row"><input class="grow" data-list="${k}:${i}:name" value="${esc(x.name)}" aria-label="Nombre"><input style="width:96px" inputmode="decimal" data-list="${k}:${i}:amount" value="${x.amount || ''}" placeholder="0" aria-label="Monto"><button class="danger" data-dellist="${k}:${i}" aria-label="Quitar">✕</button></div>`).join('') +
    `<button class="link" data-addlist="${k}">+ agregar</button>`;
  const raises = data.raises.map((r, i) => `<div class="row"><input type="month" class="grow" data-raise="${i}:month" value="${esc(r.month)}"><input style="width:110px" inputmode="decimal" data-raise="${i}:base" value="${r.base ?? ''}" placeholder="Nuevo base"><button class="danger" data-delraise="${i}">✕</button></div>`).join('');
  return `
  <section class="card"><h2>Sueldo y horizonte</h2>
    ${fld('Sueldo base mensual (miles)', 'settings.baseSalary', s.baseSalary)}
    ${fld('Descuentos de nómina (%)', 'settings.deductionPct', s.deductionPct)}
    ${fld('Primer mes', 'settings.startMonth', s.startMonth, 'month')}
    ${fld('Cantidad de meses', 'settings.months', s.months)}
    ${fld('Ahorro inicial (miles)', 'settings.savingsStart', s.savingsStart)}
    <label class="f">Aumentos de sueldo (desde el mes indicado)</label>${raises}<button class="link" data-addraise>+ agregar aumento</button></section>
  <section class="card"><h2>Prestaciones (saldos iniciales)</h2>
    ${fld('Cesantías acumuladas', 'benefits.cesantias', b.cesantias)}${fld('Vacaciones', 'benefits.vacaciones', b.vacaciones)}
    ${fld('Prima', 'benefits.prima', b.prima)}${fld('Vacaciones vencidas', 'benefits.vacVencidas', b.vacVencidas)}
    ${fld('Interés de cesantías (%)', 'settings.cesInterestPct', s.cesInterestPct)}</section>
  <section class="card"><h2>Suscripciones (mensual)</h2>${list('subs')}</section>
  <section class="card"><h2>Servicios (mensual)</h2>${list('services')}</section>
  <section class="card"><h2>Datos</h2><p class="muted">Todo se guarda solo en este dispositivo.</p>
    <label class="f">Importar tu Excel de presupuesto (.xlsx)</label><input type="file" id="xl" accept=".xlsx">
    <div class="row" style="margin-top:12px"><button data-act="export">Exportar copia (.json)</button><button data-act="importjson">Importar copia</button></div>
    <input type="file" id="js" accept="application/json,.json" hidden>
    <div class="row" style="margin-top:12px"><button data-act="demo">Cargar datos de ejemplo</button><button class="danger" data-act="wipe">Borrar todo</button></div>
    ${installEvt ? '<div style="margin-top:12px"><button class="primary" data-act="install">Instalar la app</button></div>' : '<p class="muted">Para instalarla: en Chrome menú ⋮ → "Instalar app"; en iPhone Safari → Compartir → "Añadir a pantalla de inicio".</p>'}</section>`;
}

// ---------- render ----------
function render() {
  const res = compute(data);
  $('#sub').textContent = `${lab(0, false)} → ${lab(S().months - 1, false)} · miles de $`;
  document.querySelectorAll('#tabs button').forEach(b => { if (b.dataset.tab === tab) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const v = $('#view'); const scroll = window.scrollY;
  const views = { resumen: () => viewResumen(res), presupuesto: () => viewPresupuesto(res), deudas: () => viewDeudas(res), simular: viewSimular, ajustes: viewAjustes };
  if (!views[tab]) tab = 'resumen';
  v.innerHTML = views[tab]();
  if (tab === 'simular') renderSimResult();
  window.scrollTo(0, scroll);
}
function go(t) { tab = t; history.replaceState(null, '', '#' + t); render(); window.scrollTo(0, 0); }
function commit(msg) { data.demo = false; save(); render(); if (msg) toast(msg); }

// ---------- diálogos ----------
const dlg = $('#dlg');
function openDlg(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); }
function closeDlg() { if (dlg.open) dlg.close(); }

function openCell(lineId, i) {
  const l = data.lines.find(x => x.id === lineId); const cur = l.values[i];
  openDlg(`<h3>${esc(l.name)}</h3><div class="muted">${esc(lab(i, false))}</div>
    <label class="f">Monto (miles de pesos)</label><input id="cv" inputmode="decimal" value="${cur ?? ''}" placeholder="vacío = sin valor">
    <div class="radio"><label><input type="radio" name="m" value="one" checked> Solo este mes</label></div>
    <div class="radio"><label><input type="radio" name="m" value="from"> Este mes y todos los siguientes</label></div>
    <div class="radio"><label><input type="radio" name="m" value="until"> Hasta</label> <select id="cu" style="flex:1">${monthOptions(Math.min(S().months - 1, i + 5), i)}</select></div>
    <div class="row" style="margin-top:12px;justify-content:flex-end"><button id="cx">Cancelar</button><button class="primary" id="cs">Guardar</button></div>`);
  $('#cx').onclick = closeDlg;
  setTimeout(() => $('#cv').select(), 50);
  $('#cs').onclick = () => {
    const v = parseNum($('#cv').value); if (Number.isNaN(v)) { toast('Escribe un número'); return; }
    const mode = dlg.querySelector('input[name=m]:checked').value;
    const to = mode === 'one' ? i : mode === 'from' ? S().months - 1 : Number($('#cu').value);
    for (let k = i; k <= to; k++) l.values[k] = v;
    closeDlg(); commit();
  };
}
function openLine(id) {
  const l = data.lines.find(x => x.id === id);
  openDlg(`<h3>Editar línea</h3><label class="f">Nombre</label><input id="ln" value="${esc(l.name)}">
    <label class="f">Tipo</label><select id="lk"><option value="income" ${l.kind === 'income' ? 'selected' : ''}>Ingreso</option><option value="expense" ${l.kind === 'expense' ? 'selected' : ''}>Gasto</option><option value="saving" ${l.kind === 'saving' ? 'selected' : ''}>Ahorro</option></select>
    ${l.source ? `<p class="muted">Se calcula con la lista de ${l.source === 'subs' ? 'suscripciones' : 'servicios'} (en Ajustes).</p>` : ''}
    <div class="row" style="margin-top:12px"><button class="danger" id="ld">Eliminar</button><span class="grow"></span><button id="cx">Cancelar</button><button class="primary" id="cs">Guardar</button></div>`);
  $('#cx').onclick = closeDlg;
  $('#cs').onclick = () => { l.name = $('#ln').value.trim() || l.name; l.kind = $('#lk').value; closeDlg(); commit(); };
  $('#ld').onclick = () => {
    if (!confirm(`¿Eliminar "${l.name}"?`)) return;
    data.lines = data.lines.filter(x => x.id !== id); data.debts.forEach(d => { if (d.lineId === id) d.lineId = null; }); closeDlg(); commit('Línea eliminada');
  };
}
function openAddLine(kind) {
  const t = { income: 'ingreso', expense: 'gasto', saving: 'ahorro' }[kind];
  openDlg(`<h3>Nueva línea de ${t}</h3><label class="f">Nombre</label><input id="ln" placeholder="Ej. Gimnasio"><label class="f">Monto mensual (opcional, miles)</label><input id="lv" inputmode="decimal" placeholder="0">
    <div class="row" style="margin-top:12px;justify-content:flex-end"><button id="cx">Cancelar</button><button class="primary" id="cs">Agregar</button></div>`);
  $('#cx').onclick = closeDlg; setTimeout(() => $('#ln').focus(), 50);
  $('#cs').onclick = () => {
    const name = $('#ln').value.trim(); if (!name) { toast('Ponle un nombre'); return; }
    const v = parseNum($('#lv').value);
    data.lines.push({ id: uid(), name, kind, source: null, values: Array.from({ length: S().months }, () => (v && !Number.isNaN(v) ? v : null)) });
    closeDlg(); commit();
  };
}
function openDebt(id) {
  const d = id === 'new' ? { id: uid(), name: '', initial: 0, lineId: null } : data.debts.find(x => x.id === id);
  const opts = data.lines.filter(l => l.kind === 'expense').map(l => `<option value="${l.id}" ${d.lineId === l.id ? 'selected' : ''}>${esc(l.name)}</option>`).join('');
  openDlg(`<h3>${id === 'new' ? 'Nueva deuda' : 'Editar deuda'}</h3><label class="f">Nombre</label><input id="dn" value="${esc(d.name)}">
    <label class="f">Saldo inicial (miles)</label><input id="di" inputmode="decimal" value="${d.initial || ''}">
    <label class="f">Línea de gasto con los abonos</label><select id="dl"><option value="">— ninguna —</option>${opts}</select>
    <div class="row" style="margin-top:12px">${id === 'new' ? '' : '<button class="danger" id="dd">Eliminar</button>'}<span class="grow"></span><button id="cx">Cancelar</button><button class="primary" id="cs">Guardar</button></div>`);
  $('#cx').onclick = closeDlg;
  $('#cs').onclick = () => {
    const ini = parseNum($('#di').value); if (Number.isNaN(ini)) { toast('Saldo inválido'); return; }
    d.name = $('#dn').value.trim() || 'Deuda'; d.initial = ini || 0; d.lineId = $('#dl').value || null;
    if (id === 'new') data.debts.push(d); closeDlg(); commit();
  };
  const dd = $('#dd'); if (dd) dd.onclick = () => { if (confirm(`¿Eliminar "${d.name}"?`)) { data.debts = data.debts.filter(x => x.id !== id); closeDlg(); commit(); } };
}

// ---------- eventos ----------
document.addEventListener('click', e => {
  const t = e.target.closest('button,td,[data-tab]'); if (!t) return;
  if (t.dataset.tab) return go(t.dataset.tab);
  if (t.dataset.go) return go(t.dataset.go);
  if (t.dataset.cell) { const [id, i] = t.dataset.cell.split(':'); return openCell(id, Number(i)); }
  if (t.dataset.ro) return toast(t.dataset.ro === 'salary' ? 'El sueldo se calcula con Ajustes' : 'Se calcula con la lista en Ajustes');
  if (t.dataset.line) return openLine(t.dataset.line);
  if (t.dataset.add) return openAddLine(t.dataset.add);
  if (t.dataset.debt) return openDebt(t.dataset.debt);
  if (t.dataset.addlist) { data.lists[t.dataset.addlist].push({ name: '', amount: 0 }); return commit(); }
  if (t.dataset.dellist) { const [k, i] = t.dataset.dellist.split(':'); data.lists[k].splice(Number(i), 1); return commit(); }
  if (t.dataset.addraise !== undefined) { data.raises.push({ month: monthKey(S().startMonth, Math.min(12, S().months - 1)), base: S().baseSalary }); return commit(); }
  if (t.dataset.delraise) { data.raises.splice(Number(t.dataset.delraise), 1); return commit(); }
  if (t.dataset.act) return act(t.dataset.act);
});

function setPath(path, val) { const [a, b] = path.split('.'); data[a][b] = val; }
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.id === 'xl' && el.files[0]) return importXlsx(el.files[0]);
  if (el.id === 'js' && el.files[0]) return importJson(el.files[0]);
  if (el.dataset.path) {
    let v = el.value;
    if (el.dataset.type === 'month') { if (!v) return; }
    else { v = parseNum(v); if (Number.isNaN(v)) return toast('Número inválido'); v = v ?? 0; }
    setPath(el.dataset.path, v);
    if (el.dataset.path === 'settings.months') { v = Math.max(1, Math.min(60, Math.round(v))); data.settings.months = v; normalize(data); sim.from = 0; sim.end = ''; }
    return commit();
  }
  if (el.dataset.list) { const [k, i, f] = el.dataset.list.split(':'); data.lists[k][i][f] = f === 'amount' ? (parseNum(el.value) || 0) : el.value; return commit(); }
  if (el.dataset.raise) { const [i, f] = el.dataset.raise.split(':'); data.raises[i][f] = f === 'base' ? parseNum(el.value) : el.value; return commit(); }
});
document.addEventListener('input', e => {
  const el = e.target; if (!el.dataset.sim) return;
  const k = el.dataset.sim;
  sim[k] = ['amount', 'saving', 'salaryPct'].includes(k) ? (parseNum(el.value) || 0) : el.value;
  renderSimResult();
});

function download(name, text, type = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
async function importXlsx(file) {
  try {
    const { data: d, report } = await importPresupuesto(await file.arrayBuffer());
    if (!confirm(`Voy a reemplazar tus datos con la hoja "${report.sheetName}": ${report.months} meses desde ${report.startMonth}, ${report.lines} líneas y ${report.debts} deudas. ¿Continuar?`)) { $('#xl').value = ''; return; }
    data = d; data.demo = false; sim = { debtId: '', amount: 0, from: 0, saving: 0, salaryPct: 0, end: '' };
    save(); go('resumen'); toast('Excel importado. Revisa el primer mes en Ajustes.');
  } catch (err) { toast('No pude leer el Excel: ' + err.message); }
}
async function importJson(file) {
  try {
    const d = JSON.parse(await file.text()); if (!d.settings || !d.lines) throw new Error('formato no reconocido');
    if (!confirm('¿Reemplazar tus datos actuales con esta copia?')) return;
    data = normalize(d); save(); go('resumen'); toast('Copia importada');
  } catch (err) { toast('No pude importar: ' + err.message); }
}
async function act(a) {
  if (a === 'export') return download(`billete-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(data, null, 1));
  if (a === 'importjson') return $('#js').click();
  if (a === 'demo') { if (confirm('¿Reemplazar tus datos con los de ejemplo?')) { data = demoData(); save(); go('resumen'); } return; }
  if (a === 'wipe') { if (confirm('Esto borra todos tus datos de este dispositivo. ¿Seguro?')) { localStorage.removeItem(KEY); data = demoData(); go('resumen'); toast('Datos borrados'); } return; }
  if (a === 'install' && installEvt) { installEvt.prompt(); installEvt = null; render(); }
}

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (tab === 'ajustes') render(); });
window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (t && t !== tab) { tab = t; render(); } });
dlg.addEventListener('click', e => { if (e.target === dlg) closeDlg(); });

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
