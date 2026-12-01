// Base de datos ficticia del módulo. Todos los nombres, RUT, correos y montos
// son sintéticos. La carga es manual (botón "Cargar Datos de Prueba") y solo
// escribe cuando no hay datos guardados.
import {
  DOCUMENT_STATUS,
  ISSUED_ORDER_STATUSES,
  REQUISITION_STATUS,
  costCenterForDepartment,
  loadAuditEvents,
  loadCatalog,
  loadDepartments,
  loadBudgets,
  loadDocuments,
  loadEntities,
  loadQuotations,
  loadReceptions,
  loadRequisitions,
  loadUsers,
  saveAuditEvents,
  saveBudgets,
  saveCatalog,
  saveDepartments,
  saveDocuments,
  saveEntities,
  saveQuotations,
  saveReceptions,
  saveRequisitions,
  saveUsers
} from './storage.js';
import { DEFAULT_TAX_RATE, applyTotalesToCabecera, computeSubtotalLinea } from './module-config.js';
import { roleLabel } from './auth.js';
import { formatRut, rutVerificador } from './rut.js';

export { formatRut, rutVerificador };

const SEED_VERSION_KEY = 'erp_base_module:mockSeedVersion';
const SEED_VERSION = '2026-11-v6';
const DAY = 86400000;
const MINUTE = 60000;

export const MOCK_COUNTS = Object.freeze({
  entities: 8,
  users: 20,
  documents: 150,
  pendingRequisitions: 4,
  issuedOrders: 62,
  receptions: 64
});

function rut(body){
  return formatRut(`${body}${rutVerificador(body)}`);
}

function supplier(name, bodyRut, categoria, contacto, domain, paymentTerms, creditLimit, extra = {}){
  return {
    name, taxId: rut(bodyRut), categoriaProveedor: categoria, category: categoria, vendedorContacto: contacto,
    email: `ventas@${domain}.example`, paymentTerms, creditLimit, estado: 'Activo', description: categoria, ...extra
  };
}

const ENTITY_SEEDS = [
  supplier('Insumos Industriales Biobío SpA', 99900001, 'Ferretería y seguridad industrial', 'Contacto Ficticio Uno', 'insumosbiobio', '30 días', 120000000),
  supplier('Transportes Quimera Sur Ltda.', 99900002, 'Transporte de carga y embalaje', 'Contacto Ficticio Dos', 'quimerasur', '60 días', 120000000),
  supplier('Redes Nebulosa Concepción S.A.', 99900003, 'Equipamiento TI y redes', 'Contacto Ficticio Tres', 'redesnebulosa', 'Contado', 120000000),
  supplier('Insumos Oficina Pliego Imaginario Ltda.', 99900004, 'Artículos de escritorio e impresión', 'Contacto Ficticio Cuatro', 'pliegoimaginario', '30 días', 120000000),
  supplier('Maestranza Yunque Inventado SpA', 99900005, 'Estructuras metálicas y repuestos', 'Contacto Ficticio Cinco', 'yunqueinventado', '60 días', 120000000),
  supplier('Embalajes Cartón Lunar Ltda.', 99900006, 'Cartón corrugado y plásticos', 'Contacto Ficticio Seis', 'cartonlunar', '30 días', 120000000),
  supplier('Servicios Burbuja Integral SpA', 99900007, 'Insumos químicos y limpieza', 'Contacto Ficticio Siete', 'burbujaintegral', 'Contado', 80000000, { estado: 'Inactivo', active: false }),
  supplier('Servicios Generales Faro Ficticio SpA', 99900008, 'Servicios', 'Contacto Ficticio Ocho', 'faroficticio', '30 días', 120000000)
];

const USER_SEEDS = [
  { username: 'camila.herrera', name: 'Camila Herrera', role: 'administrador', department: 'General' },
  { username: 'miguel.andrade', name: 'Miguel Andrade', role: 'administrador', department: 'TI' },
  { username: 'lucia.valdes', name: 'Lucía Valdés', role: 'administrador', department: 'General' },
  { username: 'javier.ortiz', name: 'Javier Ortiz', role: 'administrador', department: 'Compras' },
  { username: 'ana.torres', name: 'Ana Torres', role: 'solicitante', department: 'Operaciones' },
  { username: 'diego.silva', name: 'Diego Silva', role: 'solicitante', department: 'Operaciones' },
  { username: 'fernanda.rios', name: 'Fernanda Ríos', role: 'solicitante', department: 'Compras' },
  { username: 'patricio.vega', name: 'Patricio Vega', role: 'solicitante', department: 'TI' },
  { username: 'valentina.cruz', name: 'Valentina Cruz', role: 'solicitante', department: 'General' },
  { username: 'rodrigo.lagos', name: 'Rodrigo Lagos', role: 'solicitante', department: 'Operaciones', active: false },
  { username: 'claudia.mena', name: 'Claudia Mena', role: 'aprobador', department: 'General' },
  { username: 'ivan.ramos', name: 'Iván Ramos', role: 'aprobador', department: 'Operaciones' },
  { username: 'mariana.soto', name: 'Mariana Soto', role: 'aprobador', department: 'Compras' },
  { username: 'paulo.castro', name: 'Paulo Castro', role: 'aprobador', department: 'TI' },
  { username: 'josefa.campos', name: 'Josefa Campos', role: 'encargado_compras', department: 'Compras' },
  { username: 'andres.pulido', name: 'Andrés Pulido', role: 'encargado_compras', department: 'Compras' },
  { username: 'carmen.vega', name: 'Carmen Vega', role: 'encargado_compras', department: 'Compras' },
  { username: 'martin.salgado', name: 'Martín Salgado', role: 'encargado_recepcion', department: 'Operaciones' },
  { username: 'jennifer.mora', name: 'Jennifer Mora', role: 'encargado_recepcion', department: 'Operaciones' },
  { username: 'oscar.araya', name: 'Óscar Araya', role: 'encargado_recepcion', department: 'Operaciones', active: false }
];

const DEPARTMENT_SEEDS = [
  { name: 'Operaciones', approver: 'ivan.ramos', budget: 15000000 },
  { name: 'Compras', approver: 'mariana.soto', budget: 12000000 },
  { name: 'TI', approver: 'paulo.castro', budget: 10000000 },
  { name: 'General', approver: 'claudia.mena', budget: 6000000 }
];

// [código, descripción, categoría, unidad, precio de referencia, activo]
const CATALOG_SEEDS = [
  ['INS-001', 'Laptop de oficina 14 pulgadas', 'Equipos', 'unidades', 620000],
  ['INS-002', 'Monitor de 24 pulgadas', 'Equipos', 'unidades', 125000],
  ['INS-003', 'Silla ergonómica de oficina', 'Equipos', 'unidades', 89000],
  ['INS-004', 'Resma papel carta', 'Materias primas', 'cajas', 12500],
  ['INS-005', 'Aceite industrial ISO 46', 'Materias primas', 'litros', 9800],
  ['INS-006', 'Acero estructural en barra', 'Materias primas', 'kg', 2100],
  ['SRV-007', 'Servicio de mantención preventiva', 'Servicios', 'unidades', 250000],
  ['INS-008', 'Cinta transportadora de 60 cm', 'Materias primas', 'metros', 32000],
  ['INS-009', 'Impresora láser multifunción', 'Equipos', 'unidades', 320000],
  ['SRV-010', 'Licencia anual de software de gestión', 'Servicios', 'unidades', 180000],
  ['INS-011', 'Interruptor automático industrial', 'General', 'unidades', 10500],
  ['SRV-012', 'Servicio de transporte de carga', 'Servicios', 'unidades', 95000],
  ['INS-013', 'Cartucho de impresión descontinuado', 'General', 'unidades', 18000, false],
  ['SRV-014', 'Servicio de soporte telefónico antiguo', 'Servicios', 'unidades', 40000, false]
];

// Estado, cantidad de documentos
const DOCUMENT_STATUS_PLAN = [
  [DOCUMENT_STATUS.APPROVED, 50],
  [DOCUMENT_STATUS.ISSUED, 30],
  [DOCUMENT_STATUS.PARTIALLY_RECEIVED, 12],
  [DOCUMENT_STATUS.RECEIVED, 20],
  [DOCUMENT_STATUS.PAID, 22],
  [DOCUMENT_STATUS.REJECTED, 16]
];

// [solicitante, estado, días desde su creación, justificación, [[producto, cantidad]]]
const REQUISITION_SEEDS = [
  ['ana.torres', REQUISITION_STATUS.PENDING, 2, 'Se necesitan resmas y aceite para el trabajo en terreno.', [['INS-004', 6], ['INS-005', 10]]],
  ['patricio.vega', REQUISITION_STATUS.PENDING, 3, 'Reposición de monitores para dos puestos nuevos.', [['INS-002', 2]]],
  ['valentina.cruz', REQUISITION_STATUS.PENDING, 1, 'La silla de recepción dejó de funcionar.', [['INS-003', 1]]],
  ['fernanda.rios', REQUISITION_STATUS.PENDING, 4, 'Papel para las órdenes del trimestre.', [['INS-004', 20]]],
  ['diego.silva', REQUISITION_STATUS.APPROVED, 9, 'Interruptores de repuesto para la línea de montaje.', [['INS-011', 15]]],
  ['fernanda.rios', REQUISITION_STATUS.APPROVED, 8, 'Impresora para el área de compras.', [['INS-009', 1]]],
  ['patricio.vega', REQUISITION_STATUS.APPROVED, 7, 'Renovación de licencias del equipo de soporte.', [['SRV-010', 4]]],
  ['ana.torres', REQUISITION_STATUS.IN_QUOTATION, 15, 'Cinta transportadora para reemplazo programado.', [['INS-008', 25]]],
  ['valentina.cruz', REQUISITION_STATUS.IN_QUOTATION, 14, 'Mantención preventiva de las oficinas.', [['SRV-007', 2]]],
  ['patricio.vega', REQUISITION_STATUS.IN_QUOTATION, 13, 'Laptops para nuevas incorporaciones.', [['INS-001', 3]]],
  ['rodrigo.lagos', REQUISITION_STATUS.REJECTED, 40, 'Compra de acero sin programa asociado.', [['INS-006', 500]]],
  ['diego.silva', REQUISITION_STATUS.REJECTED, 18, 'Transporte adicional no planificado.', [['SRV-012', 3]]]
];

function pad(value){
  return String(value).padStart(2, '0');
}

// Fechas relativas a `reference`: así siempre hay órdenes atrasadas y vigentes.
function createClock(reference){
  const base = new Date(reference).getTime() - 60 * MINUTE;
  return {
    at: (daysAgo, minutes = 0) => new Date(base - daysAgo * DAY + minutes * MINUTE).toISOString(),
    day: (daysAgo) => {
      const date = new Date(base - daysAgo * DAY);
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }
  };
}

function auditEvent(list, user, { entityType, entityId, action, from, to, revision = 1, reason, at }){
  list.push({
    id: `mock-audit-${String(list.length + 1).padStart(4, '0')}`,
    tipo: 'EVENTO_DE_AUDITORIA',
    entidadTipo: entityType,
    entidadId: entityId,
    accion: action,
    estadoAnterior: from,
    estadoNuevo: to,
    revision,
    motivo: reason,
    userId: user.id,
    nombre: user.name,
    rol: roleLabel(user.role),
    at,
    createdAt: at
  });
}

function buildUsers(clock, audit){
  const users = USER_SEEDS.map((seed, index) => {
    const active = seed.active !== false;
    return {
      id: `mock-user-${pad(index + 1)}`,
      username: seed.username,
      name: seed.name,
      email: `${seed.username}@empresa.cl`,
      rut: rut(12345000 + index + 1),
      department: seed.department,
      role: seed.role,
      active,
      revision: active ? 1 : 2,
      lastAccess: clock.at(active ? index % 10 : 90, index),
      createdAt: clock.at(220, index),
      updatedAt: clock.at(active ? 220 : 90, index)
    };
  });
  const admin = users[0];
  users.forEach(user => {
    auditEvent(audit, admin, { entityType: 'usuario', entityId: user.id, action: 'crear', at: user.createdAt });
    if(!user.active) auditEvent(audit, admin, { entityType: 'usuario', entityId: user.id, action: 'desactivar', revision: 2, at: user.updatedAt });
  });
  return users;
}

function buildDepartments(users, clock, audit){
  const admin = users[0];
  const departments = [];
  const budgets = [];
  DEPARTMENT_SEEDS.forEach((seed, index) => {
    const createdAt = clock.at(210, index);
    const department = {
      id: `mock-department-${pad(index + 1)}`,
      name: seed.name,
      code: costCenterForDepartment(seed.name),
      approverId: users.find(u => u.username === seed.approver).id,
      active: true,
      revision: 1,
      createdAt,
      updatedAt: createdAt
    };
    departments.push(department);
    auditEvent(audit, admin, { entityType: 'departamento', entityId: department.id, action: 'crear', to: 'Activo', at: createdAt });
    const budgetAt = clock.at(205, index);
    budgets.push({ department: seed.name, total: seed.budget, revision: 1, updatedAt: budgetAt });
    auditEvent(audit, admin, { entityType: 'presupuesto', entityId: seed.name, action: 'ajustar', reason: 'Presupuesto anual', at: budgetAt });
  });
  return { departments, budgets };
}

function buildEntities(users, clock, audit){
  const admin = users[0];
  return ENTITY_SEEDS.map((seed, index) => {
    const active = seed.estado === 'Activo';
    const entity = {
      id: `mock-entity-${pad(index + 1)}`,
      entity_id: `mock-proveedor-${pad(index + 1)}`,
      code: `PROV-${String(index + 1).padStart(3, '0')}`,
      phone: `+56 9 0000 ${String(index + 1).padStart(4, '0')}`,
      address: `Calle Ficticia ${100 + index}, Concepción`,
      targetDate: clock.day(-30 - index),
      active,
      ...seed,
      revision: active ? 1 : 2,
      createdAt: clock.at(200, index),
      updatedAt: clock.at(active ? 200 : 25, index)
    };
    auditEvent(audit, admin, { entityType: 'proveedor', entityId: entity.id, action: 'crear', to: 'Activo', at: entity.createdAt });
    if(!active) auditEvent(audit, admin, { entityType: 'proveedor', entityId: entity.id, action: 'desactivar', to: 'Inactivo', revision: 2, at: entity.updatedAt });
    return entity;
  });
}

function buildCatalog(users, clock, audit){
  const admin = users[0];
  return CATALOG_SEEDS.map(([code, descripcion, categoria, unidadMedida, precioReferencia, active = true], index) => {
    const createdAt = clock.at(195, index);
    const item = {
      id: `mock-product-${pad(index + 1)}`,
      code,
      producto_id: code,
      descripcion,
      categoria,
      unidadMedida,
      precioReferencia,
      active,
      revision: active ? 1 : 2,
      createdAt,
      updatedAt: active ? createdAt : clock.at(100, index)
    };
    auditEvent(audit, admin, { entityType: 'catalogo', entityId: item.id, action: 'crear', at: createdAt });
    return item;
  });
}

// Calendario de cada orden, en días antes de hoy (negativo = futuro).
function timeline(status, k){
  switch(status){
    case DOCUMENT_STATUS.APPROVED: return { created: k % 25, end: -15 };
    case DOCUMENT_STATUS.ISSUED: {
      const late = k % 3 === 0;
      const created = late ? 12 + (k % 8) : k % 3;
      const delivery = late ? 2 + (k % 5) : -(4 + (k % 12));
      return { created, delivery, end: delivery - 5 };
    }
    case DOCUMENT_STATUS.PARTIALLY_RECEIVED: {
      const delivery = k % 2 === 0 ? 3 + (k % 4) : -(5 + (k % 4));
      return { created: 20 + k, delivery, reception: 1 + (k % 5), end: delivery - 5 };
    }
    case DOCUMENT_STATUS.RECEIVED: {
      const created = 30 + k;
      return { created, delivery: created - 10, reception: created - 12, end: created - 20 };
    }
    case DOCUMENT_STATUS.PAID: {
      const created = 55 + k * 3;
      return { created, delivery: created - 10, reception: created - 9, payment: created - 25, end: created - 20 };
    }
    default: return { created: 28 + k, delivery: 18 + k, cancelled: 26 + k, end: 10 };
  }
}

// Cantidades por entrega. Cada entrega indica, por línea, recibidas y rechazadas.
function deliveriesFor(status, k, lines){
  if(status === DOCUMENT_STATUS.PAID){
    return [lines.map(l => ({ received: l.cantidad, rejected: 0 }))];
  }
  if(status === DOCUMENT_STATUS.PARTIALLY_RECEIVED){
    // La primera línea queda con unidades pendientes; en la mitad hay rechazo.
    return [lines.map((l, i) => {
      if(i > 0) return { received: l.cantidad, rejected: 0 };
      const received = Math.floor(l.cantidad / 2);
      return { received, rejected: k % 2 === 0 ? 1 : 0 };
    })];
  }
  if(status === DOCUMENT_STATUS.RECEIVED){
    if(k % 2 === 0) return [lines.map(l => ({ received: l.cantidad, rejected: 0 }))];
    // Primera entrega con una unidad rechazada, repuesta en la segunda.
    return [
      lines.map((l, i) => ({ received: i === 0 ? l.cantidad - 1 : l.cantidad, rejected: i === 0 ? 1 : 0 })),
      lines.map((_, i) => ({ received: i === 0 ? 1 : 0, rejected: 0 }))
    ];
  }
  return [];
}

function buildDocuments({ entities, users, catalog, clock, audit }){
  const buyers = users.filter(u => u.role === 'encargado_compras' && u.active);
  const receivers = users.filter(u => u.role === 'encargado_recepcion' && u.active);
  const activeSuppliers = entities.filter(e => e.active);
  const products = catalog.filter(p => p.active);
  const folios = { OC: 1000, SC: 2000 };
  const documents = [];
  const receptions = [];

  DOCUMENT_STATUS_PLAN.forEach(([status, count]) => {
    for(let k = 0; k < count; k += 1){
      const index = documents.length;
      const id = `mock-document-${String(index + 1).padStart(3, '0')}`;
      // Una orden rechazada puede haber sido emitida (OC) o no (solicitud SC).
      const rejected = status === DOCUMENT_STATUS.REJECTED;
      const emitted = rejected ? k % 2 === 0 : status !== DOCUMENT_STATUS.APPROVED;
      const series = emitted ? 'OC' : 'SC';
      folios[series] += 1;
      // El proveedor inactivo solo aparece en trámites ya cerrados.
      const closed = status === DOCUMENT_STATUS.PAID || rejected;
      const pool = closed ? entities : activeSuppliers;
      const entity = pool[index % pool.length];
      const buyer = buyers[index % buyers.length];
      const department = DEPARTMENT_SEEDS[index % DEPARTMENT_SEEDS.length].name;
      const when = timeline(status, k);
      const startDate = clock.day(when.created);
      const lineasDetalle = Array.from({ length: 1 + (index % 3) }, (_, lineIndex) => {
        const product = products[(index + lineIndex * 5) % products.length];
        const line = {
          id: `${id}-linea-${lineIndex + 1}`,
          documento_id: id,
          producto_id: product.producto_id,
          descripcion: product.descripcion,
          cantidad: 2 + ((index + lineIndex * 2) % 6),
          unidadMedida: product.unidadMedida,
          precioUnitario: product.precioReferencia,
          porcentajeDescuentoLinea: (index + lineIndex) % 4 === 0 ? 5 : 0,
          centroCosto: costCenterForDepartment(department)
        };
        return { ...line, subtotalLinea: computeSubtotalLinea(line) };
      });
      const document = applyTotalesToCabecera({
        id,
        entity_id: entity.entity_id,
        series,
        folio: folios[series],
        startDate,
        endDate: clock.day(when.end),
        quantity: lineasDetalle.reduce((acc, line) => acc + line.cantidad, 0),
        discount: 0,
        currency: 'CLP',
        paymentTerms: entity.paymentTerms,
        status,
        tipoDocumento: emitted ? 'Orden de Compra' : 'Solicitud de Cotización',
        prioridad: index % 9 === 0 ? 'Urgente' : 'Normal',
        tipoCambio: 1,
        fechaEmision: startDate,
        departamento: department,
        justificacion: `Compra planificada para el área ${department}.`,
        lineasDetalle,
        createdBy: buyer.id,
        createdByName: buyer.name,
        revision: 1,
        createdAt: clock.at(when.created, 0),
        updatedAt: clock.at(when.created, 0)
      }, DEFAULT_TAX_RATE);

      // Aplica una transición, con su revisión y su evento de auditoría.
      const change = (user, action, from, to, at, reason) => {
        document.revision += 1;
        document.updatedAt = at;
        auditEvent(audit, user, { entityType: 'documento', entityId: id, action, from, to, revision: document.revision, reason, at });
      };
      auditEvent(audit, buyer, { entityType: 'documento', entityId: id, action: 'crear', to: DOCUMENT_STATUS.APPROVED, at: document.createdAt });

      if(emitted){
        document.fechaEstimadaEntrega = clock.day(when.delivery);
        document.direccionEntrega = `Bodega Ficticia ${1 + (index % 3)}, Concepción`;
        document.instruccionesDespacho = 'Entregar en horario hábil con guía de despacho.';
        document.approvedAt = clock.at(when.created, 10);
        change(buyer, 'aprobar_emision', DOCUMENT_STATUS.APPROVED, DOCUMENT_STATUS.ISSUED, document.approvedAt);
      }
      if(rejected){
        const from = emitted ? DOCUMENT_STATUS.ISSUED : DOCUMENT_STATUS.APPROVED;
        document.cancelledAt = clock.at(when.cancelled, 15);
        change(buyer, 'cancelar', from, DOCUMENT_STATUS.REJECTED, document.cancelledAt);
      }

      const deliveries = deliveriesFor(status, k, lineasDetalle);
      let previous = DOCUMENT_STATUS.ISSUED;
      deliveries.forEach((delivery, n) => {
        const receiver = receivers[(k + n) % receivers.length];
        const at = clock.at(when.reception - n, 20);
        const complete = status !== DOCUMENT_STATUS.PARTIALLY_RECEIVED && n === deliveries.length - 1;
        const next = complete ? DOCUMENT_STATUS.RECEIVED : DOCUMENT_STATUS.PARTIALLY_RECEIVED;
        const hasRejection = delivery.some(line => line.rejected > 0);
        receptions.push({
          id: `mock-reception-${String(receptions.length + 1).padStart(3, '0')}`,
          orderId: id,
          orderFolio: `${series}-${document.folio}`,
          fechaRecepcion: at,
          responsable: receiver.name,
          observaciones: hasRejection ? 'Se rechazaron unidades dañadas.' : (complete ? 'Recepción conforme con la orden.' : 'Quedan unidades pendientes.'),
          estado: complete ? 'completa' : 'parcial',
          lineas: delivery.map((quantities, lineIndex) => ({
            ordenLineaIndex: lineIndex,
            producto_id: lineasDetalle[lineIndex].producto_id,
            descripcion: lineasDetalle[lineIndex].descripcion,
            cantidadSolicitada: lineasDetalle[lineIndex].cantidad,
            cantidadRecibida: quantities.received,
            cantidadRechazada: quantities.rejected,
            motivoRechazo: quantities.rejected > 0 ? 'Producto dañado en el traslado' : undefined
          })),
          revision: 1,
          createdAt: at
        });
        document.recepcionEstado = complete ? 'completa' : 'parcial';
        change(receiver, 'registrar_recepcion', previous, next, at);
        previous = next;
      });

      if(status === DOCUMENT_STATUS.PAID){
        // Mismo cálculo que `receivedTotalForOrder` en storage.js.
        const received = lineasDetalle.reduce((acc, line) => acc + line.cantidad * line.precioUnitario, 0);
        Object.assign(document, {
          factura: `F-${5001 + k}`,
          fechaPago: clock.day(when.payment),
          montoPagado: received,
          totalRecepcionado: received,
          diferenciaPago: 0
        });
        change(buyer, 'cambiar_estado', DOCUMENT_STATUS.RECEIVED, DOCUMENT_STATUS.PAID, clock.at(when.payment, 30));
      }
      documents.push(document);
    }
  });
  return { documents, receptions };
}

function buildRequisitions({ users, departments, entities, catalog, documents, clock, audit }){
  const buyer = users.find(u => u.username === 'josefa.campos');
  const quoteSuppliers = entities.filter(e => e.active);
  let quotationFolio = Math.max(...documents.filter(d => d.series === 'SC').map(d => d.folio));
  const requisitions = [];
  const quotations = [];

  REQUISITION_SEEDS.forEach(([username, status, age, justification, items], index) => {
    const requester = users.find(u => u.username === username);
    const approver = users.find(u => u.id === departments.find(d => d.name === requester.department).approverId);
    const createdAt = clock.at(age, 0);
    const requisition = {
      id: `mock-requisition-${pad(index + 1)}`,
      folio: `SOL-${1001 + index}`,
      requesterId: requester.id,
      requesterName: requester.name,
      department: requester.department,
      budgetLine: costCenterForDepartment(requester.department),
      justification,
      lineasDetalle: items.map(([code, cantidad]) => {
        const product = catalog.find(p => p.code === code);
        return {
          producto_id: product.producto_id,
          descripcion: product.descripcion,
          cantidad,
          unidadMedida: product.unidadMedida,
          precioEstimado: product.precioReferencia
        };
      }),
      status: REQUISITION_STATUS.PENDING,
      revision: 1,
      createdAt,
      updatedAt: createdAt
    };
    const change = (user, action, to, at, reason) => {
      const from = requisition.status;
      requisition.status = to;
      requisition.revision += 1;
      requisition.updatedAt = at;
      auditEvent(audit, user, { entityType: 'solicitud', entityId: requisition.id, action, from, to, revision: requisition.revision, reason, at });
    };
    auditEvent(audit, requester, { entityType: 'solicitud', entityId: requisition.id, action: 'crear', to: requisition.status, at: createdAt });

    if(status === REQUISITION_STATUS.REJECTED){
      requisition.rejectionReason = 'No está contemplada en la planificación del área.';
      requisition.rejectedAt = clock.at(age, 10);
      change(approver, 'rechazar', REQUISITION_STATUS.REJECTED, requisition.rejectedAt, requisition.rejectionReason);
    } else if(status !== REQUISITION_STATUS.PENDING){
      requisition.approvedAt = clock.at(age, 10);
      change(approver, 'aprobar', REQUISITION_STATUS.APPROVED, requisition.approvedAt);
    }

    if(status === REQUISITION_STATUS.IN_QUOTATION){
      const entity = quoteSuppliers[quotations.length % quoteSuppliers.length];
      const at = clock.at(age - 1, 20);
      quotationFolio += 1;
      const quotation = applyTotalesToCabecera({
        id: `mock-quotation-${pad(quotations.length + 1)}`,
        folio: quotationFolio,
        series: 'SC',
        requisitionId: requisition.id,
        requisitionFolio: requisition.folio,
        entityId: entity.entity_id,
        proveedor: entity.name,
        tipoDocumento: 'Solicitud de Cotización',
        estado: REQUISITION_STATUS.IN_QUOTATION,
        justificacion: requisition.justification,
        departamento: requisition.department,
        lineasDetalle: requisition.lineasDetalle.map(line => ({
          producto_id: line.producto_id,
          descripcion: line.descripcion,
          cantidad: line.cantidad,
          unidadMedida: line.unidadMedida,
          precioUnitario: line.precioEstimado,
          subtotalLinea: computeSubtotalLinea({ cantidad: line.cantidad, precioUnitario: line.precioEstimado })
        })),
        createdBy: buyer.id,
        revision: 1,
        createdAt: at,
        updatedAt: at
      }, DEFAULT_TAX_RATE);
      quotations.push(quotation);
      requisition.quotationId = quotation.id;
      change(buyer, 'generar_cotizacion', REQUISITION_STATUS.IN_QUOTATION, at);
      auditEvent(audit, buyer, { entityType: 'cotizacion', entityId: quotation.id, action: 'crear', at });
    }
    requisitions.push(requisition);
  });
  return { requisitions, quotations };
}

export function buildMockData(reference = new Date()){
  const clock = createClock(reference);
  const audit = [];
  const users = buildUsers(clock, audit);
  const { departments, budgets } = buildDepartments(users, clock, audit);
  const entities = buildEntities(users, clock, audit);
  const catalog = buildCatalog(users, clock, audit);
  const { documents, receptions } = buildDocuments({ entities, users, catalog, clock, audit });
  const { requisitions, quotations } = buildRequisitions({ users, departments, entities, catalog, documents, clock, audit });
  audit.sort((a, b) => a.at.localeCompare(b.at));
  return { entities, users, documents, requisitions, receptions, quotations, departments, catalog, budgets, audit };
}

export const MOCK_DATA = buildMockData();

const COLLECTIONS = Object.freeze([
  ['entities', loadEntities, saveEntities],
  ['users', loadUsers, saveUsers],
  ['documents', loadDocuments, saveDocuments],
  ['requisitions', loadRequisitions, saveRequisitions],
  ['receptions', loadReceptions, saveReceptions],
  ['quotations', loadQuotations, saveQuotations],
  ['departments', loadDepartments, saveDepartments],
  ['catalog', loadCatalog, saveCatalog],
  ['budgets', loadBudgets, saveBudgets],
  ['audit', loadAuditEvents, saveAuditEvents]
]);

export function hasStoredData(){
  return COLLECTIONS.some(([, load]) => load().length > 0);
}

// Carga la base ficticia solo sobre un almacenamiento sin datos. Devuelve
// `null` sin escribir nada si ya hay registros guardados.
export function injectMockData(){
  if(hasStoredData()) return null;
  const data = buildMockData();
  COLLECTIONS.forEach(([name, , save]) => save(data[name]));
  localStorage.setItem(SEED_VERSION_KEY, SEED_VERSION);
  return {
    entities: data.entities.length,
    users: data.users.length,
    documents: data.documents.length,
    requisitions: data.requisitions.filter(r => r.status === REQUISITION_STATUS.PENDING).length,
    issuedOrders: data.documents.filter(d => ISSUED_ORDER_STATUSES.includes(d.status)).length,
    receptions: data.receptions.length
  };
}

export function ensureMockData(){
  try{
    if(localStorage.getItem(SEED_VERSION_KEY) === SEED_VERSION) return null;
  }catch{
    return null;
  }
  return injectMockData();
}
