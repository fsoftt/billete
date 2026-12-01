// Lector mínimo de .xlsx (zip + XML) sin dependencias, e importador del formato de presupuesto original.
import { MESES, normalize, uid } from './engine.js';

const td = new TextDecoder();

async function inflateRaw(bytes) {
  const ds = new DecompressionStream('deflate-raw');
  const stream = new Blob([bytes]).stream().pipeThrough(ds);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function unzip(buf) {
  const u8 = new Uint8Array(buf);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('No parece un archivo .xlsx');
  const count = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  const files = {};
  for (let k = 0; k < count; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true);
    const csize = dv.getUint32(p + 20, true);
    const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
    const off = dv.getUint32(p + 42, true);
    const name = td.decode(u8.subarray(p + 46, p + 46 + nlen));
    const lnlen = dv.getUint16(off + 26, true), lelen = dv.getUint16(off + 28, true);
    const start = off + 30 + lnlen + lelen;
    files[name] = { method, data: u8.subarray(start, start + csize) };
    p += 46 + nlen + elen + clen;
  }
  const read = async name => {
    const f = files[name];
    if (!f) return null;
    const bytes = f.method === 0 ? f.data : await inflateRaw(f.data);
    return td.decode(bytes);
  };
  return { names: Object.keys(files), read };
}

const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(+d)).replace(/&amp;/g, '&');

function parseShared(xml) {
  if (!xml) return [];
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map(m =>
    unesc([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join('')));
}

function parseSheet(xml, shared) {
  const cells = {};
  for (const m of xml.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const attrs = Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]*)"/g)].map(a => [a[1], a[2]]));
    if (!attrs.r) continue;
    const body = m[2] || '';
    const f = (body.match(/<f[^>]*>([\s\S]*?)<\/f>/) || [])[1];
    const vRaw = (body.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
    let v = null;
    if (attrs.t === 's' && vRaw != null) v = shared[+vRaw];
    else if (attrs.t === 'inlineStr') v = unesc([...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(x => x[1]).join(''));
    else if (attrs.t === 'str') v = unesc(vRaw || '');
    else if (attrs.t === 'b') v = vRaw === '1';
    else if (vRaw != null && vRaw !== '') v = Number(vRaw);
    cells[attrs.r] = { v, f: f ? unesc(f) : null };
  }
  return cells;
}

const colName = n => { let s = ''; n++; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
const norm = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

export async function readWorkbook(buf) {
  const z = await unzip(buf);
  const wb = await z.read('xl/workbook.xml');
  const rels = await z.read('xl/_rels/workbook.xml.rels');
  const shared = parseShared(await z.read('xl/sharedStrings.xml'));
  const sheets = [];
  for (const m of wb.matchAll(/<sheet\s([^>]*?)\/>/g)) {
    const a = Object.fromEntries([...m[1].matchAll(/([\w:]+)="([^"]*)"/g)].map(x => [x[1], x[2]]));
    const rid = a['r:id'];
    const rel = [...rels.matchAll(/<Relationship\s([^>]*?)\/>/g)]
      .map(r => Object.fromEntries([...r[1].matchAll(/(\w+)="([^"]*)"/g)].map(x => [x[1], x[2]])))
      .find(r => r.Id === rid);
    if (!rel) continue;
    const path = rel.Target.startsWith('/') ? rel.Target.slice(1) : 'xl/' + rel.Target;
    sheets.push({ name: unesc(a.name), path });
  }
  const out = [];
  for (const s of sheets) {
    const xml = await z.read(s.path);
    if (xml) out.push({ name: s.name, cells: parseSheet(xml, shared) });
  }
  return out;
}

/** Importa el formato "Presupuesto Bogotá". Devuelve { data, report } */
export async function importPresupuesto(buf, now = new Date()) {
  const sheets = await readWorkbook(buf);
  // Hoja principal: la que tiene una fila "FINAL" en la columna B
  let cells = null, sheetName = '';
  for (const s of sheets) {
    if (Object.entries(s.cells).some(([k, c]) => /^B\d+$/.test(k) && norm(c.v) === 'final')) { cells = s.cells; sheetName = s.name; break; }
  }
  if (!cells) throw new Error('No encontré una fila "FINAL" en la columna B de ninguna hoja.');
  const get = (c, r) => cells[`${typeof c === 'number' ? colName(c) : c}${r}`];
  const val = (c, r) => get(c, r)?.v ?? null;
  const rows = Object.keys(cells).map(k => +k.match(/\d+/)[0]);
  const maxRow = Math.max(...rows);

  // Meses (encabezado en la fila con más nombres de mes desde la columna C)
  let headRow = 2, best = 0;
  for (let r = 1; r <= 6; r++) {
    let k = 0; while (MESES.includes(norm(val(2 + k, r)))) k++;
    if (k > best) { best = k; headRow = r; }
  }
  const n = best;
  if (n < 1) throw new Error('No encontré los meses en el encabezado.');
  const firstMonth = MESES.indexOf(norm(val(2, headRow)));
  let year = now.getFullYear();
  if (firstMonth < now.getMonth() - 1) year += 1; // el Excel proyecta hacia adelante
  const startMonth = `${year}-${String(firstMonth + 1).padStart(2, '0')}`;

  let finalRow = 0;
  for (let r = 1; r <= maxRow; r++) if (norm(val('B', r)) === 'final') { finalRow = r; break; }
  const ff = get('C', finalRow).f || '';
  const sumM = ff.match(/SUM\(\$?[A-Z]+\$?(\d+):\$?[A-Z]+\$?(\d+)\)/);
  const incomeRows = new Set((ff.replace(/SUM\([^)]*\)/g, '').match(/[A-Z]+(\d+)/g) || []).map(x => +x.match(/\d+/)[0]));
  const lo = Math.min(...incomeRows, sumM ? +sumM[1] : 1e9), hi = sumM ? +sumM[2] : finalRow - 1;

  const base = Number(val('B', 1)) || 0;
  const settings = { startMonth, months: n, baseSalary: base, deductionPct: 0, cesInterestPct: 12, savingsStart: 0 };
  const lines = [], rowToLine = {};
  for (let r = lo; r <= hi; r++) {
    const label = String(val('B', r) ?? '').trim();
    if (!label) continue;
    const f = get('C', r)?.f || '';
    if (incomeRows.has(r) && /\$B\$1/.test(f)) { // Sueldo
      const m = f.match(/\*\s*(\d*\.?\d+)/);
      settings.deductionPct = m ? Math.round(+m[1] * 1000) / 10 : 0;
      continue;
    }
    const kind = incomeRows.has(r) ? 'income' : /ahorro/.test(norm(label)) ? 'saving' : 'expense';
    let source = null;
    if (/SUM\(/.test(f)) source = /suscrip/.test(norm(label)) ? 'subs' : /servicio/.test(norm(label)) ? 'services' : null;
    const values = Array.from({ length: n }, (_, k) => {
      const v = val(2 + k, r);
      return typeof v === 'number' && !source ? v : null;
    });
    const line = { id: uid(), name: label, kind, source, values };
    lines.push(line); rowToLine[r] = line;
  }

  // Listas de suscripciones y servicios (debajo de FINAL)
  const lists = { subs: [], services: [] };
  for (let r = finalRow + 1; r <= maxRow; r++) {
    const b = norm(val('B', r)), e = norm(val('E', r));
    if (b === 'suscripciones' && !lists.subs.length) {
      for (let q = r + 1; q <= maxRow && norm(val('B', q)) !== 'total'; q++) {
        const name = String(val('B', q) ?? '').trim();
        if (name) lists.subs.push({ name, amount: Number(val('C', q)) || 0 });
      }
    }
    if (e === 'servicios' && !lists.services.length) {
      for (let q = r + 1; q <= maxRow && norm(val('E', q)) !== 'total'; q++) {
        const name = String(val('E', q) ?? '').trim();
        if (name) lists.services.push({ name, amount: Number(val('F', q)) || 0 });
      }
    }
  }

  // Deudas
  const debts = [];
  let dr = 0;
  for (let r = 1; r <= maxRow; r++) if (norm(val('A', r)) === 'deudas') { dr = r; break; }
  for (let r = dr + 1; dr && r <= maxRow && val('A', r) != null && typeof val('B', r) === 'number'; r++) {
    const name = String(val('A', r)).trim();
    const f = get('C', r)?.f || '';
    const ref = f.match(/-\s*\$?[A-Z]+\$?(\d+)/);
    let line = ref ? rowToLine[+ref[1]] : null;
    if (!line) line = lines.find(l => norm(l.name) === norm(name));
    debts.push({ id: uid(), name, initial: val('B', r), lineId: line ? line.id : null });
  }

  // Ahorro inicial
  for (let r = 1; r <= maxRow; r++) {
    if (norm(val('A', r)) === 'ahorros' && typeof val('B', r) === 'number') { settings.savingsStart = val('B', r); break; }
  }

  // Prestaciones (valores iniciales de la columna C bajo FINAL)
  const benefits = { cesantias: 0, vacaciones: 0, prima: 0, vacVencidas: 0 };
  for (let r = finalRow + 1; r <= maxRow; r++) {
    const b = norm(val('B', r)); const v = Number(val('C', r)) || 0;
    if (b === 'cesantias acumuladas') benefits.cesantias = v;
    else if (b === 'vacaciones') benefits.vacaciones = v;
    else if (b === 'prima') benefits.prima = v;
    else if (b === 'vacaciones vencidas') benefits.vacVencidas = v;
  }
  const fi = Object.entries(cells).find(([k, c]) => /^D\d+$/.test(k) && /\*\s*0?\.12/.test(c.f || ''));
  if (fi) settings.cesInterestPct = 12;

  const data = normalize({ version: 1, settings, raises: [], lines, lists, debts, benefits });
  return {
    data,
    report: { sheetName, months: n, startMonth, lines: lines.length, debts: debts.length,
      subs: lists.subs.length, services: lists.services.length, deductionPct: settings.deductionPct },
    cells, // para verificación en pruebas
  };
}
