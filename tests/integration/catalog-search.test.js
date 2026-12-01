import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');

let dom;
let storage;

function qs(id){ return document.getElementById(id); }
const row = (containerId) => qs(containerId).querySelector('.detail-line');
const control = (containerId, field) => row(containerId).querySelector(`[data-field="${field}"]`);
function type(input, value){
  input.value = value;
  input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
}
function press(input, key){
  const event = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  input.dispatchEvent(event);
  return event;
}
const options = (containerId) => [...row(containerId).querySelectorAll('[role="option"]')].map(o => o.textContent);

beforeEach(async () => {
  dom = new JSDOM(html, { url: 'http://localhost/' });
  const w = dom.window;
  globalThis.window = w;
  globalThis.document = w.document;
  globalThis.localStorage = w.localStorage;
  globalThis.alert = vi.fn();
  globalThis.confirm = vi.fn(() => true);
  w.scrollTo = vi.fn();
  w.localStorage.clear();
  vi.resetModules();
  const app = await import('../../src/app.js');
  storage = await import('../../src/storage.js');
  await app.boot();

  storage.addCatalogItem({ code: 'PAP-01', descripcion: 'Resma papel carta', categoria: 'Oficina', unidadMedida: 'cajas', precioReferencia: 4990 });
  storage.addCatalogItem({ code: 'PAP-02', descripcion: 'Resma papel oficio', categoria: 'Oficina', unidadMedida: 'cajas', precioReferencia: 5990 });
  const old = storage.addCatalogItem({ code: 'OLD-01', descripcion: 'Resma descontinuada', categoria: 'Oficina', unidadMedida: 'cajas', precioReferencia: 1 });
  storage.updateCatalogItem(old.id, { active: false });
});

afterEach(() => {
  dom.window.close();
});

describe.each([
  ['solicitudes', 'requisition-lines', 'descripcion', () => { qs('nav-requisitions').click(); qs('add-requisition-line').click(); }],
  ['documentos', 'document-detail-lines', 'producto_id', () => { qs('nav-documents').click(); qs('add-detail-line').click(); }]
])('Sugerencias de catálogo en %s', (_, containerId, field, open) => {
  let input;
  beforeEach(() => {
    open();
    input = control(containerId, field);
  });

  it.each(['rezma', 'resma papel carta', 'PAP-01', 'pap01', 'oficina'])('sugiere el producto al escribir "%s"', (term) => {
    type(input, term);
    expect(options(containerId).join('|')).toContain('Resma papel carta');
  });

  it('ordena primero el más parecido y excluye inactivos', () => {
    type(input, 'resma oficio');
    expect(options(containerId)[0]).toContain('Resma papel oficio');
    expect(options(containerId).join('|')).not.toContain('descontinuada');
  });

  it('no busca por precio de referencia y avisa sin coincidencias, permitiendo texto libre', () => {
    type(input, '4990');
    expect(options(containerId)).toHaveLength(0);
    expect(row(containerId).textContent).toContain('Sin coincidencias para tu búsqueda.');
    expect(input.value).toBe('4990');
  });

  it('completa la línea al elegir con el ratón', () => {
    type(input, 'rezma carta');
    row(containerId).querySelector('[role="option"]').click();
    expect(control(containerId, 'descripcion').value).toBe('Resma papel carta');
    expect(control(containerId, 'unidadMedida').value).toBe('cajas');
    const price = containerId === 'requisition-lines' ? 'precioEstimado' : 'precioUnitario';
    expect(control(containerId, price).value).toBe('4990');
    if(field === 'producto_id') expect(input.value).toBe('PAP-01');
    expect(options(containerId)).toHaveLength(0);
  });

  it('permite elegir con el teclado y cerrar con Escape', () => {
    type(input, 'resma papel');
    press(input, 'ArrowDown');
    press(input, 'ArrowDown');
    const enter = press(input, 'Enter');
    expect(enter.defaultPrevented).toBe(true);
    expect(control(containerId, 'descripcion').value).toBe('Resma papel oficio');

    type(input, 'resma');
    expect(options(containerId).length).toBeGreaterThan(0);
    press(input, 'Escape');
    expect(options(containerId)).toHaveLength(0);
  });
});
