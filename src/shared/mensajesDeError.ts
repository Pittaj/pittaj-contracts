/**
 * @fileoverview Un error, en palabras del dueño del negocio.
 *
 * La prueba en stage (27–29 dic) encontró, en tres pantallas distintas, el mismo texto sobre la
 * barra roja:
 *
 *   [ { "code": "invalid_type", "expected": "number", "received": "undefined", "path": [ "version" ] } ]
 *
 * Es el `message` de un `ZodError`: zod lo arma con el JSON de sus issues. Llegaba por dos caminos
 * —la web valida con zod antes de mandar, y la nube contestaba «Required» y «Validation error»— y
 * había **54 copias** de la función que convierte un error del API en texto, una por pantalla, de
 * las que solo Caja traducía.
 *
 * Aquí vive la traducción una sola vez, para las dos puntas:
 *
 * - la **nube** la usa al contestar un error de validación, así que el escritorio —que enseña el
 *   texto de la nube— la recibe ya escrita;
 * - la **web** la usa en el cliente HTTP (todo error que llega) y en el `message` de sus propios
 *   `ZodError`.
 *
 * Nada de esto inventa: un mensaje propio en español (el `.refine` de un schema, el de un error de
 * dominio) pasa tal cual. Solo se reescribe lo que zod o un framework dicen en inglés.
 *
 * @module Contracts/Shared/MensajesDeError
 */

/** Lo que nos importa de un issue de zod (v3), sin depender de zod. */
export interface IssueDeValidacion {
    readonly code?: string;
    readonly message?: string;
    readonly path?: ReadonlyArray<string | number>;
    readonly minimum?: number | bigint;
    readonly maximum?: number | bigint;
    readonly type?: string;
    readonly received?: unknown;
    readonly validation?: unknown;
}

/**
 * Cómo se llama cada campo, con su artículo. Lo que no está aquí sale como «el campo "x"»: se
 * entiende menos, pero no miente.
 */
export const NOMBRES_DE_CAMPO: Readonly<Record<string, string>> = {
    version: 'la versión',
    baseVersion: 'la versión',
    id: 'el identificador',
    name: 'el nombre',
    nombre: 'el nombre',
    firstName: 'el nombre',
    lastName: 'el apellido',
    fullName: 'el nombre',
    legalName: 'la razón social',
    razonSocial: 'la razón social',
    taxId: 'el RFC',
    rfc: 'el RFC',
    taxRegime: 'el régimen fiscal',
    regimen: 'el régimen fiscal',
    zip: 'el código postal',
    zipCode: 'el código postal',
    postalCode: 'el código postal',
    expeditionZip: 'el código postal',
    cp: 'el código postal',
    email: 'el correo',
    phone: 'el teléfono',
    password: 'la contraseña',
    username: 'el usuario',
    street: 'la calle',
    city: 'la ciudad',
    state: 'el estado',
    country: 'el país',
    code: 'el código',
    sku: 'el SKU',
    barcode: 'el código de barras',
    description: 'la descripción',
    notes: 'las notas',
    reason: 'el motivo',
    quantity: 'la cantidad',
    pieces: 'las piezas',
    unitPrice: 'el precio',
    price: 'el precio',
    cost: 'el costo',
    unitCost: 'el costo',
    amount: 'el monto',
    amountPaid: 'el monto pagado',
    total: 'el total',
    discountPercent: 'el descuento',
    discount: 'el descuento',
    denomination: 'la denominación',
    cashToDeposit: 'lo que se deposita',
    currency: 'la moneda',
    exchangeRate: 'el tipo de cambio',
    date: 'la fecha',
    dueDate: 'el vencimiento',
    customerId: 'el cliente',
    supplierId: 'el proveedor',
    productId: 'el producto',
    companyId: 'la empresa',
    locationId: 'la sucursal',
    warehouseId: 'el almacén',
    categoryId: 'la categoría',
    roleId: 'el rol',
    paymentMethod: 'la forma de pago',
    paymentMethodId: 'la forma de pago',
    lines: 'los renglones',
    items: 'los renglones',
};

/** «la versión» → «La versión». */
function conMayuscula(texto: string): string {
    return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** El campo del issue en palabras, con el renglón si lo trae («el precio del renglón 2»). */
export function nombreDelCampo(path: ReadonlyArray<string | number> | undefined): string | null {
    if (!path?.length) return null;
    let campo: string | null = null;
    let renglon: number | null = null;
    for (let i = path.length - 1; i >= 0; i--) {
        const parte = path[i];
        if (campo === null && typeof parte === 'string') campo = parte;
        else if (campo !== null && typeof parte === 'number') {
            renglon = parte;
            break;
        }
    }
    if (campo === null) return null;
    const nombre = NOMBRES_DE_CAMPO[campo] ?? `el campo «${campo}»`;
    return renglon === null ? nombre : `${nombre} del renglón ${renglon + 1}`;
}

/**
 * Los mensajes que zod pone por su cuenta empiezan así. Un mensaje que no empiece así lo escribió
 * alguien a propósito (un `.min(1, 'Escribe el nombre')`) y se respeta.
 */
const PREFIJOS_DE_ZOD = [
    'Required',
    'Invalid',
    'Expected',
    'String must',
    'Number must',
    'Array must',
    'Set must',
    'Date must',
    'Unrecognized key',
    'Too small',
    'Too big',
];

function esMensajeDeZod(message: string | undefined): boolean {
    if (!message) return true;
    return PREFIJOS_DE_ZOD.some((p) => message.startsWith(p));
}

/** Un issue de zod, en una frase. */
export function fraseDeIssue(issue: IssueDeValidacion): string {
    const campo = nombreDelCampo(issue.path);

    // Un mensaje propio, en español, ya dice lo que hay que hacer.
    if (!esMensajeDeZod(issue.message)) return issue.message!;

    // La versión no la escribe nadie: falta porque la pantalla se quedó con datos viejos.
    if (issue.path?.some((p) => p === 'version' || p === 'baseVersion')) {
        return 'La pantalla no trae la versión del registro: recárgala e inténtalo de nuevo.';
    }

    const sujeto = campo ? conMayuscula(campo) : 'Un dato';
    const falta =
        issue.message === 'Required' ||
        (issue.code === 'invalid_type' && (issue.received === 'undefined' || issue.received === 'null'));
    if (falta) return campo ? `Falta ${campo}.` : 'Falta un dato.';

    switch (issue.code) {
        case 'too_small':
            if (issue.type === 'string') {
                return Number(issue.minimum) === 1
                    ? `Falta ${campo ?? 'un dato'}.`
                    : `${sujeto} necesita al menos ${issue.minimum} caracteres.`;
            }
            if (issue.type === 'array') return `${sujeto} necesita al menos ${issue.minimum}.`;
            return `${sujeto} debe ser ${issue.minimum} o más.`;
        case 'too_big':
            if (issue.type === 'string') return `${sujeto} admite hasta ${issue.maximum} caracteres.`;
            if (issue.type === 'array') return `${sujeto} admite hasta ${issue.maximum}.`;
            return `${sujeto} no puede pasar de ${issue.maximum}.`;
        case 'invalid_string':
            if (issue.validation === 'email') return `${sujeto} no tiene la forma de un correo (nombre@dominio).`;
            return `${sujeto} no tiene el formato correcto.`;
        case 'invalid_enum_value':
            return `${sujeto} no es una de las opciones.`;
        case 'invalid_date':
            return `${sujeto} no es una fecha válida.`;
        case 'unrecognized_keys':
            return 'La pantalla mandó un dato que el servidor no conoce: recárgala e inténtalo de nuevo.';
        default:
            return `${sujeto} no tiene un valor válido.`;
    }
}

/** Todos los issues, en frases seguidas y sin repetir. */
export function frasesDeValidacion(issues: ReadonlyArray<IssueDeValidacion>): string {
    const frases = [...new Set(issues.map(fraseDeIssue).filter(Boolean))];
    return frases.length > 0 ? frases.join(' ') : 'Revisa los datos.';
}

/** Mensajes generales que llegan en inglés (frameworks, zod), en español. */
const GENERALES: ReadonlyArray<readonly [RegExp, string]> = [
    [/^validation (error|failed)\.?$/i, 'Revisa los datos'],
    [/^(bad request|invalid request|invalid input)\.?$/i, 'Revisa los datos'],
    [/^internal server error\.?$/i, 'Algo falló en el servidor; inténtalo de nuevo'],
    [/^not found\.?$/i, 'No se encontró'],
    [/^unauthorized\.?$/i, 'Tu sesión terminó; vuelve a entrar'],
    [/^forbidden\.?$/i, 'No tienes permiso para hacer esto'],
    [/^(failed to fetch|network ?error|load failed)\.?$/i, 'No hay conexión con el servidor'],
];

/**
 * El texto de un error del API, legible. Devuelve `null` si no hay texto.
 *
 * - Un `ZodError` serializado (empieza con `[` o `{` y son issues) → frases.
 * - Un mensaje suelto de zod («Required», «Expected number, received string») → frase.
 * - Un mensaje general en inglés («Validation error») → español.
 * - El prefijo crudo del PAC («La solicitud no es válida.: …») → dice que fue el PAC.
 * - Todo lo demás pasa tal cual.
 */
export function humanizarMensajeDeApi(crudo: string | null | undefined, campo?: string): string | null {
    if (crudo == null) return null;
    const texto = crudo.trim();
    if (!texto) return null;

    if (texto.startsWith('[') || texto.startsWith('{')) {
        try {
            const leido = JSON.parse(texto) as unknown;
            const lista = (Array.isArray(leido) ? leido : [leido]) as IssueDeValidacion[];
            const issues = lista.filter((i) => i && typeof i === 'object' && (i.code || i.message));
            if (issues.length > 0) return frasesDeValidacion(issues);
        } catch {
            // No es JSON: sigue abajo.
        }
        return texto;
    }

    for (const [patron, enEspanol] of GENERALES) if (patron.test(texto)) return enEspanol;

    if (esMensajeDeZod(texto)) {
        return fraseDeIssue({ message: texto, path: campo ? [campo] : undefined });
    }

    const pac = /^La solicitud no es válida\.?:\s*/;
    if (pac.test(texto)) return `El PAC rechazó la solicitud: ${texto.replace(pac, '')}`;

    return texto;
}

/** El sobre de error de la API, en lo que importa aquí. */
export interface SobreDeError {
    message?: string | null;
    errors?: Array<{ field?: string; message?: string; code?: string; [k: string]: unknown }> | null;
    [k: string]: unknown;
}

/**
 * El sobre `{ message, errors }` con cada texto legible. Lo demás (códigos, campos, `data`) queda
 * igual: quien decide por `code` sigue decidiendo igual.
 */
export function humanizarSobreDeError<T extends SobreDeError>(sobre: T): T {
    const errors = Array.isArray(sobre.errors)
        ? sobre.errors.map((e) =>
              e && typeof e === 'object' && typeof e.message === 'string'
                  ? { ...e, message: humanizarMensajeDeApi(e.message, e.field) ?? e.message }
                  : e,
          )
        : sobre.errors;
    const message =
        typeof sobre.message === 'string' ? (humanizarMensajeDeApi(sobre.message) ?? sobre.message) : sobre.message;
    return { ...sobre, message, errors };
}
