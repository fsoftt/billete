// Datos de ejemplo (ficticios). Los datos reales se cargan en el dispositivo, nunca viven en el repo.
import { normalize, uid } from './engine.js';

export function demoData(now = new Date()) {
  const startMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const n = 24;
  const fill = (v, from = 0, to = n - 1) => Array.from({ length: n }, (_, i) => (i >= from && i <= to ? v : null));
  const tarjeta = uid(), prestamo = uid();
  const lines = [
    { id: uid(), name: 'Prima', kind: 'income', source: null, values: Object.assign(fill(null), { 6: 2500, 12: 2500, 18: 2500 }) },
    { id: uid(), name: 'Ingreso extra', kind: 'income', source: null, values: fill(400, 0, 11) },
    { id: uid(), name: 'Arriendo', kind: 'expense', source: null, values: fill(1500) },
    { id: uid(), name: 'Mercado', kind: 'expense', source: null, values: fill(900) },
    { id: uid(), name: 'Suscripciones', kind: 'expense', source: 'subs', values: [] },
    { id: uid(), name: 'Servicios', kind: 'expense', source: 'services', values: [] },
    { id: tarjeta, name: 'Tarjeta', kind: 'expense', source: null, values: fill(700, 0, 11) },
    { id: prestamo, name: 'Préstamo familiar', kind: 'expense', source: null, values: fill(500, 0, 19) },
    { id: uid(), name: 'Ahorros', kind: 'saving', source: null, values: fill(600) },
  ];
  const lineOf = id => lines.find(l => l.id === id).id;
  return normalize({
    version: 1,
    demo: true,
    settings: { startMonth, months: n, baseSalary: 5000, deductionPct: 6.2, cesInterestPct: 12, savingsStart: 15000 },
    raises: [],
    lines,
    lists: {
      subs: [{ name: 'Streaming', amount: 40 }, { name: 'Música', amount: 20 }, { name: 'Gimnasio', amount: 90 }],
      services: [{ name: 'Energía', amount: 180 }, { name: 'Agua', amount: 70 }, { name: 'Internet', amount: 90 }, { name: 'Celular', amount: 50 }],
    },
    debts: [
      { id: uid(), name: 'Tarjeta', initial: 8000, lineId: lineOf(tarjeta) },
      { id: uid(), name: 'Préstamo familiar', initial: 10000, lineId: lineOf(prestamo) },
    ],
    benefits: { cesantias: 2000, vacaciones: 1500, prima: 400, vacVencidas: 0 },
  });
}
