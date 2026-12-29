import { describe, it, expect } from 'vitest';
import { updateLocationSchema } from '../../src/location/schemas/updateLocation.schema';

/**
 * QA 2026-12-29: la sucursal que nace en el alta no tiene dirección, y antes se guardaba
 * «Por definir» como si fuera dato. Calle, ciudad y estado pueden ir vacíos; escritos, se validan.
 */
describe('dirección de la sucursal', () => {
    const conDireccion = (address: Record<string, unknown>) =>
        updateLocationSchema.safeParse({ version: 1, address: { country: 'MX', ...address } });

    it('acepta calle, ciudad y estado vacíos', () => {
        const r = conDireccion({ street: '', city: '', state: '' });
        expect(r.success).toBe(true);
    });

    it('si faltan, quedan como texto vacío', () => {
        const r = conDireccion({});
        expect(r.success).toBe(true);
        expect(r.success && r.data.address).toMatchObject({ street: '', city: '', state: '' });
    });

    it('escritos, siguen pidiendo su largo mínimo', () => {
        expect(conDireccion({ street: 'Av', city: 'Pachuca', state: 'Hidalgo' }).success).toBe(false);
        expect(conDireccion({ street: 'Av. Juárez 10', city: 'Pachuca', state: 'Hidalgo' }).success).toBe(true);
    });

    it('el país sigue siendo obligatorio', () => {
        expect(updateLocationSchema.safeParse({ version: 1, address: { street: '', city: '', state: '', country: '' } }).success).toBe(false);
    });
});
