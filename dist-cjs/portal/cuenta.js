"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.configPortalDe = exports.CONFIG_PORTAL_POR_DEFECTO = exports.APPS_DEL_PORTAL = exports.motivosContrasenaPortal = exports.LARGO_MAXIMO_CONTRASENA_PORTAL = exports.LARGO_MINIMO_CONTRASENA_PORTAL = exports.formatoCodigoPortal = exports.esCodigoPortal = exports.normalizarCodigoPortal = exports.LARGO_CODIGO_PORTAL = exports.ALFABETO_CODIGO_PORTAL = exports.emailDeCuentaPortal = exports.documentoDeCuenta = exports.DOMINIO_CUENTAS_PORTAL = exports.TENANT_PACIENTES = void 0;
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
const identificador_1 = require("../identificador");
/** Lista de cuentas de pacientes en Identity Platform (`identity-44874`). */
exports.TENANT_PACIENTES = 'pacientes-65lnv';
/** Dominio de las direcciones técnicas. No tiene MX: nada se envía allí. */
exports.DOMINIO_CUENTAS_PORTAL = 'cuentas.mi.salufile.com';
const PREFIJO_HUELLA = 'salu-portal-cuenta:';
function hex(bytes) {
    return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}
/** El documento tal como se guarda en la ficha (mayúsculas, sin separadores, DNI con 8 cifras). */
function documentoDeCuenta(documento) {
    return (0, identificador_1.canonizarIdentificador)(documento);
}
exports.documentoDeCuenta = documentoDeCuenta;
/**
 * Dirección técnica de la cuenta de un documento. Asíncrona porque usa Web
 * Crypto (navegador y Node ≥ 20 tienen `crypto.subtle`). Sin documento → null.
 */
async function emailDeCuentaPortal(documento) {
    const canon = documentoDeCuenta(documento);
    if (!canon)
        return null;
    const sutil = globalThis.crypto?.subtle;
    if (!sutil)
        throw new Error('Este navegador no permite calcular la huella del documento (Web Crypto).');
    const datos = new TextEncoder().encode(`${PREFIJO_HUELLA}${canon}`);
    const huella = hex(await sutil.digest('SHA-256', datos)).slice(0, 40);
    return `p${huella}@${exports.DOMINIO_CUENTAS_PORTAL}`;
}
exports.emailDeCuentaPortal = emailDeCuentaPortal;
// ─── Códigos de un solo uso (alta, contraseña olvidada, cambio de contacto) ──
/** Sin I, L, O, 0 ni 1: se confunden al dictarlos o copiarlos. */
exports.ALFABETO_CODIGO_PORTAL = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
exports.LARGO_CODIGO_PORTAL = 8;
/** Lo que teclea el paciente, a la forma guardada: mayúsculas, sin espacios ni guiones. */
function normalizarCodigoPortal(valor) {
    return String(valor || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
exports.normalizarCodigoPortal = normalizarCodigoPortal;
/** ¿Tiene la forma de un código (8 caracteres del alfabeto)? */
function esCodigoPortal(valor) {
    const c = normalizarCodigoPortal(valor);
    return c.length === exports.LARGO_CODIGO_PORTAL && [...c].every((x) => exports.ALFABETO_CODIGO_PORTAL.includes(x));
}
exports.esCodigoPortal = esCodigoPortal;
/** Para enseñarlo o dictarlo: `ABCD-EF23`. */
function formatoCodigoPortal(valor) {
    const c = normalizarCodigoPortal(valor);
    return c.length === exports.LARGO_CODIGO_PORTAL ? `${c.slice(0, 4)}-${c.slice(4)}` : c;
}
exports.formatoCodigoPortal = formatoCodigoPortal;
// ─── Contraseña ──────────────────────────────────────────────────────────────
exports.LARGO_MINIMO_CONTRASENA_PORTAL = 8;
exports.LARGO_MAXIMO_CONTRASENA_PORTAL = 128;
/**
 * Motivos por los que una contraseña no vale (vacío = vale). La misma regla en
 * el formulario y en el servidor. Mínimo 8, como el resto de la suite; además
 * no puede ser el documento ni ser solo letras o solo números.
 */
function motivosContrasenaPortal(contrasena, documento) {
    const p = String(contrasena || '');
    const motivos = [];
    if (p.length < exports.LARGO_MINIMO_CONTRASENA_PORTAL)
        motivos.push('corta');
    if (p.length > exports.LARGO_MAXIMO_CONTRASENA_PORTAL)
        motivos.push('larga');
    const canon = documentoDeCuenta(documento);
    if (canon && normalizarCodigoPortal(p).includes(canon))
        motivos.push('es_el_documento');
    if (p && (/^[^0-9]*$/.test(p) || /^[0-9]*$/.test(p)))
        motivos.push('solo_un_tipo');
    return motivos;
}
exports.motivosContrasenaPortal = motivosContrasenaPortal;
exports.APPS_DEL_PORTAL = ['salufile', 'salufirst', 'salufact'];
exports.CONFIG_PORTAL_POR_DEFECTO = {
    activo: false, apps: { salufile: false, salufirst: false, salufact: false }, codigoSinSms: 'presencial', historia: false,
};
/** Lee la configuración de un tenant con sus valores por defecto. */
function configPortalDe(tenant) {
    const p = (tenant && tenant.portalPaciente) || {};
    const a = (p.apps && typeof p.apps === 'object' ? p.apps : {});
    const apps = { salufile: a.salufile === true, salufirst: a.salufirst === true, salufact: a.salufact === true };
    return {
        activo: apps.salufile || apps.salufirst || apps.salufact,
        apps,
        codigoSinSms: p.codigoSinSms === 'email' ? 'email' : 'presencial',
        historia: apps.salufile && p.historia === true,
    };
}
exports.configPortalDe = configPortalDe;
//# sourceMappingURL=cuenta.js.map