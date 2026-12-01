/* global performance */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');

let dom;
let storage;

function qs(id){ return document.getElementById(id); }
function type(id, value){
  qs(id).value = value;
  qs(id).dispatchEvent(new dom.window.Event('input', { bubbles: true }));
}
const results = (id) => [...qs(id).children].map(el => el.textContent);
const tableRows = () => [...qs('entity-table-body').querySelectorAll('tr')].map(el => el.textContent);

beforeEach(async () => {
  dom = new JSDOM(html, { url: 'http://localhost/' });
  const w = dom.window;
  globalThis.window = w;
  globalThis.document = w.document;
  globalThis.localStorage = w.localStorage;
  globalThis.Event = w.Event;
  globalThis.MutationObserver = w.MutationObserver;
  globalThis.alert = vi.fn();
  globalThis.confirm = vi.fn(() => true);
  w.scrollTo = vi.fn();
  w.localStorage.clear();
  vi.resetModules();
  const app = await import('../../src/app.js');
  storage = await import('../../src/storage.js');
  await app.boot();
  await import('../../src/components/dashboard-activity.js');

  storage.addEntity({ name: 'Insumos Andes Ltda', code: 'PR-002', categoriaProveedor: 'General' });
  const biobio = storage.addEntity({ name: 'Insumos Industriales Biobío SpA', code: 'PR-001', categoriaProveedor: 'General' });
  storage.addDocument({
    entityId: biobio.entity_id, series: 'OC', folio: 1, startDate: '2026-08-01', endDate: '2026-08-05',
    tipoDocumento: 'Orden de Compra', fechaEmision: '2026-08-01',
    lineasDetalle: [{ producto_id: 'SKU-1', descripcion: 'Rodamiento cónico', cantidad: 1, unidadMedida: 'unidades', precioUnitario: 10 }]
  });
});

afterEach(() => {
  dom.window.close();
});

describe('FR-052 a FR-055 - búsqueda tolerante en la interfaz', () => {
  it.each(['biobio', 'BIO BIO', 'bío-bío', 'biobío,', 'bibio'])('la pantalla Buscar muestra Biobío al escribir "%s"', (term) => {
    qs('nav-search').click();
    type('search-input', term);
    expect(results('search-results-list')[0]).toContain('Biobío');
    expect(qs('search-empty').hidden).toBe(true);
  });

  it('la búsqueda global replica el término sin presionar Enter', () => {
    type('global-search', 'bibio');
    expect(qs('view-search').hidden).toBe(false);
    expect(results('search-results-list')[0]).toContain('Biobío');
    expect(tableRows()[0]).toContain('Biobío');
  });

  it('la tabla de proveedores ordena primero el más parecido y respeta el estado', () => {
    qs('nav-entities').click();
    type('entity-table-search', 'insumos biobio');
    expect(tableRows()[0]).toContain('Biobío');
    expect(tableRows()[1]).toContain('Andes');

    qs('entity-status-filter').value = 'Inactivo';
    qs('entity-status-filter').dispatchEvent(new dom.window.Event('change', { bubbles: true }));
    expect(tableRows()).toHaveLength(0);
  });

  it.each(['biobio', 'OC-0001', 'OC-1', 'rodamiento conico'])('los documentos se encuentran con "%s"', (term) => {
    qs('nav-search').click();
    type('doc-search-input', term);
    expect(results('doc-search-results-list')[0]).toContain('Biobío');
  });

  it('muestra el estado vacío cuando nada se parece', () => {
    qs('nav-search').click();
    type('search-input', 'qqqqqqqq');
    type('doc-search-input', 'qqqqqqqq');
    expect(qs('search-empty').hidden).toBe(false);
    expect(qs('doc-search-empty').hidden).toBe(false);
    expect(results('search-results-list')).toHaveLength(0);
    expect(results('doc-search-results-list')).toHaveLength(0);
  });
});

describe('FR-054 - rendimiento de la búsqueda global', () => {
  it('responde con p95 de hasta 500 ms con 500 proveedores y 500 documentos', () => {
    const entities = Array.from({ length: 500 }, (_, i) => ({
      id: `e${i}`, entity_id: `ent-${i}`, name: `Proveedor Número ${i} SpA`, code: `PV-${i}`,
      email: `contacto${i}@proveedor.cl`, address: `Avenida Central ${i}, Concepción`
    }));
    storage.saveEntities(entities);
    storage.saveDocuments(entities.map((e, i) => ({
      id: `d${i}`, entity_id: e.entity_id, series: 'OC', folio: i + 1, startDate: '2026-08-01', endDate: '2026-08-05',
      status: 'Emitida', justificacion: `Compra de materiales para obra ${i}`
    })));
    const terms = [
      'proveedor', 'provedor', 'PV-499', 'OC-0001', 'materiales', 'concepcion', 'contacto250', 'obra 12', 'emitida', 'numero',
      'avenida central', 'zzzzzzzz', 'spa', '2026-08-01', 'compra', 'central 300', 'matreiales', 'proveedor numero 7', 'oc', 'a'
    ];
    const times = terms.map(term => {
      const start = performance.now();
      type('global-search', term);
      return performance.now() - start;
    }).sort((a, b) => a - b);
    const p95 = times[Math.ceil(times.length * 0.95) - 1];
    process.stdout.write(`p95 búsqueda global: ${p95.toFixed(0)} ms (máximo ${times.at(-1).toFixed(0)} ms)\n`);
    expect(p95).toBeLessThanOrEqual(500);
  }, 120000);
});
