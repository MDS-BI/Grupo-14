// Sugerencias del catálogo oficial al escribir un producto (US17, FR-052).
import { loadCatalog } from '../storage.js';
import { searchRecords, normalizeWords } from '../search.js';

const MAX_SUGGESTIONS = 8;
let sequence = 0;

const searchFields = (item) => [item.code, item.producto_id, item.descripcion, item.tipo, item.unidadMedida, item.categoria];

export function attachCatalogSuggest(input, onSelect){
  if(!input || !input.parentElement) return;
  const doc = input.ownerDocument;
  sequence += 1;

  const panel = doc.createElement('div');
  panel.className = 'catalog-suggest';
  panel.hidden = true;
  const list = doc.createElement('ul');
  list.id = `catalog-suggest-${sequence}`;
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Productos del catálogo');
  const empty = doc.createElement('p');
  empty.className = 'muted';
  empty.setAttribute('role', 'status');
  panel.append(list, empty);
  input.insertAdjacentElement('afterend', panel);

  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-expanded', 'false');
  input.autocomplete = 'off';

  let matches = [];
  let active = -1;

  function close(){
    matches = [];
    active = -1;
    list.textContent = '';
    empty.textContent = '';
    panel.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  }

  function choose(item){
    close();
    onSelect(item);
  }

  function highlight(index){
    active = (index + matches.length) % matches.length;
    [...list.children].forEach((option, i) => option.setAttribute('aria-selected', String(i === active)));
    input.setAttribute('aria-activedescendant', list.children[active].id);
  }

  function open(){
    close();
    const catalog = loadCatalog().filter(item => item.active !== false);
    // Sin catálogo o sin texto no hay nada que sugerir: queda el texto libre.
    if(catalog.length === 0 || normalizeWords(input.value).length === 0) return;
    matches = searchRecords(catalog, input.value, { getFields: searchFields, getLabel: item => item.descripcion })
      .slice(0, MAX_SUGGESTIONS);
    matches.forEach((item, i) => {
      const option = doc.createElement('li');
      option.id = `${list.id}-${i}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      option.textContent = `${item.code} · ${item.descripcion}`;
      // mousedown evita que el campo pierda el foco antes del clic.
      option.addEventListener('mousedown', event => event.preventDefault());
      option.addEventListener('click', () => choose(item));
      list.appendChild(option);
    });
    if(matches.length === 0) empty.textContent = 'Sin coincidencias para tu búsqueda.';
    panel.hidden = false;
    input.setAttribute('aria-expanded', String(matches.length > 0));
  }

  input.addEventListener('input', open);
  input.addEventListener('blur', close);
  input.addEventListener('keydown', (event) => {
    if(panel.hidden) return;
    if(event.key === 'Escape'){ event.preventDefault(); close(); return; }
    if(matches.length === 0) return;
    if(event.key === 'ArrowDown'){ event.preventDefault(); highlight(active + 1); }
    else if(event.key === 'ArrowUp'){ event.preventDefault(); highlight(active < 0 ? -1 : active - 1); }
    else if(event.key === 'Enter' && active >= 0){ event.preventDefault(); choose(matches[active]); }
  });
}
