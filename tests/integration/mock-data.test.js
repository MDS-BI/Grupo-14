import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';

const html = fs.readFileSync(fileURLToPath(new URL('../../index.html', import.meta.url)), 'utf8');

let dom;
let app;
let storage;
let mock;
let config;
let rut;
let auth;

function qs(id){ return document.getElementById(id); }
const count = (selector) => document.querySelectorAll(selector).length;
const byId = (list) => new Map(list.map(item => [item.id, item]));
const unique = (values) => new Set(values).size === values.length;
const money = (value) => Math.round(value * 100) / 100;
const snapshot = () => Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]));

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
  app = await import('../../src/app.js');
  storage = await import('../../src/storage.js');
  mock = await import('../../src/mock-data.js');
  config = await import('../../src/module-config.js');
  rut = await import('../../src/rut.js');
  auth = await import('../../src/auth.js');
  await app.boot();
});

afterEach(() => {
  dom.window.close();
});

describe('base de datos ficticia - carga', () => {
  it('no escribe nada al arrancar (T106: carga manual)', () => {
    expect(mock.hasStoredData()).toBe(false);
  });

  it('carga las cantidades declaradas', () => {
    const counts = mock.injectMockData();
    const { MOCK_COUNTS } = mock;
    expect(counts).toEqual({
      entities: MOCK_COUNTS.entities, users: MOCK_COUNTS.users, documents: MOCK_COUNTS.documents,
      requisitions: MOCK_COUNTS.pendingRequisitions, issuedOrders: MOCK_COUNTS.issuedOrders, receptions: MOCK_COUNTS.receptions
    });
  });

  it('no duplica ni modifica al cargar de nuevo', () => {
    mock.injectMockData();
    const before = snapshot();
    expect(mock.injectMockData()).toBeNull();
    expect(mock.ensureMockData()).toBeNull();
    expect(snapshot()).toEqual(before);
  });

  it('no sobrescribe datos guardados por el usuario, tampoco desde el botón', () => {
    storage.addEntity({ name: 'Proveedor propio', code: 'MIO-1', categoriaProveedor: 'General' });
    const before = snapshot();
    expect(mock.injectMockData()).toBeNull();
    qs('action-load-mock-data').click();
    expect(snapshot()).toEqual(before);
    expect(qs('mock-data-message').textContent).toContain('No se cargaron');
  });

  it('carga desde el botón sobre un almacenamiento vacío', () => {
    qs('action-load-mock-data').click();
    expect(storage.loadDocuments()).toHaveLength(mock.MOCK_COUNTS.documents);
    expect(qs('mock-data-message').textContent).toContain('Datos de prueba cargados');
  });
});

describe('base de datos ficticia - coherencia', () => {
  let data;
  beforeEach(() => {
    mock.injectMockData();
    data = {
      entities: storage.loadEntities(), users: storage.loadUsers(), documents: storage.loadDocuments(),
      requisitions: storage.loadRequisitions(), receptions: storage.loadReceptions(), quotations: storage.loadQuotations(),
      departments: storage.loadDepartments(), catalog: storage.loadCatalog(), budgets: storage.loadBudgets(),
      audit: storage.loadAuditEvents()
    };
  });

  it('supera las validaciones de storage.js', () => {
    const failures = [];
    const check = (label, result) => { if(!result.valid) failures.push([label, result.errors]); };
    data.users.forEach(u => check(u.id, storage.validateUser(u, u.id)));
    data.entities.forEach(e => check(e.id, storage.validateEntity(e, e.id)));
    data.departments.forEach(d => check(d.id, storage.validateDepartment(d, d.id)));
    data.catalog.forEach(p => check(p.id, storage.validateCatalogItem(p, p.id)));
    data.requisitions.forEach(r => check(r.id, storage.validateRequisition(r)));
    data.documents.forEach(d => check(d.id, storage.validateDocument({ ...d, entityId: d.entity_id }, d.status)));
    expect(failures).toEqual([]);
    expect(() => storage.validateBackup(storage.createBackup())).not.toThrow();
  });

  it('usa RUT válidos y únicos en usuarios y proveedores', () => {
    for(const list of [data.users.map(u => u.rut), data.entities.map(e => e.taxId)]){
      expect(list.every(value => rut.validateRut(value))).toBe(true);
      expect(unique(list.map(rut.cleanRut))).toBe(true);
    }
    const names = data.entities.map(e => e.name);
    expect(names).toContain('Insumos Industriales Biobío SpA');
    expect(names.filter(n => n.includes('Insumos')).length).toBeGreaterThan(1);
  });

  it('cubre roles, estados activos e inactivos y todos los estados', () => {
    for(const role of auth.ROLE_KEYS) expect(data.users.some(u => u.role === role && u.active)).toBe(true);
    for(const list of [data.users, data.entities, data.catalog]){
      expect(list.some(i => i.active)).toBe(true);
      expect(list.some(i => !i.active)).toBe(true);
    }
    const statuses = (list) => [...new Set(list.map(i => i.status))].sort();
    expect(statuses(data.requisitions)).toEqual(Object.values(storage.REQUISITION_STATUS).sort());
    expect(statuses(data.documents)).toEqual(Object.values(storage.DOCUMENT_STATUS).sort());
  });

  it('usa identificadores y folios únicos', () => {
    for(const [name, list] of Object.entries(data)){
      if(name === 'budgets') continue;
      expect(unique(list.map(i => i.id)), name).toBe(true);
    }
    expect(unique([...data.documents, ...data.quotations].map(d => `${d.series}-${d.folio}`))).toBe(true);
    expect(unique(data.requisitions.map(r => r.folio))).toBe(true);
    expect(unique(data.departments.map(d => d.code))).toBe(true);
    for(const doc of data.documents.filter(d => d.series === 'OC')) expect(String(doc.folio)).toMatch(/^\d{4}$/);
  });

  it('no deja referencias rotas', () => {
    const users = byId(data.users);
    const requisitions = byId(data.requisitions);
    const documents = byId(data.documents);
    const suppliers = new Set(data.entities.map(e => e.entity_id));
    const products = new Set(data.catalog.map(p => p.producto_id));
    const departments = new Set(data.departments.map(d => d.name));

    for(const d of data.departments){
      expect(users.get(d.approverId)).toMatchObject({ role: 'aprobador', department: d.name, active: true });
    }
    for(const u of data.users) expect(departments.has(u.department)).toBe(true);
    for(const b of data.budgets) expect(departments.has(b.department)).toBe(true);
    for(const doc of data.documents){
      expect(suppliers.has(doc.entity_id)).toBe(true);
      expect(users.get(doc.createdBy)?.name).toBe(doc.createdByName);
      for(const line of doc.lineasDetalle){
        expect(line.documento_id).toBe(doc.id);
        expect(products.has(line.producto_id)).toBe(true);
        expect(config.getConfig().lineasDetalle.unidadesMedida).toContain(line.unidadMedida);
      }
    }
    for(const r of data.requisitions){
      expect(users.get(r.requesterId)).toMatchObject({ name: r.requesterName, department: r.department });
      for(const line of r.lineasDetalle) expect(products.has(line.producto_id)).toBe(true);
      const quoted = data.quotations.filter(q => q.requisitionId === r.id);
      expect(quoted).toHaveLength(r.status === storage.REQUISITION_STATUS.IN_QUOTATION ? 1 : 0);
    }
    for(const q of data.quotations){
      expect(requisitions.get(q.requisitionId)?.quotationId).toBe(q.id);
      expect(data.entities.find(e => e.entity_id === q.entityId)).toMatchObject({ name: q.proveedor, active: true });
    }
    for(const r of data.receptions) expect(documents.has(r.orderId)).toBe(true);
    for(const u of data.users.filter(u => !u.active)) expect(storage.hasPendingWorkForUser(u.id)).toBe(false);
    for(const e of data.entities.filter(e => !e.active)) expect(() => storage.assertEntityCanDeactivate(e.id)).not.toThrow();
  });

  it('cuadra totales de documentos y cotizaciones', () => {
    for(const doc of [...data.documents, ...data.quotations]){
      for(const line of doc.lineasDetalle){
        expect(line.subtotalLinea).toBe(money(line.cantidad * line.precioUnitario * (1 - (line.porcentajeDescuentoLinea || 0) / 100)));
      }
      expect(doc.subtotal).toBe(money(doc.lineasDetalle.reduce((a, l) => a + l.subtotalLinea, 0)));
      expect(doc.taxAmount).toBe(money((doc.subtotal - (doc.discount || 0)) * 0.19));
      expect(doc.totalAmount).toBe(money(doc.subtotal - (doc.discount || 0) + doc.taxAmount));
    }
    for(const doc of data.documents){
      expect(doc.quantity).toBe(doc.lineasDetalle.reduce((a, l) => a + l.cantidad, 0));
    }
  });

  it('cuadra cantidades recibidas con el estado de cada orden', () => {
    const { DOCUMENT_STATUS } = storage;
    for(const doc of data.documents){
      const receptions = data.receptions.filter(r => r.orderId === doc.id).sort((a, b) => a.fechaRecepcion.localeCompare(b.fechaRecepcion));
      const received = doc.lineasDetalle.map(() => 0);
      for(const reception of receptions){
        for(const line of reception.lineas){
          const pending = doc.lineasDetalle[line.ordenLineaIndex].cantidad - received[line.ordenLineaIndex];
          expect(line.cantidadRecibida).toBeGreaterThanOrEqual(0);
          expect(line.cantidadRecibida + line.cantidadRechazada).toBeLessThanOrEqual(pending);
          expect(Boolean(line.motivoRechazo)).toBe(line.cantidadRechazada > 0);
          received[line.ordenLineaIndex] += line.cantidadRecibida;
        }
      }
      const complete = doc.lineasDetalle.every((l, i) => received[i] === l.cantidad);
      if([DOCUMENT_STATUS.RECEIVED, DOCUMENT_STATUS.PAID].includes(doc.status)) expect(complete).toBe(true);
      else if(doc.status === DOCUMENT_STATUS.PARTIALLY_RECEIVED){ expect(receptions.length).toBeGreaterThan(0); expect(complete).toBe(false); }
      else expect(receptions).toHaveLength(0);
    }
    expect(data.receptions.some(r => r.estado === 'completa')).toBe(true);
    expect(data.receptions.some(r => r.estado === 'parcial')).toBe(true);
    expect(data.receptions.some(r => r.lineas.some(l => l.cantidadRechazada > 0))).toBe(true);
  });

  it('registra pagos con factura que coinciden con lo recepcionado', () => {
    const paid = data.documents.filter(d => d.status === storage.DOCUMENT_STATUS.PAID);
    expect(unique(paid.map(d => d.factura))).toBe(true);
    for(const doc of paid){
      expect(doc.montoPagado).toBe(storage.receivedTotalForOrder(doc));
      expect(doc.totalRecepcionado).toBe(doc.montoPagado);
      expect(storage.isValidDate(doc.fechaPago)).toBe(true);
    }
  });

  it('respeta presupuestos y límites de crédito', () => {
    for(const department of data.departments){
      const budget = storage.budgetForDepartment(department.name);
      expect(budget.used).toBeGreaterThan(0);
      expect(budget.overBudget).toBe(false);
    }
    for(const e of data.entities) expect(storage.creditUsedForEntity(e.entity_id)).toBeLessThanOrEqual(e.creditLimit);
    for(const doc of data.documents) expect(doc.totalAmount).toBeLessThanOrEqual(data.entities.find(e => e.entity_id === doc.entity_id).creditLimit);
  });

  it('tiene órdenes atrasadas y vigentes, y gasto del mes', () => {
    const issued = data.documents.filter(d => d.status === storage.DOCUMENT_STATUS.ISSUED);
    expect(storage.overdueOrders().length).toBeGreaterThan(0);
    expect(issued.some(d => !storage.isOrderOverdue(d))).toBe(true);
    expect(storage.monthSpend()).toBeGreaterThan(0);
  });

  it('mantiene una bitácora coherente con cada cambio de estado', () => {
    const users = byId(data.users);
    const now = new Date().toISOString();
    for(const event of data.audit){
      expect(users.has(event.userId)).toBe(true);
      expect(event.at <= now).toBe(true);
    }
    for(const [type, list] of [['documento', data.documents], ['solicitud', data.requisitions]]){
      for(const record of list){
        const events = storage.auditForEntity(type, record.id);
        expect(events[0].accion).toBe('crear');
        events.forEach((event, i) => {
          expect(event.revision).toBe(i + 1);
          if(i > 0) expect(event.estadoAnterior).toBe(events[i - 1].estadoNuevo);
        });
        expect(events.at(-1).estadoNuevo).toBe(record.status);
        expect(events.at(-1).revision).toBe(record.revision);
        expect(events.at(-1).at).toBe(record.updatedAt);
      }
    }
    for(const reception of data.receptions){
      expect(data.audit.some(e => e.entidadId === reception.orderId && e.accion === 'registrar_recepcion' && e.at === reception.fechaRecepcion)).toBe(true);
    }
  });
});

describe('base de datos ficticia - pantallas con registros', () => {
  beforeEach(() => {
    qs('action-load-mock-data').click();
  });
  const sessionAs = (username) => app.applySession(storage.loadUsers().find(u => u.username === username));

  it('muestra registros en las pantallas del administrador', () => {
    for(const id of ['stat-entities', 'stat-documents', 'stat-requisitions', 'stat-orders', 'stat-receptions']){
      expect(Number(qs(id).textContent), id).toBeGreaterThan(0);
    }
    qs('nav-entities').click();
    expect(count('#entity-table-body tr')).toBe(8);
    qs('nav-documents').click();
    expect(qs('edit-document').options.length).toBe(151);
    qs('nav-search').click();
    expect(count('#search-results-list > li')).toBe(8);
    qs('doc-search-input').value = 'OC-1001';
    qs('doc-search-input').dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    expect(count('#doc-search-results-list > li')).toBeGreaterThan(0);
    qs('nav-requisitions').click();
    expect(count('#requisitions-list > li')).toBe(12);
    expect(count('#quotations-list > li')).toBe(3);
    expect(qs('quotation-entity').options.length).toBe(7);
    qs('nav-approvals').click();
    expect(count('#approvals-list > li')).toBe(4);
    qs('nav-receptions').click();
    expect(count('#receptions-list > li')).toBe(42);
    qs('nav-users').click();
    expect(count('#users-list tr')).toBe(20);
  });

  it.each(['ana.torres', 'diego.silva', 'fernanda.rios', 'patricio.vega', 'valentina.cruz'])('el solicitante %s ve sus solicitudes', (username) => {
    sessionAs(username);
    qs('nav-requisitions').click();
    expect(count('#requisitions-list > li')).toBeGreaterThan(0);
  });

  it.each(['ivan.ramos', 'mariana.soto', 'paulo.castro', 'claudia.mena'])('el aprobador %s tiene pendientes', (username) => {
    sessionAs(username);
    qs('nav-approvals').click();
    expect(count('#approvals-list > li')).toBeGreaterThan(0);
  });

  it('compras y recepción tienen trabajo', () => {
    sessionAs('josefa.campos');
    qs('nav-requisitions').click();
    expect(count('#quotations-list > li')).toBeGreaterThan(0);
    sessionAs('martin.salgado');
    qs('nav-receptions').click();
    expect(count('#receptions-list > li')).toBeGreaterThan(0);
  });
});
