# Investigación: Módulo Base de Software de Planificación de Recursos Empresariales (ERP)

## Decisión: Usar Vite con HTML, CSS y JavaScript vanilla

**Justificación**: La solicitud enfatiza un enfoque de mínimas librerías y una implementación ligera. Vite proporciona una experiencia de desarrollo rápida y un pipeline de construcción simple sin requerir un framework más pesado. JavaScript vanilla mantiene la aplicación fácil de entender, fácil de probar y fácil de mantener para una pequeña aplicación de página única, y deja a los módulos personalizados libres de adoptar cualquier enfoque de interfaz por encima de ella.

## Alternativas consideradas

- React o Vue: Ecosistema de componentes más sólido, pero añade más abstracción y sobrecarga de dependencias de las necesarias para este alcance.
- HTML estático plano sin Vite: Más simple, pero Vite ofrece un mejor flujo de trabajo de desarrollo local y paso de construcción para crecimiento futuro.
- Persistencia en backend con base de datos: No es necesaria para un módulo base de espacio único y añadiría complejidad innecesaria; el contrato de almacenamiento está aislado, por lo que un backend puede introducirse más tarde sin cambiar la lógica del módulo.

## Decisiones adicionales

- Se usará localStorage del navegador para la persistencia porque el módulo base es de espacio único y no necesita almacenamiento del lado servidor.
- La interfaz inicial será una experiencia de página única con un panel, campo de búsqueda y lista de entidades.
- La aplicación favorecerá la mejora progresiva y los controles de formulario nativos accesibles sobre widgets personalizados complejos.
- El modelo de datos separa los datos maestros (Entidad) de los registros transaccionales (Documento), vinculados por un identificador público autogenerado (`entity_id`), de modo que los módulos personalizados puedan adjuntar cualquier significado de dominio a ambos lados sin cambios estructurales.
- Las preocupaciones base (generación de identidad, marcas de tiempo, integridad referencial, eliminación en cascada) residen en la capa de almacenamiento, manteniendo los módulos personalizados limitados a campos, etiquetas y reglas de validación.

## Búsqueda tolerante (FR-052 a FR-057)

### Decisión: módulo propio `src/search.js`

**Justificación**: la regla de similitud y orden está definida en la especificación y cabe en un módulo puro y pequeño; respeta la restricción de huella mínima.

**Alternativas consideradas**: Fuse.js u otra librería (habría que adaptar su puntuación para cumplir el umbral y el orden de FR-055/FR-056); mantener una comparación por vista (repite el defecto actual).

### Decisión: distancia de Levenshtein

**Justificación**: implementa "1 − distancia de edición / largo del texto más largo" y reproduce el ejemplo "bibio" → "biobio" = 83 %. El umbral se evalúa con enteros (`5 × (largo − distancia) ≥ 3 × largo`) para que el 60 % exacto no dependa de coma flotante.

**Alternativas consideradas**: Damerau-Levenshtein (cuenta una transposición como un solo error; no se pidió); coeficiente por trigramas (no coincide con la fórmula).

### Decisión: separación y compactación de palabras

**Justificación**: el término y los campos se separan por espacios, comas y punto y coma; dentro de cada palabra se elimina el resto de la puntuación. Así "bío-bío" equivale a "biobio" y "761234567" a "76.123.456-7", y "OC-0001" se trata como una sola palabra.

**Alternativas consideradas**: separar también por guiones y puntos (fragmenta RUT y folios y haría coincidir "oc" con todas las órdenes).

### Decisión: sin índice persistido ni debounce

**Justificación**: se estima que con 500 registros el cálculo en memoria cabe en el presupuesto de 500 ms; un índice en `localStorage` exigiría invalidación. Se verificará con una prueba de tiempo.

**Alternativas consideradas**: índice precalculado; debounce (retrasa los resultados sin necesidad demostrada).
