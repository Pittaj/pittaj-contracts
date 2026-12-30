/** Respuesta del endpoint POST /api/auth/register. */
export interface RegisterResponse {
    readonly userId: string;
    readonly email: string;
    readonly tenantId?: string;
    readonly requiresEmailVerification: boolean;
    readonly message: string;
    /**
     * Si el correo de verificación salió. `false` cuando el envío falló o no hay proveedor de correo:
     * la pantalla no debe decir «te enviamos un enlace» (QA de stage, 2026-12-28). Ausente en
     * respuestas viejas: se toma como enviado.
     */
    readonly correoEnviado?: boolean;
}
