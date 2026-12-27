/**
 * Cómo se agrupan y se leen los permisos en la ficha del rol (tanda B de
 * `ingenieria/tipos-de-pantalla.md`): por **app de la suite**, no por el módulo técnico del código, y
 * cuáles conviene vigilar. Lo usan la ficha de la web y las cifras del carril en la nube.
 *
 * Gemela en el escritorio: `Pittaj.Application/Identity/AgrupacionDePermisos.cs` (pittaj-native).
 * Si agregas un `module` o cambias una regla aquí, cámbiala allá también.
 */

/** La app de la suite a la que pertenece cada `module` del catálogo de permisos. */
const APP_DEL_MODULO: Readonly<Record<string, string>> = {
    app: 'Entrar a las apps',
    checkout: 'Caja', cash: 'Caja', 'pos-ticket': 'Caja', 'pos-session': 'Caja', 'cash-closure': 'Caja',
    pv: 'Trastienda',
    sales: 'Ventas', customer: 'Ventas', 'sales-order': 'Ventas', quotation: 'Ventas', invoice: 'Ventas',
    purchases: 'Compras', purchase: 'Compras', 'purchase-order': 'Compras', supplier: 'Compras',
    'supplier-note': 'Compras', 'expense-concept': 'Compras', 'scheduled-payment': 'Compras',
    inventory: 'Inventario', stock: 'Inventario', product: 'Inventario', category: 'Inventario', 'measure-unit': 'Inventario',
    manufacturing: 'Producción',
    banking: 'Bancos', 'bank-account': 'Bancos', 'bank-statement': 'Bancos', 'bank-transaction': 'Bancos',
    'bank-transfer': 'Bancos', 'reconciliation-rule': 'Bancos',
    accounting: 'Contabilidad',
    fiscal: 'Fiscal',
    org: 'Organización', user: 'Organización', role: 'Organización', company: 'Organización', location: 'Organización',
    department: 'Organización', 'business-line': 'Organización', tax: 'Organización', 'document-series': 'Organización',
    'payment-method': 'Organización', invitation: 'Organización',
    reports: 'Reportes',
};

/** El orden en que se enseñan las apps: el de la barra de la suite. */
export const ORDEN_DE_APPS_DE_PERMISOS: ReadonlyArray<string> = [
    'Entrar a las apps', 'Caja', 'Trastienda', 'Ventas', 'Compras', 'Inventario', 'Producción',
    'Bancos', 'Contabilidad', 'Fiscal', 'Organización', 'Reportes',
];

export function appDelPermiso(module: string): string {
    return APP_DEL_MODULO[module] ?? module;
}

/**
 * Los permisos que conviene vigilar al dar un rol: los que cancelan, borran, anulan, devuelven
 * dinero, cambian precios o autorizan en la caja. La ficha los marca y el carril los resume.
 */
export function esPermisoDeCuidado(code: string): boolean {
    return /(^|[.\-_])(cancel|delete|void|refund|supervisor|manual-price|update_price|discount|discount-total|adjust|apply)(\b|$)|\.costs$/.test(code)
        && !/\.view$/.test(code);
}

/** Si el permiso solo deja ver (para decir «solo ve» o «edita» por app). */
export function esPermisoDeSoloVer(code: string): boolean {
    return /\.(view|read|access)$/.test(code) || /^reports\./.test(code);
}
