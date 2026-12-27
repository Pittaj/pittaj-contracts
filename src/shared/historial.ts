/**
 * El historial de cambios por versión de una entidad (historico/2026-12-pantallas, docs): qué campos de
 * cada entidad entran, cómo se comparan dos versiones y la forma de la respuesta.
 *
 * Es de todas las entidades del catálogo (2026-12-14, tanda 3). Antes vivía en `product/carril.ts`,
 * que lo sigue re-exportando. La nube lo escribe al dar de alta, editar o fusionar; la web y el
 * escritorio lo pintan con el mismo texto.
 */

/** Un documento al que una cifra o un cambio enlaza. */
export interface DocumentoEnlazado {
    /** `purchase` (compra), `reception` (recepción), `ticket` (venta), `merge` (fusión)… */
    readonly tipo: string;
    readonly id: string;
    /** El folio que se enseña («REC-0041»), si lo tiene. */
    readonly folio: string | null;
}

/** Las entidades que guardan historial. El valor es el `entity_type` de `entity_changes`. */
export type EntidadConHistorial =
    | 'product' | 'customer' | 'supplier' | 'warehouse' | 'category'
    | 'company' | 'location' | 'user' | 'operator' | 'recipe'
    | 'price_list' | 'promotion'
    // Catálogos chicos (tanda A de `ingenieria/tipos-de-pantalla.md`, 2026-12-16).
    | 'tax' | 'department' | 'expense_concept' | 'business_line' | 'payment_method' | 'document_series' | 'measure_unit'
    // Tanda B: los catálogos chicos con ficha nueva (2026-12-16).
    | 'bank_account' | 'reconciliation_rule' | 'role' | 'recurring_expense'
    // Tanda C: los catálogos que tenían diálogo propio (2026-12-16).
    | 'label_template' | 'count_plan' | 'ledger_account' | 'fixed_asset'
    // Tanda G1: la caja registradora se edita también en la web (2026-12-22).
    | 'register'
    // V8 de plan-ventas-completa: las condiciones comerciales de Ventas (2026-12-25).
    | 'customer_group' | 'payment_term';

/** Los filtros del historial. Cada entidad usa los suyos (`FILTROS_DEL_HISTORIAL`). */
export type GrupoDeCampo = 'precio' | 'inventario' | 'datos' | 'fiscal' | 'credito';

/** Cómo se enseña un valor del historial. */
export type FormatoDeCampo = 'texto' | 'dinero' | 'numero' | 'porcentaje' | 'si-no' | 'referencia' | 'opcion';

export interface CampoDelHistorial {
    /** Ruta en la respuesta de la entidad, con puntos (`price.salePrice`). */
    readonly ruta: string;
    readonly etiqueta: string;
    readonly grupo: GrupoDeCampo;
    readonly formato: FormatoDeCampo;
}

const d = (ruta: string, etiqueta: string, formato: FormatoDeCampo = 'texto'): CampoDelHistorial => ({ ruta, etiqueta, grupo: 'datos', formato });
const f = (ruta: string, etiqueta: string, formato: FormatoDeCampo = 'texto'): CampoDelHistorial => ({ ruta, etiqueta, grupo: 'fiscal', formato });
const c = (ruta: string, etiqueta: string, formato: FormatoDeCampo): CampoDelHistorial => ({ ruta, etiqueta, grupo: 'credito', formato });

/**
 * Los campos de cada entidad que entran al historial. Lo que no está aquí no se registra: lo que
 * cambia solo con el uso (existencias, saldos) ahogaría lo importante, y los metadatos
 * (`updatedAt`, `version`) no son un cambio de nadie. Las rutas son las de la respuesta de cada
 * entidad (`ProductResponse`, `CustomerResponse`…).
 */
export const CAMPOS_DEL_HISTORIAL: Readonly<Record<EntidadConHistorial, ReadonlyArray<CampoDelHistorial>>> = {
    product: [
    { ruta: 'name', etiqueta: 'Nombre', grupo: 'datos', formato: 'texto' },
    { ruta: 'sku', etiqueta: 'SKU', grupo: 'datos', formato: 'texto' },
    { ruta: 'barcode', etiqueta: 'Código de barras', grupo: 'datos', formato: 'texto' },
    { ruta: 'status', etiqueta: 'Estado', grupo: 'datos', formato: 'opcion' },
    { ruta: 'type', etiqueta: 'Tipo', grupo: 'datos', formato: 'opcion' },
    { ruta: 'categoryId', etiqueta: 'Categoría', grupo: 'datos', formato: 'referencia' },
    { ruta: 'businessLineId', etiqueta: 'Línea de negocio', grupo: 'datos', formato: 'referencia' },
    { ruta: 'shortDescription', etiqueta: 'Descripción corta', grupo: 'datos', formato: 'texto' },
    { ruta: 'description', etiqueta: 'Descripción', grupo: 'datos', formato: 'texto' },
    { ruta: 'canBeSold', etiqueta: 'Se puede vender', grupo: 'datos', formato: 'si-no' },
    { ruta: 'canBePurchased', etiqueta: 'Se puede comprar', grupo: 'datos', formato: 'si-no' },
    { ruta: 'weight', etiqueta: 'Peso', grupo: 'datos', formato: 'numero' },
    { ruta: 'taxInfo.taxId', etiqueta: 'Impuesto', grupo: 'datos', formato: 'referencia' },
    { ruta: 'taxInfo.iepsTaxId', etiqueta: 'IEPS', grupo: 'datos', formato: 'referencia' },
    { ruta: 'price.salePrice', etiqueta: 'Precio de venta', grupo: 'precio', formato: 'dinero' },
    { ruta: 'price.costPrice', etiqueta: 'Costo', grupo: 'precio', formato: 'dinero' },
    { ruta: 'price.wholesalePrice', etiqueta: 'Mayoreo', grupo: 'precio', formato: 'dinero' },
    { ruta: 'price.minSalePrice', etiqueta: 'Precio mínimo', grupo: 'precio', formato: 'dinero' },
    { ruta: 'price.currency', etiqueta: 'Moneda', grupo: 'precio', formato: 'texto' },
    { ruta: 'markupPercent', etiqueta: 'Recargo sobre el costo', grupo: 'precio', formato: 'porcentaje' },
    { ruta: 'inventoryConfig.trackInventory', etiqueta: 'Controla stock', grupo: 'inventario', formato: 'si-no' },
    { ruta: 'inventoryConfig.unitOfMeasure', etiqueta: 'Unidad de medida', grupo: 'inventario', formato: 'opcion' },
    { ruta: 'inventoryConfig.minStock', etiqueta: 'Existencia mínima', grupo: 'inventario', formato: 'numero' },
    { ruta: 'inventoryConfig.maxStock', etiqueta: 'Existencia máxima', grupo: 'inventario', formato: 'numero' },
    { ruta: 'inventoryConfig.reorderPoint', etiqueta: 'Punto de reorden', grupo: 'inventario', formato: 'numero' },
    { ruta: 'inventoryConfig.valuationMethod', etiqueta: 'Método de valuación', grupo: 'inventario', formato: 'opcion' },
    { ruta: 'inventoryConfig.tracking', etiqueta: 'Rastreo', grupo: 'inventario', formato: 'opcion' },
],
    customer: [
        d('name', 'Nombre'),
        d('code', 'Código'),
        d('type', 'Tipo', 'opcion'),
        d('status', 'Estado', 'opcion'),
        d('email', 'Correo'),
        d('phone', 'Teléfono'),
        d('address.street', 'Calle'),
        d('address.city', 'Ciudad'),
        d('address.state', 'Estado (domicilio)'),
        d('address.postalCode', 'Código postal'),
        d('notes', 'Notas'),
        f('taxId', 'RFC'),
        f('fiscalProfile.fiscalRegime', 'Régimen fiscal'),
        f('fiscalProfile.cfdiUse', 'Uso del CFDI'),
        f('fiscalProfile.taxZipCode', 'CP fiscal'),
        f('fiscalProfile.desgloseIeps', 'Desglosa IEPS', 'si-no'),
        c('creditConfig.creditEnabled', 'Crédito', 'si-no'),
        c('creditConfig.creditLimit', 'Límite de crédito', 'dinero'),
        c('creditConfig.creditDays', 'Días de crédito', 'numero'),
    ],
    supplier: [
        d('name', 'Nombre'),
        d('code', 'Código'),
        d('status', 'Estado', 'opcion'),
        d('email', 'Correo'),
        d('phone', 'Teléfono'),
        d('address.street', 'Calle'),
        d('address.city', 'Ciudad'),
        d('address.state', 'Estado (domicilio)'),
        d('address.postalCode', 'Código postal'),
        d('currency', 'Moneda'),
        d('defaultLocationId', 'Sucursal de sus gastos', 'referencia'),
        d('defaultExpenseConceptId', 'Concepto de gasto', 'referencia'),
        d('defaultBusinessLineId', 'Línea de negocio', 'referencia'),
        f('taxId', 'RFC'),
        f('regimenFiscal', 'Régimen fiscal'),
        f('country', 'País'),
        f('foreignTaxId', 'Id. fiscal extranjero'),
        c('creditDays', 'Días de crédito', 'numero'),
    ],
    warehouse: [
        d('name', 'Nombre'),
        d('code', 'Código'),
        d('status', 'Estado', 'opcion'),
        d('locationId', 'Sucursal', 'referencia'),
        d('isDefault', 'Predeterminada', 'si-no'),
        d('type', 'Tipo', 'opcion'),
        d('allowsSale', 'Se vende de ella', 'si-no'),
        d('countsInAvailable', 'Cuenta en lo disponible', 'si-no'),
        d('address', 'Dirección'),
        d('responsibleUserId', 'Responsable', 'referencia'),
        d('usesBins', 'Usa ubicaciones', 'si-no'),
    ],
    company: [
        d('name', 'Nombre'),
        d('isDefault', 'Predeterminada', 'si-no'),
        d('timezone', 'Zona horaria'),
        d('isActive', 'Activa', 'si-no'),
        f('legalName', 'Razón social'),
        f('taxId', 'RFC'),
        f('taxRegime', 'Régimen fiscal'),
        f('expeditionZip', 'CP de expedición'),
        f('estimuloFrontera', 'Estímulo de la frontera', 'si-no'),
    ],
    location: [
        d('name', 'Nombre'),
        d('code', 'Código'),
        d('type', 'Tipo', 'opcion'),
        d('companyId', 'Empresa', 'referencia'),
        d('address.street', 'Calle'),
        d('address.city', 'Ciudad'),
        d('address.state', 'Estado (domicilio)'),
        d('address.zipCode', 'Código postal'),
        d('capabilities.hasPointOfSale', 'Vende (punto de venta)', 'si-no'),
        d('capabilities.hasInventory', 'Tiene inventario', 'si-no'),
        d('capabilities.hasProduction', 'Produce', 'si-no'),
        d('isDefault', 'Predeterminada', 'si-no'),
        d('defaultBusinessLineId', 'Línea de negocio', 'referencia'),
        d('timezone', 'Zona horaria'),
        d('isActive', 'Activa', 'si-no'),
        f('regionFronteriza', 'Región fronteriza'),
    ],
    user: [
        d('firstName', 'Nombre'),
        d('lastName', 'Apellido'),
        d('email', 'Correo'),
        d('phone', 'Teléfono'),
        d('status', 'Estado', 'opcion'),
        d('departmentId', 'Departamento', 'referencia'),
    ],
    // Nunca la contraseña ni su sal. Las listas (roles, sucursales) van por cuántas son: el cambio
    // se ve, aunque no cuáles.
    operator: [
        d('displayName', 'Nombre'),
        d('username', 'Usuario'),
        d('role', 'Rol', 'opcion'),
        d('isActive', 'Activo', 'si-no'),
        d('departmentId', 'Departamento', 'referencia'),
        d('roleIds.length', 'Roles', 'numero'),
        d('locationIds.length', 'Sucursales', 'numero'),
        d('businessLineIds.length', 'Líneas de negocio', 'numero'),
    ],
    recipe: [
        d('outputQuantity', 'Rinde', 'numero'),
        d('notes', 'Notas'),
        d('isActive', 'Activa', 'si-no'),
        // Los renglones no caben en un campo: van resumidos («Azúcar × 2 · Harina × 1»), con
        // `resumenDeIngredientes`. Quien guarda la versión añade `ingredientes` a la respuesta.
        d('ingredientes', 'Ingredientes'),
    ],
    // Se editan en el escritorio: su historial llega con el sync (tanda 4). Los renglones de la
    // lista van por cuántos son.
    price_list: [
        d('name', 'Nombre'),
        d('status', 'Estado', 'opcion'),
        d('isDefault', 'Predeterminada', 'si-no'),
        d('currency', 'Moneda'),
        d('locationId', 'Sucursal', 'referencia'),
        d('mode', 'Cómo calcula', 'opcion'),
        d('formula.base', 'Fórmula: base', 'opcion'),
        d('formula.operation', 'Fórmula: operación', 'opcion'),
        d('formula.value', 'Fórmula: valor', 'numero'),
        d('validFrom', 'Vigente desde'),
        d('validTo', 'Vigente hasta'),
        d('items.length', 'Productos con precio', 'numero'),
    ],
    promotion: [
        d('name', 'Nombre'),
        d('status', 'Estado', 'opcion'),
        d('type', 'Tipo', 'opcion'),
        d('scope', 'Aplica a', 'opcion'),
        d('scopeTargetId', 'A qué', 'referencia'),
        d('percent', 'Porcentaje', 'porcentaje'),
        d('amount', 'Descuento', 'dinero'),
        d('buyQuantity', 'Compra', 'numero'),
        d('payQuantity', 'Paga', 'numero'),
        d('specialPrice', 'Precio especial', 'dinero'),
        d('startDate', 'Desde'),
        d('endDate', 'Hasta'),
        d('priority', 'Prioridad', 'numero'),
    ],
    category: [
        d('name', 'Nombre'),
        d('code', 'Código'),
        d('status', 'Estado', 'opcion'),
        d('parentId', 'Categoría padre', 'referencia'),
        d('businessLineId', 'Línea de negocio', 'referencia'),
        d('displayOrder', 'Orden', 'numero'),
        d('color', 'Color'),
        d('description', 'Descripción'),
    ],
    // ── Catálogos chicos (tanda A, 2026-12-16) ──
    tax: [
        d('name', 'Nombre'),
        d('status', 'Estado', 'opcion'),
        f('kind', 'Tipo', 'opcion'),
        f('rate', 'Tasa', 'porcentaje'),
        f('isIncluded', 'Incluido en el precio', 'si-no'),
        f('satCode', 'Impuesto del SAT'),
        f('satFactor', 'Tipo de factor'),
        f('clave', 'Clave'),
        f('vigenteDesde', 'Vigente desde'),
        d('isDefault', 'Predeterminado', 'si-no'),
    ],
    department: [
        d('name', 'Nombre'),
        d('description', 'Descripción'),
        d('status', 'Estado', 'opcion'),
    ],
    expense_concept: [
        d('name', 'Nombre'),
        d('code', 'Código'),
        d('status', 'Estado', 'opcion'),
        d('group', 'Grupo', 'opcion'),
        d('businessLineId', 'Línea de negocio', 'referencia'),
        d('defaultDepartmentId', 'Departamento', 'referencia'),
        d('offeredAtCash', 'Se ofrece en la caja', 'si-no'),
        d('frequent', 'Frecuente', 'si-no'),
        f('ledgerAccountCode', 'Cuenta contable'),
        f('ledgerAccountCodeCompany', 'Cuenta contable (persona moral)'),
        f('ledgerAccountCodeForeignIndividual', 'Cuenta contable (extranjero persona física)'),
        f('ledgerAccountCodeForeignCompany', 'Cuenta contable (extranjero persona moral)'),
    ],
    business_line: [
        d('name', 'Nombre'),
        d('description', 'Descripción'),
        d('status', 'Estado', 'opcion'),
    ],
    payment_method: [
        d('name', 'Nombre'),
        d('type', 'Tipo', 'opcion'),
        d('status', 'Estado', 'opcion'),
        d('displayOrder', 'Orden', 'numero'),
        f('satFormaPago', 'Forma de pago del SAT'),
        d('settlementAccountId', 'Cuenta donde se deposita', 'referencia'),
    ],
    // El folio actual no entra: cambia con cada documento y ahogaría lo que alguien cambió a mano.
    document_series: [
        d('docType', 'Documento', 'opcion'),
        d('serie', 'Serie'),
        d('scope', 'Alcance', 'opcion'),
        d('scopeKey', 'Para'),
        d('format', 'Formato del folio'),
        d('isActive', 'Activa', 'si-no'),
    ],
    // ── Tanda G1 (2026-12-22) ──
    register: [
        d('name', 'Nombre'),
        d('code', 'Código'),
        d('status', 'Estado', 'opcion'),
        d('location', 'Ubicación'),
        d('description', 'Descripción'),
    ],
    measure_unit: [
        d('name', 'Nombre'),
        d('abbreviation', 'Abreviatura'),
        d('status', 'Estado', 'opcion'),
    ],
    // ── V8 de plan-ventas-completa (2026-12-25) ──
    customer_group: [
        d('nombre', 'Nombre'),
        d('descripcion', 'Descripción'),
        { ruta: 'priceListId', etiqueta: 'Lista de precios', grupo: 'precio', formato: 'referencia' },
        c('paymentTermId', 'Condición de pago', 'referencia'),
        c('topeDeCredito', 'Tope de crédito', 'dinero'),
        d('activo', 'Activo', 'si-no'),
    ],
    payment_term: [
        d('nombre', 'Nombre'),
        c('dias', 'Días de plazo', 'numero'),
        c('descuentoPct', 'Descuento por pronto pago', 'porcentaje'),
        c('diasDescuento', 'Días para el descuento', 'numero'),
        d('activa', 'Activa', 'si-no'),
    ],
    // ── Tanda B (2026-12-16) ──
    bank_account: [
        d('name', 'Nombre'),
        d('kind', 'Tipo', 'opcion'),
        d('status', 'Estado', 'opcion'),
        d('bankName', 'Banco'),
        d('accountNumber', 'Número de cuenta'),
        d('clabe', 'CLABE'),
        d('currency', 'Moneda'),
        d('openingBalance', 'Saldo inicial', 'dinero'),
        d('openingDate', 'Fecha del saldo inicial'),
        d('locationId', 'Sucursal', 'referencia'),
        d('businessLineId', 'Línea de negocio', 'referencia'),
        d('responsibleUserId', 'Responsable', 'referencia'),
        d('fixedFund', 'Fondo fijo', 'dinero'),
        d('maxExpense', 'Gasto máximo', 'dinero'),
        f('ledgerAccountCode', 'Cuenta contable'),
    ],
    reconciliation_rule: [
        d('name', 'Nombre'),
        d('status', 'Estado', 'opcion'),
        d('priority', 'Prioridad', 'numero'),
        d('accountId', 'Cuenta', 'referencia'),
        d('match.descriptionContains', 'Si la descripción dice'),
        d('match.sign', 'Si es', 'opcion'),
        d('match.amountMin', 'Desde', 'dinero'),
        d('match.amountMax', 'Hasta', 'dinero'),
        d('action.type', 'Entonces', 'opcion'),
        d('action.categoryId', 'Categoría', 'referencia'),
        d('action.commissionRate', 'Comisión', 'porcentaje'),
    ],
    // Los permisos no van aquí: se guardan aparte, uno por campo («Permiso: Ver compras»),
    // al guardar la lista completa (`guardarPermisosDelRolSchema`).
    role: [
        d('name', 'Nombre'),
        d('description', 'Descripción'),
        d('isActive', 'Activo', 'si-no'),
    ],
    recurring_expense: [
        d('name', 'Nombre'),
        d('supplierId', 'Proveedor', 'referencia'),
        d('expenseConceptId', 'Concepto de gasto', 'referencia'),
        d('amount', 'Importe', 'dinero'),
        d('currency', 'Moneda'),
        d('everyMonths', 'Cada cuántos meses', 'numero'),
        d('dayOfMonth', 'Día del mes', 'numero'),
        d('dueMode', 'Vencimiento', 'opcion'),
        d('startsOn', 'Empieza'),
        d('pausedAt', 'Pausado desde'),
        d('locationId', 'Sucursal', 'referencia'),
        d('businessLineId', 'Línea de negocio', 'referencia'),
        d('departmentId', 'Departamento', 'referencia'),
        d('bankAccountId', 'Cuenta de pago', 'referencia'),
    ],
    // ── Tanda C (2026-12-16) ──
    // Las listas (qué lleva la etiqueta, qué días se cuenta) se guardan ya en palabras: la nube arma
    // esa vista con `vistaDePlantillaParaHistorial` y `vistaDePlanParaHistorial` (inventory).
    label_template: [
        d('name', 'Nombre'),
        d('widthMm', 'Ancho (mm)', 'numero'),
        d('heightMm', 'Alto (mm)', 'numero'),
        d('columns', 'Columnas', 'numero'),
        d('rows', 'Filas', 'numero'),
        d('queLleva', 'Qué lleva'),
        d('simbologia', 'Código'),
        d('salida', 'Salida'),
        d('priceListId', 'Lista de precios', 'referencia'),
        d('pageSize', 'Hoja', 'opcion'),
        d('marginTopMm', 'Margen de arriba (mm)', 'numero'),
        d('marginLeftMm', 'Margen izquierdo (mm)', 'numero'),
        d('gapXMm', 'Separación horizontal (mm)', 'numero'),
        d('gapYMm', 'Separación vertical (mm)', 'numero'),
    ],
    count_plan: [
        d('name', 'Nombre'),
        d('warehouseId', 'Bodega', 'referencia'),
        d('estrategia', 'Estrategia'),
        d('status', 'Estado', 'opcion'),
        d('frequencyDays.A', 'Clase A cada (días)', 'numero'),
        d('frequencyDays.B', 'Clase B cada (días)', 'numero'),
        d('frequencyDays.C', 'Clase C cada (días)', 'numero'),
        d('categorias', 'Categorías'),
        d('itemsPerRun', 'Productos por tanda', 'numero'),
        d('dias', 'Días'),
        d('includeLastDiscrepancies', 'Agrega lo que tuvo diferencia', 'si-no'),
        d('includeNegatives', 'Agrega lo negativo', 'si-no'),
        d('blind', 'Conteo ciego', 'si-no'),
        d('autoRun', 'Tanda automática', 'si-no'),
        d('assigneeName', 'Cuenta'),
    ],
    ledger_account: [
        d('code', 'Código'),
        d('name', 'Nombre'),
        d('nature', 'Naturaleza', 'opcion'),
        f('satGroupingCode', 'Código agrupador del SAT'),
        d('status', 'Estado', 'opcion'),
    ],
    fixed_asset: [
        d('name', 'Nombre'),
        d('description', 'Descripción'),
        d('assetTypeLabel', 'Tipo'),
        f('moi', 'Monto original (MOI)', 'dinero'),
        f('annualRate', 'Tasa anual', 'porcentaje'),
        d('acquisitionDate', 'Fecha de adquisición'),
        d('inServiceDate', 'En uso desde'),
        d('locationId', 'Sucursal', 'referencia'),
        d('status', 'Estado', 'opcion'),
        d('disposal.date', 'Dado de baja el'),
        f('disposal.proceeds', 'Cobrado en la baja', 'dinero'),
        f('disposal.result', 'Resultado de la baja', 'dinero'),
        f('accounts.asset', 'Cuenta del activo'),
        f('accounts.accumulated', 'Cuenta de depreciación acumulada'),
        f('accounts.expense', 'Cuenta de gasto'),
    ],
};

/** Los filtros que enseña el historial de cada entidad, además de «Todo». */
export const FILTROS_DEL_HISTORIAL: Readonly<Record<EntidadConHistorial, ReadonlyArray<{ readonly grupo: GrupoDeCampo; readonly etiqueta: string }>>> = {
    product: [{ grupo: 'precio', etiqueta: 'Precios' }, { grupo: 'inventario', etiqueta: 'Inventario' }, { grupo: 'datos', etiqueta: 'Datos' }],
    customer: [{ grupo: 'datos', etiqueta: 'Datos' }, { grupo: 'fiscal', etiqueta: 'Fiscal' }, { grupo: 'credito', etiqueta: 'Crédito' }],
    supplier: [{ grupo: 'datos', etiqueta: 'Datos' }, { grupo: 'fiscal', etiqueta: 'Fiscal' }, { grupo: 'credito', etiqueta: 'Crédito' }],
    warehouse: [],
    category: [],
    company: [{ grupo: 'datos', etiqueta: 'Datos' }, { grupo: 'fiscal', etiqueta: 'Fiscal' }],
    location: [{ grupo: 'datos', etiqueta: 'Datos' }, { grupo: 'fiscal', etiqueta: 'Fiscal' }],
    user: [],
    operator: [],
    recipe: [],
    price_list: [],
    promotion: [],
    tax: [{ grupo: 'datos', etiqueta: 'Datos' }, { grupo: 'fiscal', etiqueta: 'Fiscal' }],
    department: [],
    expense_concept: [{ grupo: 'datos', etiqueta: 'Datos' }, { grupo: 'fiscal', etiqueta: 'Contable' }],
    business_line: [],
    payment_method: [],
    document_series: [],
    measure_unit: [],
    customer_group: [{ grupo: 'datos', etiqueta: 'Datos' }, { grupo: 'precio', etiqueta: 'Precio' }, { grupo: 'credito', etiqueta: 'Crédito' }],
    payment_term: [],
    bank_account: [],
    reconciliation_rule: [],
    role: [],
    recurring_expense: [],
    label_template: [],
    count_plan: [],
    ledger_account: [{ grupo: 'datos', etiqueta: 'Datos' }, { grupo: 'fiscal', etiqueta: 'SAT' }],
    fixed_asset: [{ grupo: 'datos', etiqueta: 'Datos' }, { grupo: 'fiscal', etiqueta: 'Contable' }],
    register: [],
};

/** «el producto», «el cliente»…: para «Alta del cliente». */
export const NOMBRE_DE_ENTIDAD: Readonly<Record<EntidadConHistorial, string>> = {
    product: 'producto',
    customer: 'cliente',
    supplier: 'proveedor',
    warehouse: 'bodega',
    category: 'categoría',
    company: 'empresa',
    location: 'sucursal',
    user: 'usuario',
    operator: 'operador',
    recipe: 'receta',
    price_list: 'lista de precios',
    promotion: 'promoción',
    tax: 'impuesto',
    department: 'departamento',
    expense_concept: 'concepto de gasto',
    business_line: 'línea de negocio',
    payment_method: 'método de pago',
    document_series: 'serie',
    measure_unit: 'unidad de medida',
    customer_group: 'grupo de cliente',
    payment_term: 'condición de pago',
    bank_account: 'cuenta',
    reconciliation_rule: 'regla',
    role: 'rol',
    recurring_expense: 'gasto recurrente',
    label_template: 'plantilla',
    count_plan: 'plan de conteo',
    ledger_account: 'cuenta contable',
    fixed_asset: 'activo fijo',
    register: 'caja',
};

const FEMENINAS: ReadonlySet<string> = new Set(['warehouse', 'category', 'company', 'location', 'recipe', 'price_list', 'promotion', 'business_line', 'document_series', 'measure_unit', 'bank_account', 'reconciliation_rule', 'label_template', 'ledger_account', 'register', 'payment_term']);

/** Si el nombre de la entidad va con «la» («la bodega», «la receta»). */
export function esFemenina(entidad: string): boolean {
    return FEMENINAS.has(entidad);
}

/** Los ingredientes de una receta en una línea, para su historial: «Azúcar × 2 · Harina × 1». */
export function resumenDeIngredientes(lines: ReadonlyArray<{ readonly componentName: string; readonly quantity: number }>): string {
    return lines.map((l) => `${l.componentName} × ${Math.round(l.quantity * 10000) / 10000}`).join(' · ');
}

/** «Alta del producto», «Alta de la bodega». */
export function altaDe(entidad: string): string {
    const nombre = NOMBRE_DE_ENTIDAD[entidad as EntidadConHistorial];
    if (!nombre) return 'Alta';
    const femenina = esFemenina(entidad);
    return `Alta ${femenina ? 'de la' : 'del'} ${nombre}`;
}

export function esEntidadConHistorial(valor: string): valor is EntidadConHistorial {
    return Object.prototype.hasOwnProperty.call(CAMPOS_DEL_HISTORIAL, valor);
}

/** Un valor del historial: siempre primitivo, para que se guarde y se compare igual en todas partes. */
export type ValorDelHistorial = string | number | boolean | null;

/** Un campo que cambió en una versión. */
export interface CampoCambiado {
    readonly ruta: string;
    readonly etiqueta: string;
    readonly grupo: GrupoDeCampo;
    readonly formato: FormatoDeCampo;
    readonly antes: ValorDelHistorial;
    readonly despues: ValorDelHistorial;
    /**
     * Para `referencia`: el nombre de lo referido (la categoría «Abarrotes», no su id). Lo pone la
     * nube al leer; si lo referido ya no existe, queda `null` y se enseña el id.
     */
    readonly antesTexto?: string | null;
    readonly despuesTexto?: string | null;
}

function leerRuta(objeto: unknown, ruta: string): unknown {
    let actual: unknown = objeto;
    for (const parte of ruta.split('.')) {
        if (actual === null || actual === undefined || typeof actual !== 'object') return undefined;
        actual = (actual as Record<string, unknown>)[parte];
    }
    return actual;
}

/** Lleva un valor a la forma en que se guarda: vacío y ausente son lo mismo (`null`). */
export function normalizarValor(valor: unknown, formato: FormatoDeCampo): ValorDelHistorial {
    if (valor === undefined || valor === null) return null;
    if (formato === 'si-no') return Boolean(valor);
    if (formato === 'dinero' || formato === 'numero' || formato === 'porcentaje') {
        const n = typeof valor === 'number' ? valor : Number(valor);
        return Number.isFinite(n) ? Math.round(n * 1e6) / 1e6 : null;
    }
    const texto = typeof valor === 'string' ? valor.trim() : String(valor);
    return texto === '' ? null : texto;
}

/**
 * Los campos que cambiaron entre dos versiones de una entidad, en el orden de `campos`. Si no
 * cambió nada que importe, la lista sale vacía y no se registra versión en el historial.
 */
export function diferenciasDeCampos(
    antes: unknown,
    despues: unknown,
    campos: ReadonlyArray<CampoDelHistorial>,
): CampoCambiado[] {
    const cambios: CampoCambiado[] = [];
    for (const c of campos) {
        const a = normalizarValor(leerRuta(antes, c.ruta), c.formato);
        const d = normalizarValor(leerRuta(despues, c.ruta), c.formato);
        if (a === d) continue;
        cambios.push({ ruta: c.ruta, etiqueta: c.etiqueta, grupo: c.grupo, formato: c.formato, antes: a, despues: d });
    }
    return cambios;
}

/** Los grupos que toca una versión (para filtrar el historial). */
export function gruposDelCambio(campos: ReadonlyArray<Pick<CampoCambiado, 'grupo'>>): GrupoDeCampo[] {
    return [...new Set(campos.map((c) => c.grupo))];
}

/** Qué pasó en una versión. */
export type MotivoDelCambio = 'alta' | 'edicion' | 'fusion' | 'compra' | 'sistema';

/** De dónde vino un cambio. */
export interface OrigenDelCambio {
    /** `web` (la nube), `escritorio` (una caja, por el sync) o `sistema` (lo hizo Pittaj solo). */
    readonly tipo: 'web' | 'escritorio' | 'sistema';
    /** El id del equipo, si vino de una caja. */
    readonly dispositivo: string | null;
    /** El nombre del equipo para enseñarlo («Caja 2»), si se conoce. */
    readonly dispositivoNombre?: string | null;
}

/** Una versión del historial (un «commit»). */
export interface CambioDeEntidad {
    readonly id: string;
    /** Qué entidad cambió (`product`, `customer`…; ver `EntidadConHistorial`). */
    readonly entidad: string;
    readonly entidadId: string;
    /** La versión de la entidad que dejó este cambio, si se sabe. */
    readonly version: number | null;
    readonly motivo: MotivoDelCambio;
    readonly campos: ReadonlyArray<CampoCambiado>;
    readonly quien: { readonly id: string | null; readonly nombre: string | null };
    readonly origen: OrigenDelCambio;
    readonly documento: DocumentoEnlazado | null;
    /** Cuándo pasó (en la caja, si vino de una). */
    readonly ocurrioEn: string;
    /** Cuándo lo supo la nube. Distinto de `ocurrioEn` = se hizo sin internet (la «rama»). */
    readonly recibidoEn: string;
}

/** GET /api/historial/:entidad/:id (y, del producto, GET /api/products/:id/historial). */
export interface HistorialDeEntidadResponse {
    readonly cambios: ReadonlyArray<CambioDeEntidad>;
    /**
     * Desde cuándo se guardan cambios en este negocio. Lo anterior no existe y la pantalla lo dice
     * en una línea, en vez de fingir que el producto nunca cambió.
     */
    readonly registroDesde: string | null;
    /** Hay más versiones que las que vinieron (se piden con `antesDe`). */
    readonly hayMas: boolean;
}

/** Cuánto tiempo puede separar `ocurrioEn` de `recibidoEn` sin que se dibuje como rama. */
export const MARGEN_DE_RAMA_MS = 2 * 60 * 1000;

/** Si una versión se hizo sin internet: la nube la conoció bastante después de que pasó. */
export function esRama(cambio: Pick<CambioDeEntidad, 'ocurrioEn' | 'recibidoEn'>): boolean {
    const o = Date.parse(cambio.ocurrioEn);
    const r = Date.parse(cambio.recibidoEn);
    return Number.isFinite(o) && Number.isFinite(r) && r - o > MARGEN_DE_RAMA_MS;
}
