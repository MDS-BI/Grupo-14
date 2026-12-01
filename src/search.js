// Búsqueda tolerante compartida por todos los buscadores (FR-052 a FR-057).
// Módulo puro: sin DOM ni almacenamiento. Contrato en
// specs/001-erp-base-module/contracts/search.md.

// Minúsculas y sin diacríticos; las palabras se separan por espacios, comas y
// punto y coma, y el resto de la puntuación se elimina dentro de cada palabra.
export function normalizeWords(text){
  return String(text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[\s,;]+/)
    .map(word => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean);
}

function levenshtein(a, b){
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for(let i = 1; i <= a.length; i++){
    const current = [i];
    for(let j = 1; j <= b.length; j++){
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
    }
    previous = current;
  }
  return previous[b.length];
}

// Similitud entre dos palabras ya normalizadas: 1 − distancia / largo mayor.
function ratio(a, b){
  const longest = Math.max(a.length, b.length);
  return longest === 0 ? 0 : (longest - levenshtein(a, b)) / longest;
}

export function similarity(a, b){
  return ratio(normalizeWords(a).join(''), normalizeWords(b).join(''));
}

// Umbral del 60 % evaluado con enteros: 5 × (largo − distancia) ≥ 3 × largo.
function reachesThreshold(a, b){
  const longest = Math.max(a.length, b.length);
  // La distancia nunca es menor que la diferencia de largos: descarte barato.
  if(5 * Math.min(a.length, b.length) < 3 * longest) return 0;
  const matches = longest - levenshtein(a, b);
  return 5 * matches >= 3 * longest ? matches / longest : 0;
}

function prepareFields(values){
  return (values || []).map(value => {
    const words = normalizeWords(value);
    const compact = words.join('');
    return { compact, candidates: new Set([...words, compact]) };
  }).filter(field => field.compact);
}

// Mejor similitud de una palabra del término frente a los campos de un registro.
function matchWord(word, fields, cache){
  let score = 0;
  for(const field of fields){
    if(field.candidates.has(word)) return { score: 1, exact: true };
    if(score === 1) continue;
    if(field.compact.includes(word)){ score = 1; continue; }
    for(const candidate of field.candidates){
      const key = `${word} ${candidate}`;
      let value = cache.get(key);
      if(value === undefined){
        value = reachesThreshold(word, candidate);
        cache.set(key, value);
      }
      if(value > score) score = value;
    }
  }
  return { score, exact: false };
}

// Devuelve los registros que coinciden, del más parecido al menos parecido.
// `records` debe contener solo lo que la vista ya puede mostrar.
export function searchRecords(records, term, { getFields, getLabel }){
  const list = records || [];
  const words = normalizeWords(term);
  if(words.length === 0) return [...list];

  const cache = new Map();
  const results = [];
  for(const record of list){
    const fields = prepareFields(getFields(record));
    const result = { record, matches: 0, sum: 0, exact: 0 };
    for(const word of words){
      const { score, exact } = matchWord(word, fields, cache);
      if(score === 0) continue;
      result.matches += 1;
      result.sum += score;
      if(exact) result.exact += 1;
    }
    if(result.matches > 0) results.push(result);
  }

  const collator = new Intl.Collator('es');
  return results
    .map(result => ({ ...result, label: String(getLabel(result.record) ?? '') }))
    .sort((a, b) => (b.matches - a.matches)
      || (b.sum - a.sum)
      || (b.exact - a.exact)
      || collator.compare(a.label, b.label))
    .map(result => result.record);
}
