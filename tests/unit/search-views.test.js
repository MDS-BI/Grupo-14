import { describe, it, expect, beforeEach } from 'vitest';
import { filterUsers } from '../../src/components/user-management.js';
import { filterReceptionOrders } from '../../src/components/reception-list.js';
import { setActiveConfig } from '../../src/module-config.js';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k),
  clear: () => store.clear()
};

beforeEach(() => {
  store.clear();
  setActiveConfig(null);
});

const users = [
  { id: 'secreto-1', username: 'jperez', name: 'José Pérez', email: 'jose@empresa.cl', rut: '12.345.678-5', department: 'Operaciones', role: 'aprobador', active: true, password: 'clave-oculta', passwordHash: 'hashoculto', salt: 'saloculta' },
  { id: 'secreto-2', username: 'mrojas', name: 'María Rojas', email: 'maria@empresa.cl', rut: '9.876.543-3', department: 'Finanzas', role: 'solicitante', active: false }
];
const foundUsers = (term, role) => filterUsers(users, term, role).map(u => u.username);

describe('FR-057 - usuarios', () => {
  it.each(['jose perez', 'jperez', 'jose@empresa.cl', '123456785', 'aprobador', 'operaciones'])('encuentra primero a José con "%s"', (term) => {
    expect(foundUsers(term)[0]).toBe('jperez');
  });

  it('busca por el estado visible', () => {
    expect(foundUsers('inactivo')[0]).toBe('mrojas');
  });

  it.each(['clave-oculta', 'hashoculto', 'saloculta', 'secreto'])('no busca por el dato sensible o interno "%s"', (term) => {
    expect(foundUsers(term)).toEqual([]);
  });

  it('aplica antes el filtro de rol y conserva el orden con término vacío', () => {
    expect(foundUsers('jose', 'solicitante')).toEqual([]);
    expect(foundUsers('')).toEqual(['jperez', 'mrojas']);
  });
});

const orders = [
  { id: 'a', series: 'OC', folio: 2002, proveedor: 'Comercial Andes', status: 'Emitida', startDate: '2026-09-10', totalAmount: 555555 },
  { id: 'b', series: 'OC', folio: 2001, proveedor: 'Insumos Biobío', status: 'Recibida parcialmente', startDate: '2026-08-01' }
];
const foundOrders = (term, status) => filterReceptionOrders(orders, term, status).map(o => o.id);

describe('FR-057 - órdenes por recibir', () => {
  it.each(['OC-2001', 'biobio', 'bibio', '2026-08-01'])('encuentra primero la orden con "%s"', (term) => {
    expect(foundOrders(term)[0]).toBe('b');
  });

  it('no busca por importes', () => {
    expect(foundOrders('555555')).toEqual([]);
  });

  it('aplica antes el filtro de estado y conserva el orden con término vacío', () => {
    expect(foundOrders('biobio', 'Emitida')).toEqual([]);
    expect(foundOrders('')).toEqual(['a', 'b']);
  });
});
