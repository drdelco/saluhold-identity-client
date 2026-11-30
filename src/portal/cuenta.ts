/**
 * La cuenta de acceso del paciente al portal (mi.salufile.com): reglas que
 * comparten el navegador y el servidor.
 *
 * Decisiones de Diego (2026-11-27):
 *   - Las cuentas de pacientes viven en Identity, en una lista APARTE de la de
 *     profesionales: el tenant `TENANT_PACIENTES` de Identity Platform.
 *   - El usuario es el DOCUMENTO de la ficha (DNI, NIE, pasaporte…), nunca el
 *     email, que en una familia se comparte.
 *
 * Firebase exige que el usuario de una cuenta con contraseña sea un email, así
 * que la cuenta lleva una dirección TÉCNICA sacada del documento: la huella
 * SHA-256 del documento canónico, en un dominio que no recibe correo. El
 * navegador la calcula a partir de lo que teclea el paciente, sin preguntar al
 * servidor (preguntar serviría para sondear qué documentos tienen cuenta), y
 * el servidor la calcula igual al crear la cuenta. El documento no viaja en
 * claro dentro de la cuenta ni aparece en ninguna dirección.
 */
import { canonizarIdentificador } from '../identificador';

/** Lista de cuentas de pacientes en Identity Platform (`identity-44874`). */
export const TENANT_PACIENTES = 'pacientes-65lnv';

/** Dominio de las direcciones técnicas. No tiene MX: nada se envía allí. */
export const DOMINIO_CUENTAS_PORTAL = 'cuentas.mi.salufile.com';

const PREFIJO_HUELLA = 'salu-portal-cuenta:';

function hex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** El documento tal como se guarda en la ficha (mayúsculas, sin separadores, DNI con 8 cifras). */
export function documentoDeCuenta(documento: string | null | undefined): string {
  return canonizarIdentificador(documento);
}

/**
 * Dirección técnica de la cuenta de un documento. Asíncrona porque usa Web
 * Crypto (navegador y Node ≥ 20 tienen `crypto.subtle`). Sin documento → null.
 */
export async function emailDeCuentaPortal(documento: string | null | undefined): Promise<string | null> {
  const canon = documentoDeCuenta(documento);
  if (!canon) return null;
  const sutil = (globalThis as { crypto?: Crypto }).crypto?.subtle;
  if (!sutil) throw new Error('Este navegador no permite calcular la huella del documento (Web Crypto).');
  const datos = new TextEncoder().encode(`${PREFIJO_HUELLA}${canon}`);
  const huella = hex(await sutil.digest('SHA-256', datos)).slice(0, 40);
  return `p${huella}@${DOMINIO_CUENTAS_PORTAL}`;
}

// ─── Códigos de un solo uso (alta, contraseña olvidada, cambio de contacto) ──

/** Sin I, L, O, 0 ni 1: se confunden al dictarlos o copiarlos. */
export const ALFABETO_CODIGO_PORTAL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const LARGO_CODIGO_PORTAL = 8;

/** Lo que teclea el paciente, a la forma guardada: mayúsculas, sin espacios ni guiones. */
export function normalizarCodigoPortal(valor: string | null | undefined): string {
  return String(valor || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** ¿Tiene la forma de un código (8 caracteres del alfabeto)? */
export function esCodigoPortal(valor: string | null | undefined): boolean {
  const c = normalizarCodigoPortal(valor);
  return c.length === LARGO_CODIGO_PORTAL && [...c].every((x) => ALFABETO_CODIGO_PORTAL.includes(x));
}

/** Para enseñarlo o dictarlo: `ABCD-EF23`. */
export function formatoCodigoPortal(valor: string | null | undefined): string {
  const c = normalizarCodigoPortal(valor);
  return c.length === LARGO_CODIGO_PORTAL ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}

// ─── Contraseña ──────────────────────────────────────────────────────────────

export const LARGO_MINIMO_CONTRASENA_PORTAL = 8;
export const LARGO_MAXIMO_CONTRASENA_PORTAL = 128;

export type MotivoContrasena = 'corta' | 'larga' | 'es_el_documento' | 'solo_un_tipo';

/**
 * Motivos por los que una contraseña no vale (vacío = vale). La misma regla en
 * el formulario y en el servidor. Mínimo 8, como el resto de la suite; además
 * no puede ser el documento ni ser solo letras o solo números.
 */
export function motivosContrasenaPortal(contrasena: string, documento?: string | null): MotivoContrasena[] {
  const p = String(contrasena || '');
  const motivos: MotivoContrasena[] = [];
  if (p.length < LARGO_MINIMO_CONTRASENA_PORTAL) motivos.push('corta');
  if (p.length > LARGO_MAXIMO_CONTRASENA_PORTAL) motivos.push('larga');
  const canon = documentoDeCuenta(documento);
  if (canon && normalizarCodigoPortal(p).includes(canon)) motivos.push('es_el_documento');
  if (p && (/^[^0-9]*$/.test(p) || /^[0-9]*$/.test(p))) motivos.push('solo_un_tipo');
  return motivos;
}

// ─── Configuración del portal en cada clínica (tenant de Identity) ──────────

/** Las apps que pueden abrir el portal de una clínica (0.20.0). */
export type AppDelPortal = 'salufile' | 'salufirst' | 'salufact';
export const APPS_DEL_PORTAL: readonly AppDelPortal[] = ['salufile', 'salufirst', 'salufact'];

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

export const CONFIG_PORTAL_POR_DEFECTO: ConfigPortalClinica = {
  activo: false, apps: { salufile: false, salufirst: false, salufact: false }, codigoSinSms: 'presencial', historia: false,
};

/** Lee la configuración de un tenant con sus valores por defecto. */
export function configPortalDe(tenant: { portalPaciente?: { apps?: Partial<Record<AppDelPortal, unknown>> | null; codigoSinSms?: unknown; historia?: unknown } | null } | null | undefined): ConfigPortalClinica {
  const p = (tenant && tenant.portalPaciente) || {};
  const a = (p.apps && typeof p.apps === 'object' ? p.apps : {}) as Partial<Record<AppDelPortal, unknown>>;
  const apps = { salufile: a.salufile === true, salufirst: a.salufirst === true, salufact: a.salufact === true };
  return {
    activo: apps.salufile || apps.salufirst || apps.salufact,
    apps,
    codigoSinSms: p.codigoSinSms === 'email' ? 'email' : 'presencial',
    historia: apps.salufile && p.historia === true,
  };
}
