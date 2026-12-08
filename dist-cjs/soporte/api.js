"use strict";
// api.ts — las callables DEL USUARIO del soporte unificado y la subida de
// adjuntos por URL firmada.
//
// El SDK no sabe cómo llama cada app a Identity: recibe `llamar(nombre, datos)`
// y lo usa tal cual. En las apps:
//
//   const api = crearApiSoporte((nombre, datos) =>
//     httpsCallable(identityFunctions, nombre)(datos).then((r) => r.data));
//
// Las callables de superadmin (`soporteAdmin*`) NO están aquí: las usa solo el
// panel de Identity.
Object.defineProperty(exports, "__esModule", { value: true });
exports.subirAdjunto = exports.subirConPut = exports.ErrorSubidaSoporte = exports.AdjuntoNoValido = exports.validarAdjuntos = exports.validarAdjunto = exports.tipoDeAdjunto = exports.MAX_ADJUNTOS_SOPORTE = exports.MAX_BYTES_ADJUNTO_SOPORTE = exports.TIPOS_ADJUNTO_SOPORTE = exports.crearApiSoporte = exports.CALLABLES_SOPORTE = void 0;
/** Nombre de cada callable del usuario en Identity. */
exports.CALLABLES_SOPORTE = {
    crear: 'soporteCrear',
    misTickets: 'soporteMisTickets',
    ver: 'soporteVer',
    responder: 'soporteResponder',
    cerrar: 'soporteCerrar',
    salu: 'soporteSalu',
    firmarSubida: 'soporteFirmarSubida',
    adjunto: 'soporteAdjunto',
};
function crearApiSoporte(llamar) {
    const C = exports.CALLABLES_SOPORTE;
    return {
        crear: (datos) => llamar(C.crear, datos),
        misTickets: async (app) => {
            const r = (await llamar(C.misTickets, { app })) ?? {};
            const tickets = Array.isArray(r.tickets) ? r.tickets : [];
            const sinLeer = typeof r.sinLeer === 'number' ? r.sinLeer : tickets.filter((t) => t.sinLeerUsuario).length;
            return { tickets, sinLeer };
        },
        ver: (ticketId) => llamar(C.ver, { ticketId }),
        responder: (ticketId, mensaje, adjuntos) => llamar(C.responder, { ticketId, mensaje, adjuntos }),
        cerrar: (ticketId) => llamar(C.cerrar, { ticketId }),
        salu: (app, resuelto) => llamar(C.salu, { app, resuelto }),
        firmarSubida: (datos) => llamar(C.firmarSubida, datos),
        adjunto: (ticketId, mensajeId, indice) => llamar(C.adjunto, { ticketId, mensajeId, indice }),
    };
}
exports.crearApiSoporte = crearApiSoporte;
// ─── Adjuntos ────────────────────────────────────────────────────────────────
/** Tipos admitidos (el servidor los vuelve a comprobar por sus primeros bytes). */
exports.TIPOS_ADJUNTO_SOPORTE = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'];
exports.MAX_BYTES_ADJUNTO_SOPORTE = 8 * 1024 * 1024;
exports.MAX_ADJUNTOS_SOPORTE = 5;
const TIPO_POR_EXTENSION = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    pdf: 'application/pdf',
};
/**
 * Tipo MIME admitido del archivo, o `null`. Si el navegador no da tipo (pasa
 * con algunos PDF en Windows), decide la extensión.
 */
function tipoDeAdjunto(nombre, tipo) {
    const t = (tipo || '').toLowerCase().trim();
    if (t === 'image/jpg' || t === 'image/pjpeg')
        return 'image/jpeg';
    if (exports.TIPOS_ADJUNTO_SOPORTE.includes(t))
        return t;
    if (t)
        return null;
    const ext = (nombre || '').toLowerCase().split('.').pop() || '';
    return TIPO_POR_EXTENSION[ext] ?? null;
}
exports.tipoDeAdjunto = tipoDeAdjunto;
/** Motivo por el que un archivo no se puede adjuntar, o `null` si vale. */
function validarAdjunto(archivo) {
    if (!tipoDeAdjunto(archivo.name, archivo.type))
        return 'tipo';
    if (!archivo.size || archivo.size <= 0)
        return 'vacio';
    if (archivo.size > exports.MAX_BYTES_ADJUNTO_SOPORTE)
        return 'tamano';
    return null;
}
exports.validarAdjunto = validarAdjunto;
/**
 * Reparte una selección entre los que valen y los que no, teniendo en cuenta
 * los que ya hay en el mensaje (tope de 5).
 */
function validarAdjuntos(archivos, yaHay = 0) {
    const validos = [];
    const rechazados = [];
    for (const archivo of archivos) {
        const motivo = validarAdjunto(archivo);
        if (motivo)
            rechazados.push({ archivo, motivo });
        else if (yaHay + validos.length >= exports.MAX_ADJUNTOS_SOPORTE)
            rechazados.push({ archivo, motivo: 'demasiados' });
        else
            validos.push(archivo);
    }
    return { validos, rechazados };
}
exports.validarAdjuntos = validarAdjuntos;
/** Un adjunto que no se puede subir. `motivo` dice por qué. */
class AdjuntoNoValido extends Error {
    constructor(motivo, nombre) {
        super(`Adjunto no válido (${motivo}): ${nombre}`);
        this.name = 'AdjuntoNoValido';
        this.motivo = motivo;
    }
}
exports.AdjuntoNoValido = AdjuntoNoValido;
/** El PUT a la URL firmada no ha salido. */
class ErrorSubidaSoporte extends Error {
    constructor(estado, detalle) {
        super(detalle);
        this.name = 'ErrorSubidaSoporte';
        this.estado = estado;
    }
}
exports.ErrorSubidaSoporte = ErrorSubidaSoporte;
/** Cabeceras que el navegador pone él y no deja poner (las firmadas se reenvían todas las demás). */
const CABECERAS_DEL_NAVEGADOR = new Set(['host', 'content-length', 'connection']);
/**
 * PUT por defecto: con XMLHttpRequest (para tener progreso) y, si no existe,
 * con `fetch`. Reenvía TODAS las cabeceras de la firma: si falta una de las
 * firmadas, Cloud Storage responde 400.
 */
const subirConPut = (url, cabeceras, archivo, onProgreso) => {
    const XHR = globalThis.XMLHttpRequest;
    if (!XHR) {
        return fetch(url, { method: 'PUT', headers: cabeceras, body: archivo }).then((r) => {
            if (!r.ok)
                throw new ErrorSubidaSoporte(r.status, `La subida respondió ${r.status}`);
            onProgreso?.(1);
        });
    }
    return new Promise((resolve, reject) => {
        const xhr = new XHR();
        xhr.open('PUT', url);
        for (const [k, v] of Object.entries(cabeceras || {})) {
            if (CABECERAS_DEL_NAVEGADOR.has(k.toLowerCase()))
                continue;
            xhr.setRequestHeader(k, v);
        }
        if (onProgreso && xhr.upload) {
            xhr.upload.onprogress = (e) => {
                if (e.lengthComputable && e.total > 0)
                    onProgreso(Math.min(1, e.loaded / e.total));
            };
        }
        xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
                onProgreso?.(1);
                resolve();
            }
            else {
                reject(new ErrorSubidaSoporte(xhr.status, `La subida respondió ${xhr.status}`));
            }
        };
        xhr.onerror = () => reject(new ErrorSubidaSoporte(null, 'Fallo de red al subir el archivo'));
        xhr.onabort = () => reject(new ErrorSubidaSoporte(null, 'Subida cancelada'));
        xhr.send(archivo);
    });
};
exports.subirConPut = subirConPut;
/**
 * Valida, pide la firma (`soporteFirmarSubida`) y sube el archivo. Devuelve lo
 * que hay que mandar en `adjuntos` al crear o responder.
 */
async function subirAdjunto(api, archivo, opciones = {}) {
    const nombre = (opciones.nombre || archivo.name || 'adjunto').trim() || 'adjunto';
    const motivo = validarAdjunto({ name: nombre, type: archivo.type, size: archivo.size });
    if (motivo)
        throw new AdjuntoNoValido(motivo, nombre);
    const tipo = tipoDeAdjunto(nombre, archivo.type);
    const firma = await api.firmarSubida({ nombre, tipo, bytes: archivo.size });
    if (!firma || !firma.url || !firma.ruta)
        throw new ErrorSubidaSoporte(null, 'La firma de la subida llegó incompleta');
    const subir = opciones.subir ?? exports.subirConPut;
    await subir(firma.url, firma.cabeceras || {}, archivo, opciones.onProgreso);
    return { ruta: firma.ruta, nombre };
}
exports.subirAdjunto = subirAdjunto;
//# sourceMappingURL=api.js.map