"use strict";
/**
 * Portal del Paciente (mi.salufile.com): el CONTRATO común entre el servidor
 * del portal (Identity) y los puentes de cada app (SaluFile, SaluFirst,
 * SaluFact), más las guardas que impiden que salga lo que no debe.
 *
 * Cómo funciona (plan del 2026-11-27):
 *   - El paciente inicia sesión en Identity (lista de cuentas de pacientes,
 *     aparte de la de profesionales). Identity saca su `pacienteId` de la
 *     sesión, NUNCA de lo que mande el navegador.
 *   - Identity llama al puente de cada app (`portalPacienteBridge`, endpoint
 *     HTTP no público: solo lo invoca la cuenta de Identity, como el borrado
 *     en cadena) con una `PeticionPuente`.
 *   - Cada app responde con una PROYECCIÓN por lista blanca: construye cada
 *     `ElementoPortal` campo a campo. Nunca copia un documento entero.
 *   - Antes de devolver nada, la app pasa su respuesta por
 *     `exigirRespuestaLimpia`, y sus pruebas la pasan por
 *     `buscarCentinela` con un paciente de prueba que lleva el CENTINELA en
 *     todos los campos, incluidas las notas confidenciales.
 *
 * Lo que NUNCA sale (lista de `CAMPOS_PROHIBIDOS`): las notas confidenciales
 * de cada médico, notas internas, análisis de IA, etiquetas, datos fiscales
 * internos, rutas y URLs permanentes de Storage, tokens. Y, mientras la
 * historia clínica no se active (sección `historia`, fase 7: interruptor general
 * y de cada clínica), tampoco el contenido clínico de los episodios.
 */
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.validarPeticion = exports.textoPortal = exports.fechaPortal = exports.soloCampos = exports.exigirRespuestaLimpia = exports.RespuestaNoLimpia = exports.revisarRespuesta = exports.buscarCentinela = exports.CAMPOS_SOLO_HISTORIA = exports.CAMPOS_PROHIBIDOS = exports.CENTINELA = exports.leerRefPortal = exports.refPortal = exports.SECCIONES_APAGADAS = exports.SECCIONES_POR_APP = exports.APPS_PORTAL = exports.PUENTE_PORTAL = exports.VERSION_CONTRATO_PORTAL = void 0;
__exportStar(require("./cuenta"), exports);
__exportStar(require("./perfiles"), exports);
__exportStar(require("./historia"), exports);
/** Versión del contrato. Un puente rechaza una petición de otra versión. */
exports.VERSION_CONTRATO_PORTAL = 1;
/** Nombre del endpoint de cada app. */
exports.PUENTE_PORTAL = 'portalPacienteBridge';
exports.APPS_PORTAL = ['salufile', 'salufirst', 'salufact'];
/** Qué sirve cada app. Una petición de otra sección a esa app es un error. */
exports.SECCIONES_POR_APP = {
    salufile: ['mensajes', 'citas', 'recetas', 'documentos', 'consentimientos', 'salud', 'clinicas', 'accesos', 'historia'],
    salufirst: ['mensajes', 'consultas', 'documentos'],
    salufact: ['mensajes', 'facturas'],
};
/**
 * Secciones que ningún puente sirve aún. La historia clínica ya se sirve (fase 7,
 * 2026-11-30): la encienden el interruptor general de Identity y el de cada
 * clínica (`ConfigPortalClinica.historia`), y el puente lo vuelve a comprobar.
 */
exports.SECCIONES_APAGADAS = [];
/**
 * Referencia opaca de un elemento: las partes (ids) en base64url. No es un
 * secreto: el puente vuelve a comprobar SIEMPRE que lo referido es del
 * paciente de la sesión. Sirve para que el navegador no maneje rutas.
 */
function refPortal(...partes) {
    const texto = JSON.stringify(partes.map((p) => String(p)));
    const b64 = typeof btoa === 'function'
        ? btoa(unescape(encodeURIComponent(texto)))
        : Buffer.from(texto, 'utf8').toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
exports.refPortal = refPortal;
/** Las partes de una referencia de `refPortal`, o null si no lo es (o no tiene `n` partes). */
function leerRefPortal(ref, n) {
    if (typeof ref !== 'string' || !ref || ref.length > 600 || !/^[A-Za-z0-9_-]+$/.test(ref))
        return null;
    try {
        const b64 = ref.replace(/-/g, '+').replace(/_/g, '/');
        const texto = typeof atob === 'function'
            ? decodeURIComponent(escape(atob(b64)))
            : Buffer.from(b64, 'base64').toString('utf8');
        const partes = JSON.parse(texto);
        if (!Array.isArray(partes) || partes.some((p) => typeof p !== 'string' || !p))
            return null;
        if (n !== undefined && partes.length !== n)
            return null;
        return partes;
    }
    catch {
        return null;
    }
}
exports.leerRefPortal = leerRefPortal;
// ─── Guardas ────────────────────────────────────────────────────────────────
/**
 * Texto que las pruebas de cada puente ponen en TODOS los campos de un
 * paciente de prueba (y en sus notas confidenciales). Si aparece en una
 * respuesta, algo se ha colado.
 */
exports.CENTINELA = 'CENTINELA-PORTAL-NO-DEBE-SALIR';
/**
 * Nombres de campo que no pueden aparecer en NINGUNA respuesta del portal,
 * de ninguna app, en ninguna sección. Se comparan tal cual (sensible a
 * mayúsculas) con cada clave del objeto de respuesta, a cualquier profundidad.
 * Si un día hace falta una de estas palabras con otro significado, se cambia
 * el nombre en la proyección, no esta lista.
 */
exports.CAMPOS_PROHIBIDOS = [
    // Confidencial de cada médico (SaluFile) y su residuo de FileMaker.
    'confidential_notes', 'confidentialContent', 'isConfidential', 'Confidencial', 'confidencial',
    // Notas internas del centro.
    'internalNotes', 'notasInternas', 'notasMedico', 'doctorNotes',
    // Análisis de IA (SaluFile, SaluFirst).
    'aiAnalysis', 'aiSummary', 'previousAiSummary', 'historiaClinica', 'previousHistoriaClinica', 'aiExcludedAttachments',
    // Etiquetas y seguimiento interno.
    'tagsByPro', 'tagNames', 'participatingPros', 'patient_tags', 'patient_followups',
    // Contenido bruto de FileMaker.
    'legacy_fm_data',
    // Datos fiscales y de cobro internos (SaluFact, SaluFirst).
    'pacienteInterno', 'xmlRegistro', 'xmlFirmado', 'cuentaStripe', 'comision', 'comisionCents',
    'cuentasBancarias', 'notasBancarias',
    // Rutas, URLs permanentes y secretos de acceso.
    'storagePath', 'pdfStoragePath', 'downloadUrl', 'pdfUrl', 'firebaseStorageDownloadTokens',
    'acceptCode', 'rejectCode', 'confirmationToken', 'cancellationToken', 'reportAccessToken',
    // Datos que identifican al personal en los registros técnicos.
    'ipAddress', 'userAgent',
];
/**
 * Campos de contenido clínico (nombres internos de SaluFile): solo pueden
 * salir en la sección `historia` con `historiaActiva`. El puente de la historia
 * proyecta con otros nombres (`apartados`), así que en la práctica no salen nunca.
 */
exports.CAMPOS_SOLO_HISTORIA = [
    'medicalData', 'soap', 'typeData', 'historySnapshot', 'currentHistory', 'personalHistory',
    'examination', 'diagnosis', 'diagnosisCodes', 'transcripcionesVideollamada', 'cuestionarioRespuestas',
];
function recorrer(valor, ruta, visita, clave = null, vistos = new Set()) {
    visita(valor, ruta, clave);
    if (valor && typeof valor === 'object') {
        if (vistos.has(valor))
            return;
        vistos.add(valor);
        if (Array.isArray(valor)) {
            valor.forEach((v, i) => recorrer(v, `${ruta}[${i}]`, visita, null, vistos));
        }
        else {
            for (const [k, v] of Object.entries(valor)) {
                recorrer(v, ruta ? `${ruta}.${k}` : k, visita, k, vistos);
            }
        }
    }
}
/** Dónde aparece el CENTINELA (en valores o en claves). Vacío = limpio. */
function buscarCentinela(respuesta) {
    const rutas = [];
    recorrer(respuesta, '', (v, ruta, clave) => {
        if (typeof v === 'string' && v.includes(exports.CENTINELA))
            rutas.push(ruta || '(raíz)');
        else if (clave && clave.includes(exports.CENTINELA))
            rutas.push(ruta);
    });
    return rutas;
}
exports.buscarCentinela = buscarCentinela;
/**
 * Revisa una respuesta de puente: centinela, campos prohibidos y, fuera de
 * `historia` (o con `historia` apagada), contenido clínico.
 */
function revisarRespuesta(respuesta, opciones = {}) {
    const hallazgos = buscarCentinela(respuesta).map((ruta) => ({ ruta, motivo: 'centinela' }));
    const permiteClinico = opciones.seccion === 'historia' && opciones.historiaActiva === true;
    const prohibidos = new Set(exports.CAMPOS_PROHIBIDOS);
    const soloHistoria = new Set(exports.CAMPOS_SOLO_HISTORIA);
    recorrer(respuesta, '', (_v, ruta, clave) => {
        if (!clave)
            return;
        if (prohibidos.has(clave))
            hallazgos.push({ ruta, motivo: 'campo_prohibido' });
        else if (!permiteClinico && soloHistoria.has(clave))
            hallazgos.push({ ruta, motivo: 'campo_solo_historia' });
    });
    return hallazgos;
}
exports.revisarRespuesta = revisarRespuesta;
class RespuestaNoLimpia extends Error {
    constructor(hallazgos) {
        // El mensaje lleva rutas y motivos, nunca los valores (pueden ser datos de salud).
        super(`Respuesta del portal bloqueada: ${hallazgos.map((h) => `${h.ruta} (${h.motivo})`).join(', ')}`);
        this.name = 'RespuestaNoLimpia';
        this.hallazgos = hallazgos;
    }
}
exports.RespuestaNoLimpia = RespuestaNoLimpia;
/**
 * Lo llama cada puente justo antes de responder: si hay algo que no debe
 * salir, lanza y no sale NADA (mejor una sección vacía que una fuga).
 */
function exigirRespuestaLimpia(respuesta, opciones = {}) {
    const hallazgos = revisarRespuesta(respuesta, opciones);
    if (hallazgos.length)
        throw new RespuestaNoLimpia(hallazgos);
    return respuesta;
}
exports.exigirRespuestaLimpia = exigirRespuestaLimpia;
// ─── Ayudas para proyectar ──────────────────────────────────────────────────
/**
 * Copia SOLO los campos nombrados (lista blanca). Lo que no esté en la lista
 * no pasa, aunque se añada al documento el día de mañana.
 */
function soloCampos(origen, campos) {
    const salida = {};
    if (!origen)
        return salida;
    for (const c of campos) {
        if (Object.prototype.hasOwnProperty.call(origen, c) && origen[c] !== undefined)
            salida[c] = origen[c];
    }
    return salida;
}
exports.soloCampos = soloCampos;
/**
 * Fecha a ISO: Timestamp de Firestore (`toDate`, `seconds`, `_seconds`),
 * Date, número (ms) o texto ya ISO. Lo que no se entiende → null.
 */
function fechaPortal(valor) {
    if (valor == null || valor === '')
        return null;
    if (typeof valor === 'string') {
        if (/^\d{4}-\d{2}-\d{2}$/.test(valor))
            return valor;
        const d = new Date(valor);
        return Number.isNaN(d.getTime()) ? null : d.toISOString();
    }
    if (valor instanceof Date)
        return Number.isNaN(valor.getTime()) ? null : valor.toISOString();
    if (typeof valor === 'number')
        return Number.isFinite(valor) ? new Date(valor).toISOString() : null;
    if (typeof valor === 'object') {
        const v = valor;
        if (typeof v.toDate === 'function')
            return fechaPortal(v.toDate());
        const s = v.seconds ?? v._seconds;
        if (typeof s === 'number')
            return new Date(s * 1000).toISOString();
    }
    return null;
}
exports.fechaPortal = fechaPortal;
/** Texto para el portal: recortado, sin espacios sobrantes; vacío → null. */
function textoPortal(valor, max = 500) {
    if (valor == null)
        return null;
    const t = String(valor).replace(/\s+/g, ' ').trim();
    if (!t)
        return null;
    return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}
exports.textoPortal = textoPortal;
/** ¿Es una petición válida de este contrato para esta app? Devuelve el error o null. */
function validarPeticion(p, app) {
    const x = p;
    if (!x || typeof x !== 'object')
        return { codigo: 'argumento', mensaje: 'Petición vacía' };
    if (x.v !== exports.VERSION_CONTRATO_PORTAL)
        return { codigo: 'version', mensaje: `Versión de contrato no admitida: ${String(x.v)}` };
    if (!['resumen', 'listar', 'descargar', 'accion'].includes(String(x.operacion)))
        return { codigo: 'argumento', mensaje: 'Operación desconocida' };
    if (typeof x.pacienteId !== 'string' || !x.pacienteId)
        return { codigo: 'argumento', mensaje: 'Falta el paciente' };
    if (!Array.isArray(x.clinicaIds) || x.clinicaIds.some((c) => typeof c !== 'string' || !c))
        return { codigo: 'argumento', mensaje: 'Clínicas no válidas' };
    if (typeof x.solicitudId !== 'string' || !x.solicitudId)
        return { codigo: 'argumento', mensaje: 'Falta la solicitud' };
    if (x.operacion === 'listar') {
        if (!x.seccion || !exports.SECCIONES_POR_APP[app].includes(x.seccion))
            return { codigo: 'seccion', mensaje: `Sección no disponible en ${app}` };
        if (exports.SECCIONES_APAGADAS.includes(x.seccion))
            return { codigo: 'no_permitido', mensaje: 'Sección no activa' };
    }
    if ((x.operacion === 'descargar' || x.operacion === 'accion') && (typeof x.ref !== 'string' || !x.ref)) {
        return { codigo: 'argumento', mensaje: 'Falta la referencia' };
    }
    if (x.traducirA != null && (x.operacion !== 'descargar' || typeof x.traducirA !== 'string' || !/^[a-z]{2}$/.test(x.traducirA))) {
        return { codigo: 'argumento', mensaje: 'Idioma de traducción no válido' };
    }
    return null;
}
exports.validarPeticion = validarPeticion;
//# sourceMappingURL=index.js.map