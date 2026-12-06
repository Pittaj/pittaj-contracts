/**
 * @fileoverview Respuestas de la conversión en lote de comprobantes a compras.
 * @module Contracts/Purchase/Responses/CfdiBatch
 */

/**
 * Por qué un comprobante no puede convertirse solo.
 *
 * No son errores: son decisiones que le tocan al usuario. La pantalla las enseña para que las
 * resuelva o las deje para después, y el lote sigue adelante con el resto.
 */
export const MOTIVOS_DE_ATENCION = [
    /** Conceptos que nunca se le habían comprado a ese emisor y no emparejan con ningún producto. */
    'CONCEPTOS_SIN_EMPAREJAR',
    /** El RFC del emisor no corresponde a ningún proveedor dado de alta. */
    'PROVEEDOR_DESCONOCIDO',
    /**
     * Ya existe una compra con ese mismo comprobante.
     *
     * 🔴 Es el que evita el desastre callado: sin esta comprobación, el lote duplica una compra
     * que alguien capturó a mano la semana pasada y el inventario acaba con mercancía que nunca
     * llegó. Se detecta por UUID y por folio del proveedor.
     */
    'YA_CAPTURADO',
    /** El comprobante ya no está en «sin capturar»: alguien lo vinculó o lo descartó. */
    'NO_ESTA_PENDIENTE',
    /**
     * D1 · La compra que saldría no suma el `Total` del CFDI: trae un impuesto que Pittaj no leyó
     * (o un CFDI en otra moneda sin tipo de cambio). No se convierte; `cuadre.motivo` dice cuánto.
     */
    'NO_CUADRA_CON_EL_CFDI',
] as const;

export type MotivoDeAtencion = (typeof MOTIVOS_DE_ATENCION)[number];

/**
 * Un concepto del comprobante, ya resuelto por el servidor.
 *
 * La vista previa los devuelve **listos para mandarse de vuelta** en la conversión. Podría no
 * hacerlo y obligar al cliente a emparejar comprobante por comprobante contra `/cfdi-match`, pero
 * eso son cien peticiones para un lote de cien y, peor, abre la puerta a que lo que se convierte
 * no sea lo que la pantalla enseñó.
 */
export interface CfdiBatchResolvedConcepto {
    readonly conceptoKey: string;
    readonly claveProdServ: string;
    readonly claveUnidad: string | null;
    readonly noIdentificacion: string | null;
    readonly descripcion: string;
    readonly cantidad: number;
    readonly valorUnitario: number;
    readonly importe: number;
    readonly descuento: number;
    readonly taxRate: number;
    /** IVA trasladado del concepto, como lo trae el comprobante (ver `tasaDelRenglonDelCfdi`). */
    readonly taxAmount?: number | null;
    readonly iepsAmount?: number | null;
    readonly iepsFactor?: 'Tasa' | 'Cuota' | null;
    readonly iepsTasaOCuota?: number | null;
    readonly ivaBase?: number | null;
    readonly ivaFactor?: 'Tasa' | 'Exento' | null;
    readonly objetoImp?: string | null;

    readonly productId: string | null;
    /** Con qué se emparejó, para poder explicarlo en la pantalla. */
    readonly matchedProductName: string | null;
    readonly isDocumentCharge: boolean;
    readonly createProduct: boolean;

    // ── La sugerencia (2026-09-21): un candidato con porcentaje que la persona acepta ──
    //
    // Cuando `productId` es nulo pero hay `suggestedProductId`, la pantalla lo prellena y lo dice
    // («Azucar Moreno · 91 % · se parece a como te lo factura Bimbo»). Aceptarlo mueve el id a
    // `productId`; el lote no sigue con sugerencias sin aceptar.
    readonly suggestedProductId?: string | null;
    readonly suggestedProductName?: string | null;
    /** Parecido 0–100. */
    readonly matchScore?: number | null;
    /** El alias por el que pegó, si fue por cómo te lo factura otro proveedor. */
    readonly matchedAlias?: string | null;
    readonly matchedAliasSupplierRfc?: string | null;
    readonly matchedAliasSupplierName?: string | null;
    /** BARCODE · NAME · ALIAS · LEARNED · SUGGESTED · NONE: para decir de dónde salió. */
    readonly matchedBy?: import('../cfdiMatching.js').CfdiMatchSource;

    // ── U-T2 · En qué unidad del producto entra (solo si hay producto) ──
    /** La alterna propuesta; nulo = la base. Se manda de vuelta como `unitName` para confirmarla. */
    readonly unitName?: string | null;
    readonly unitFactor?: number;
    /** RECORDADA · BASE · NOMBRE · SIN_DATO: los dos últimos conviene que alguien los mire. */
    readonly unitMatchedBy?: import('../unidadDelConcepto.js').UnidadDelConceptoPor | null;
    /** Las alternas del producto que se compran (la base siempre se puede): de aquí se elige. */
    readonly unitOptions?: readonly { readonly name: string; readonly factor: number }[];
}

/** Un comprobante del lote, ya evaluado. */
export interface CfdiBatchPreviewItem {
    readonly cfdiId: string;
    readonly uuid: string;
    readonly issuerName: string;
    readonly issuerRfc: string;
    readonly folio: string | null;
    readonly issuedAt: string;
    readonly total: number;

    /** El proveedor que corresponde al RFC, si existe. */
    readonly supplierId: string | null;
    readonly supplierName: string | null;
    /**
     * El uso que declaró el receptor en el XML (G01 mercancías, G03 gastos en general…). Se enseña
     * en «Revisar mercancía o gasto» porque es la pista que el SAT ya da (2026-10-04).
     */
    readonly usoCfdi: string | null;
    /**
     * Lo que el proveedor propone cuando le compras gasto (F6.3): concepto, línea y sucursal. Null
     * si no hay proveedor dado de alta. Es lo que «del proveedor» enseña en la tabla de revisar.
     */
    readonly omisiones: {
        readonly expenseConceptId: string | null;
        readonly businessLineId: string | null;
        readonly locationId: string | null;
    } | null;

    readonly conceptos: number;
    readonly emparejados: number;
    readonly sinEmparejar: number;
    /** Conceptos que no son un producto (flete, maniobras): entran como cargo del documento. */
    readonly cargos: number;

    /**
     * Naturaleza sugerida, no decidida.
     *
     * Si ninguno de sus conceptos empareja con un producto y el emisor nunca te ha vendido
     * mercancía, lo más probable es que sea un gasto. Se dice para que no sorprenda; el usuario
     * puede cambiarlo.
     */
    readonly kindSugerido: 'INVENTORY' | 'EXPENSE';

    /** Vacío = se convierte solo. Con algo dentro = pide una decisión. */
    readonly motivos: readonly MotivoDeAtencion[];
    /**
     * D1 · El candado: lo que sumaría la compra contra el `Total` del CFDI (en pesos). Opcional
     * para no romper a quien no lo lee.
     */
    readonly cuadre?: {
        readonly cuadra: boolean;
        readonly diferencia: number;
        readonly totalDeLaCompra: number;
        readonly motivo: string | null;
    };
    /**
     * plan-orden-de-compra-aparte C3c · Las órdenes abiertas del proveedor que piden estos
     * productos, la que más conceptos cubre primero. La pantalla propone la primera («De la orden
     * OC-…»); aceptarla manda `purchaseOrderId` y cada `purchaseOrderLineId` de su `asignacion`.
     * Ausente = el servidor no lo sabe (viejo, o sin proveedor).
     */
    readonly ordenesQueCuadran?: readonly import('../../purchase-order/ordenesQueCuadran.js').OrdenQueCuadra[];
    /** Si el motivo es `YA_CAPTURADO`, la compra que ya lo ampara. */
    readonly compraExistente: { readonly id: string; readonly purchaseNumber: string } | null;

    /** Los conceptos ya resueltos, tal cual hay que devolverlos para convertir. */
    readonly conceptosResueltos: readonly CfdiBatchResolvedConcepto[];
}

export interface CfdiBatchPreviewResponse {
    readonly items: readonly CfdiBatchPreviewItem[];
    /** Cuántos se crean sin que nadie toque nada. */
    readonly listos: number;
    /** Cuántos piden una decisión. */
    readonly conAtencion: number;
    readonly conceptosTotales: number;
    readonly conceptosEmparejados: number;
    /** Suma de los que están listos: lo que de verdad se va a crear. */
    readonly importeListos: number;
    /**
     * Conceptos distintos que habría que dar de alta como producto.
     *
     * Es el número que decide si conviene encender «dar de alta los faltantes»: tres es una
     * factura con novedades, ciento veinte es un catálogo que se va a llenar de basura.
     */
    readonly productosPorCrear: number;
}

/** Qué pasó con cada comprobante del lote. */
export interface CfdiBatchResultItem {
    readonly cfdiId: string;
    readonly uuid: string;
    readonly issuerName: string;
    /** Presente si se creó. */
    readonly purchaseId: string | null;
    readonly purchaseNumber: string | null;
    readonly total: number;
    /**
     * D5 · La naturaleza con la que nació y el mes en que vive (`YYYY-MM`, el del comprobante): un
     * gasto se busca en Compras › Gastos de ese mes, no en Órdenes de compra.
     */
    readonly kind?: 'INVENTORY' | 'EXPENSE' | 'FIXED_ASSET' | null;
    readonly mes?: string | null;
    /** Vacío si se creó; si no, por qué se quedó fuera. */
    readonly motivos: readonly MotivoDeAtencion[];
    /** El detalle legible cuando el comprobante falló por algo que no es una decisión del usuario. */
    readonly error: string | null;
}

export interface CreatePurchasesFromCfdiBatchResponse {
    readonly items: readonly CfdiBatchResultItem[];
    readonly creadas: number;
    readonly omitidos: number;
    /** Suma de las compras creadas. */
    readonly importeCreado: number;
    /**
     * Equivalencias concepto→producto aprendidas en este lote.
     *
     * Se devuelve porque se enseña: es lo que convence a alguien de emparejar bien la primera
     * vez, al ver que el mes siguiente hay menos excepciones.
     */
    readonly equivalenciasAprendidas: number;
}
