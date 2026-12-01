// Motor de cálculo de Billete. Funciones puras, sin DOM. Cifras en miles de pesos.

export const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];

export function monthKey(startMonth, i) {
  const [y, m] = startMonth.split('-').map(Number);
  const t = (y * 12 + (m - 1)) + i;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}
export function monthLabel(startMonth, i, short = false) {
  const [y, m] = monthKey(startMonth, i).split('-').map(Number);
  const n = MESES[m - 1];
  return short ? `${n.slice(0, 3)} ${String(y).slice(2)}` : `${n} ${y}`;
}
export function monthIndex(startMonth, key) {
  const [y0, m0] = startMonth.split('-').map(Number);
  const [y, m] = key.split('-').map(Number);
  return (y * 12 + m) - (y0 * 12 + m0);
}

export function normalize(data) {
  const n = data.settings.months;
  for (const l of data.lines) {
    l.values = Array.from({ length: n }, (_, i) => (l.values && l.values[i] != null ? l.values[i] : null));
  }
  data.raises ||= [];
  data.debts ||= [];
  data.lists ||= { subs: [], services: [] };
  data.benefits ||= { cesantias: 0, vacaciones: 0, prima: 0, vacVencidas: 0 };
  return data;
}

const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);

/**
 * scenario (opcional):
 *  { extraDebt:{debtId, amount, from}, extraSaving, endContract (índice de mes | null), salaryPct }
 */
export function compute(data, scenario = {}) {
  const S = data.settings;
  const n = S.months;
  const sc = scenario || {};
  const listSum = k => (data.lists[k] || []).reduce((a, x) => a + num(x.amount), 0);

  // Salario base por mes (con aumentos)
  const raises = [...data.raises].filter(r => r.month && r.base != null)
    .sort((a, b) => a.month.localeCompare(b.month));
  const baseAt = i => {
    let b = S.baseSalary;
    const k = monthKey(S.startMonth, i);
    for (const r of raises) if (r.month <= k) b = r.base;
    return b * (1 + (sc.salaryPct || 0) / 100);
  };

  const months = [];
  let savings = S.savingsStart;
  let ces = data.benefits.cesantias, vac = data.benefits.vacaciones, pri = data.benefits.prima;
  const paid = Object.fromEntries(data.debts.map(d => [d.id, 0]));
  const end = sc.endContract != null ? sc.endContract : null;

  for (let i = 0; i < n; i++) {
    const active = end == null || i < end;
    const base = active ? baseAt(i) : 0;
    const salary = base * (1 - S.deductionPct / 100);

    // Prestaciones (mismo criterio del Excel: mes 0 es el saldo inicial)
    if (i > 0 && active) {
      const b = baseAt(i);
      ces += b / 12; vac += b / 24; pri += b / 12;
    }
    const cesInt = ces * S.cesInterestPct / 100;
    const liquidacion = cesInt + ces + vac + pri + num(data.benefits.vacVencidas);

    const income = [], expense = [], saving = [];
    for (const l of data.lines) {
      let v = l.source ? listSum(l.source) : num(l.values[i]);
      if (l.kind === 'income') income.push({ id: l.id, name: l.name, v });
      else if (l.kind === 'saving') saving.push({ id: l.id, name: l.name, v });
      else expense.push({ id: l.id, name: l.name, v });
    }
    // Escenario: abono extra a deuda y ahorro extra
    let extraDebt = 0;
    if (sc.extraDebt && sc.extraDebt.amount && i >= (sc.extraDebt.from || 0)) extraDebt = sc.extraDebt.amount;
    if (extraDebt) expense.push({ id: '_extra', name: 'Abono extra (escenario)', v: extraDebt });
    if (sc.extraSaving && i >= (sc.extraSavingFrom || 0)) saving.push({ id: '_xs', name: 'Ahorro extra (escenario)', v: sc.extraSaving });
    if (end != null && i === end) income.push({ id: '_liq', name: 'Liquidación (escenario)', v: liquidacion });

    const incomeTotal = (active ? salary : 0) + income.reduce((a, x) => a + x.v, 0);
    const expenseTotal = expense.reduce((a, x) => a + x.v, 0);
    const savingTotal = saving.reduce((a, x) => a + x.v, 0);
    const final = incomeTotal - expenseTotal - savingTotal;
    savings += savingTotal;

    const debts = {};
    for (const d of data.debts) {
      let p = 0;
      const line = data.lines.find(l => l.id === d.lineId);
      if (line) p += line.source ? listSum(line.source) : num(line.values[i]);
      if (sc.extraDebt && sc.extraDebt.debtId === d.id) p += extraDebt;
      paid[d.id] += p;
      debts[d.id] = d.initial - paid[d.id];
    }
    const debtTotal = data.debts.reduce((a, d) => a + Math.max(0, debts[d.id]), 0);

    months.push({ i, salary, base, income, expense, saving, incomeTotal, expenseTotal, savingTotal,
      final, savings, debts, debtTotal, cesInt, ces, vac, pri, liquidacion });
  }

  const summary = summarize(data, months);
  return { months, summary };
}

export function summarize(data, months) {
  const S = data.settings;
  const negative = months.filter(m => m.final < 0).map(m => m.i);
  const tight = months.filter(m => m.final >= 0 && m.final < 0.05 * Math.max(1, m.incomeTotal)).map(m => m.i);
  const payoff = {};
  for (const d of data.debts) {
    const idx = months.findIndex(m => m.debts[d.id] <= 0);
    payoff[d.id] = idx >= 0 ? idx : null;
  }
  const last = months[months.length - 1];
  const avgFinal = months.reduce((a, m) => a + m.final, 0) / Math.max(1, months.length);
  return {
    negative, tight, payoff,
    savingsEnd: last ? last.savings : S.savingsStart,
    debtStart: data.debts.reduce((a, d) => a + d.initial, 0),
    debtEnd: last ? last.debtTotal : 0,
    avgFinal,
    totalFinal: months.reduce((a, m) => a + m.final, 0),
  };
}

export const fmt = v => {
  if (v == null || !isFinite(v)) return '';
  const r = Math.round(v);
  const s = Math.abs(r).toLocaleString('es-CO');
  return (r < 0 ? '-$' : '$') + s;
};
export const fmtShort = v => {
  if (v == null || !isFinite(v)) return '';
  const a = Math.abs(v);
  // las cifras están en miles de pesos: 1.000 = 1 millón
  if (a >= 1000) return (v < 0 ? '-' : '') + (a / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 }) + ' M';
  return (v < 0 ? '-' : '') + Math.round(a).toLocaleString('es-CO') + ' k';
};

export function uid() { return Math.random().toString(36).slice(2, 9); }
