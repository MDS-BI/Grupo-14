import { describe, it, expect } from 'vitest';
import { normalizeWords, similarity, searchRecords } from '../../src/search.js';

const options = {
  getFields: (record) => [record.name, record.code, record.rut],
  getLabel: (record) => record.name
};
const names = (records, term) => searchRecords(records, term, options).map(r => r.name);

const biobio = { name: 'Insumos Industriales Biobío SpA', code: 'PR-001', rut: '76.123.456-7' };
const andes = { name: 'Insumos Andes Ltda', code: 'PR-002', rut: '77.999.888-1' };
const globex = { name: 'Globex', code: 'GL-900', rut: '96.000.111-2' };

describe('FR-053 - normalización', () => {
  it('ignora mayúsculas, tildes, ñ, ü, espacios y puntuación', () => {
    expect(normalizeWords('  BÍO-bío,   Ñandú;  Pingüino. ')).toEqual(['biobio', 'nandu', 'pinguino']);
    expect(normalizeWords('(76.123.456-7)')).toEqual(['761234567']);
    expect(normalizeWords(' ,.- ')).toEqual([]);
    expect(normalizeWords(undefined)).toEqual([]);
  });

  it.each(['biobio', 'BIO BIO', 'bío-bío', 'biobío,', 'bibio'])('encuentra Biobío con "%s"', (term) => {
    expect(names([globex, biobio], term)).toEqual([biobio.name]);
  });

  it('encuentra un RUT escrito sin puntos ni guion', () => {
    expect(names([globex, biobio], '761234567')[0]).toBe(biobio.name);
  });
});

describe('FR-055 - similitud', () => {
  it('calcula 1 menos la distancia sobre el largo mayor', () => {
    expect(similarity('bibio', 'biobio')).toBeCloseTo(0.833, 2);
    expect(similarity('Bío-Bío', 'biobio')).toBe(1);
    expect(similarity('', 'abc')).toBe(0);
  });

  it('incluye exactamente el 60 % y excluye lo inferior', () => {
    const only = { getFields: (r) => [r.name], getLabel: (r) => r.name };
    // distancia 2 sobre largo 5 = 60 %
    expect(searchRecords([{ name: 'abcde' }], 'abcxy', only)).toHaveLength(1);
    // distancia 3 sobre largo 7 = 57 %
    expect(searchRecords([{ name: 'abcdefg' }], 'abcdxyz', only)).toHaveLength(0);
  });
});

describe('FR-056 - inclusión y orden', () => {
  it('ordena primero el registro que coincide con más palabras', () => {
    expect(names([andes, biobio], 'insumos biobio')).toEqual([biobio.name, andes.name]);
  });

  it('muestra folios parecidos y deja primero el exacto', () => {
    const docs = [{ name: 'OC-0002' }, { name: 'OC-0001' }];
    expect(names(docs, 'OC-0001')).toEqual(['OC-0001', 'OC-0002']);
  });

  it('antepone la coincidencia exacta a la contenida', () => {
    const records = [{ name: 'Acmesur' }, { name: 'Zeta Acme' }];
    expect(names(records, 'acme')).toEqual(['Zeta Acme', 'Acmesur']);
  });

  it('desempata por orden alfabético', () => {
    expect(names([{ name: 'Beta Acme' }, { name: 'Alfa Acme' }], 'acme')).toEqual(['Alfa Acme', 'Beta Acme']);
  });

  it('devuelve todo en el orden original cuando el término queda vacío', () => {
    const records = [globex, biobio];
    expect(searchRecords(records, '  ', options)).toEqual(records);
    expect(searchRecords(records, '.,-', options)).toEqual(records);
    expect(searchRecords(records, '', options)).not.toBe(records);
  });

  it('no modifica el arreglo de entrada y devuelve vacío sin coincidencias', () => {
    const records = [globex, biobio, andes];
    const copy = [...records];
    expect(searchRecords(records, 'zzzzzz', options)).toEqual([]);
    searchRecords(records, 'insumos', options);
    expect(records).toEqual(copy);
  });
});
