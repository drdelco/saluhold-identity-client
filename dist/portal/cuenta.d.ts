/** Lista de cuentas de pacientes en Identity Platform (`identity-44874`). */
export declare const TENANT_PACIENTES = "pacientes-65lnv";
/** Dominio de las direcciones técnicas. No tiene MX: nada se envía allí. */
export declare const DOMINIO_CUENTAS_PORTAL = "cuentas.mi.salufile.com";
/** El documento tal como se guarda en la ficha (mayúsculas, sin separadores, DNI con 8 cifras). */
export declare function documentoDeCuenta(documento: string | null | undefined): string;
/**
 * Dirección técnica de la cuenta de un documento. Asíncrona porque usa Web
 * Crypto (navegador y Node ≥ 20 tienen `crypto.subtle`). Sin documento → null.
 */
export declare function emailDeCuentaPortal(documento: string | null | undefined): Promise<string | null>;
/** Sin I, L, O, 0 ni 1: se confunden al dictarlos o copiarlos. */
export declare const ALFABETO_CODIGO_PORTAL = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export declare const LARGO_CODIGO_PORTAL = 8;
/** Lo que teclea el paciente, a la forma guardada: mayúsculas, sin espacios ni guiones. */
export declare function normalizarCodigoPortal(valor: string | null | undefined): string;
/** ¿Tiene la forma de un código (8 caracteres del alfabeto)? */
export declare function esCodigoPortal(valor: string | null | undefined): boolean;
/** Para enseñarlo o dictarlo: `ABCD-EF23`. */
export declare function formatoCodigoPortal(valor: string | null | undefined): string;
export declare const LARGO_MINIMO_CONTRASENA_PORTAL = 8;
export declare const LARGO_MAXIMO_CONTRASENA_PORTAL = 128;
export type MotivoContrasena = 'corta' | 'larga' | 'es_el_documento' | 'solo_un_tipo';
/**
 * Motivos por los que una contraseña no vale (vacío = vale). La misma regla en
 * el formulario y en el servidor. Mínimo 8, como el resto de la suite; además
 * no puede ser el documento ni ser solo letras o solo números.
 */
export declare function motivosContrasenaPortal(contrasena: string, documento?: string | null): MotivoContrasena[];
/** Las apps que pueden abrir el portal de una clínica (0.20.0). */
export type AppDelPortal = 'salufile' | 'salufirst' | 'salufact';
export declare const APPS_DEL_PORTAL: readonly AppDelPortal[];
/**
 * `tenants/{id}.portalPaciente`. Lo activa el ADMINISTRADOR de la clínica
 * (Diego, D11) desde CADA app, y cada app abre solo lo suyo (Diego,
 * 2026-11-28: «que se pueda abrir el portal sólo vía SaluFirst y SaluFact; sólo
 * se tendrá acceso a los datos aportados desde esas apps y no al resto»):
 * `apps.salufile`, `apps.salufirst`, `apps.salufact`. El superadmin lo ve y lo
 * cambia todo. `activo` = alguna app lo tiene abierto (no se guarda).
 */
export interface ConfigPortalClinica {
    activo: boolean;
    apps: Record<AppDelPortal, boolean>;
    /**
     * Si la clínica no tiene cuenta de Mensatek, cómo llega el código de alta a
     * distancia: por el email de la ficha (riesgo de buzones compartidos
     * asumido) o solo en persona.
     */
    codigoSinSms: 'email' | 'presencial';
    /**
     * Fase 7 (Diego, 2026-11-30): la clínica enseña a sus pacientes su historia
     * de SaluFile (evolutivos, informes firmados y solicitudes). Solo cuenta con
     * `apps.salufile` abierto, y además tiene que estar encendido el interruptor
     * general de la plataforma (`system_config/portal.historiaActiva` de Identity).
     */
    historia: boolean;
}
export declare const CONFIG_PORTAL_POR_DEFECTO: ConfigPortalClinica;
/** Lee la configuración de un tenant con sus valores por defecto. */
export declare function configPortalDe(tenant: {
    portalPaciente?: {
        apps?: Partial<Record<AppDelPortal, unknown>> | null;
        codigoSinSms?: unknown;
        historia?: unknown;
    } | null;
} | null | undefined): ConfigPortalClinica;
//# sourceMappingURL=cuenta.d.ts.map