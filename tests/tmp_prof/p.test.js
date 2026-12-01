import { it } from 'vitest';
const store = new Map();
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k), clear: () => store.clear() };
it('profile', async () => {
  const s = await import('../../src/storage.js');
  const entities = Array.from({ length: 500 }, (_, i) => ({ id: `e${i}`, entity_id: `ent-${i}`, name: `Proveedor Número ${i} SpA`, code: `PV-${i}`, email: `contacto${i}@proveedor.cl`, address: `Avenida Central ${i}, Concepción` }));
  s.saveEntities(entities);
  s.saveDocuments(entities.map((e, i) => ({ id: `d${i}`, entity_id: e.entity_id, series: 'OC', folio: i + 1, startDate: '2026-08-01', endDate: '2026-08-05', status: 'Emitida', justificacion: `Compra de materiales para obra ${i}` })));
  for(const t of ['proveedor', 'provedor', 'central 300', 'proveedor numero 7', 'a']){
    let a = performance.now(); const n = s.searchEntities(t).length; let b = performance.now(); const m = s.searchDocuments(t).length; let c = performance.now();
    process.stdout.write(`${t}: entidades ${(b - a).toFixed(0)}ms (${n}) documentos ${(c - b).toFixed(0)}ms (${m})\n`);
  }
});
