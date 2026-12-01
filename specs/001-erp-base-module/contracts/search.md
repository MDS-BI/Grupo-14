# Contrato de Búsqueda Tolerante

## Propósito

Interfaz única de comparación para todos los buscadores (FR-052 a FR-057). Módulo `src/search.js`, sin acceso al DOM ni a `localStorage`.

## Operaciones

- `searchRecords(records, term, { getFields, getLabel })`: devuelve una lista nueva con los registros coincidentes, ordenados. No modifica `records`.
  - `getFields(record)`: valores visibles buscables.
  - `getLabel(record)`: nombre o folio, usado como último desempate.
- `normalizeWords(text)`: devuelve las palabras normalizadas y compactas.
- `similarity(a, b)`: número entre 0 y 1.

## Normalización (FR-053)

1. Pasar a minúsculas y quitar diacríticos (incluye ñ→n).
2. Separar por espacios, comas y punto y coma.
3. Eliminar de cada palabra el resto de la puntuación y descartar las vacías.
4. La forma compacta de un campo es la unión de sus palabras sin separadores.

## Similitud (FR-055)

Para cada palabra del término y cada campo:

- 1 si la palabra está contenida en la forma compacta del campo.
- En otro caso, el máximo de `1 − Levenshtein / largo mayor` contra cada palabra del campo y contra su forma compacta.
- La similitud de la palabra en el registro es el máximo entre sus campos.
- Coincide cuando es ≥0,6.
- Es exacta cuando la palabra es igual a una palabra del campo o a su forma compacta.

## Inclusión y orden (FR-056)

Un registro se incluye si al menos una palabra coincide. Orden:

1. Más palabras coincidentes.
2. Mayor suma de similitudes de las coincidentes.
3. Más coincidencias exactas.
4. `getLabel` en orden alfabético (`es`).

## Término vacío

Un término sin palabras tras normalizar devuelve todos los registros en su orden original. La búsqueda de documentos, que hoy muestra una lista vacía en ese caso, conserva ese comportamiento.

## Visibilidad (FR-057)

Quien llama aplica antes los filtros de sesión, rol y estado; el módulo no carga registros.

## Casos de aceptación

| Término | Registro | Resultado |
|---|---|---|
| `biobio`, `BIO BIO`, `bío-bío`, `biobío,` | Insumos Industriales Biobío SpA | aparece |
| `bibio` | Insumos Industriales Biobío SpA | aparece |
| `761234567` | RUT 76.123.456-7 | aparece |
| `insumos biobio` | dos proveedores, uno solo con "insumos" | Biobío primero |
| `OC-0001` | OC-0001 y OC-0002 | ambos; OC-0001 primero |
| `zzzzzz` | ninguno parecido | estado vacío |
