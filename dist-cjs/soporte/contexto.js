"use strict";
// contexto.ts — el contexto técnico que acompaña a un ticket.
//
// Solo lo de la lista cerrada de `ContextoTecnico`: versión, ruta, navegador,
// pantalla, zona, idioma, roles, plan y los últimos errores de la página.
// NADA de datos personales: la ruta va sin parámetros de consulta (ni de la
// URL ni del hash, donde las apps llevan ids: `#tareas?tarea=…`), y de los
// errores se guarda el mensaje recortado, sin la traza.
//
// Uso en una app, una vez al arrancar:
//
//   registrarErroresRecientes();
//
// y al montar el centro de soporte:
//
//   contexto={() => contextoTecnico({ appVersion: VERSION, build: null, roles, plan })}
Object.defineProperty(exports, "__esModule", { value: true });
exports.registrarErroresRecientes = exports.limpiarErroresRecientes = exports.erroresRecientes = exports.anotarError = exports.textoDeError = exports.contextoTecnico = exports.plataformaDe = exports.navegadorDeUserAgent = exports.rutaSinConsulta = void 0;
const tipos_1 = require("./tipos");
function entornoNavegador() {
    const g = globalThis;
    const w = typeof g.window !== 'undefined' ? g.window : null;
    return {
        location: w?.location ?? null,
        navigator: g.navigator ?? null,
        screen: w?.screen ?? null,
        innerWidth: w?.innerWidth,
        innerHeight: w?.innerHeight,
        devicePixelRatio: w?.devicePixelRatio,
    };
}
/** Quita `?…` de un trozo de URL. */
function sinConsulta(trozo) {
    const i = trozo.indexOf('?');
    return i >= 0 ? trozo.slice(0, i) : trozo;
}
/** Ruta + hash, sin parámetros de consulta en ninguno de los dos. */
function rutaSinConsulta(pathname, hash) {
    const p = sinConsulta(pathname || '');
    const h = sinConsulta(hash || '');
    const r = `${p}${h === '#' ? '' : h}`;
    return r ? r.slice(0, 300) : null;
}
exports.rutaSinConsulta = rutaSinConsulta;
/** Navegador y versión principal a partir del user-agent («Chrome 131», «Safari 18»…). */
function navegadorDeUserAgent(ua) {
    if (!ua)
        return null;
    const pruebas = [
        [/Edg(?:e|A|iOS)?\/(\d+)/, 'Edge'],
        [/OPR\/(\d+)/, 'Opera'],
        [/SamsungBrowser\/(\d+)/, 'Samsung Internet'],
        [/Firefox\/(\d+)/, 'Firefox'],
        [/FxiOS\/(\d+)/, 'Firefox'],
        [/CriOS\/(\d+)/, 'Chrome'],
        [/Chrome\/(\d+)/, 'Chrome'],
        [/Version\/(\d+)[\d.]* (?:Mobile\/\S+ )?Safari/, 'Safari'],
    ];
    for (const [re, nombre] of pruebas) {
        const m = ua.match(re);
        if (m)
            return `${nombre} ${m[1]}`;
    }
    return ua.slice(0, 80);
}
exports.navegadorDeUserAgent = navegadorDeUserAgent;
/** Sistema a partir de user-agent / userAgentData. */
function plataformaDe(nav) {
    if (!nav)
        return null;
    const ua = nav.userAgent || '';
    if (/Android/i.test(ua))
        return 'Android';
    if (/iPhone|iPad|iPod/i.test(ua))
        return 'iOS';
    const datos = nav.userAgentData?.platform;
    if (datos)
        return datos;
    if (/Windows/i.test(ua))
        return 'Windows';
    if (/Mac OS X|Macintosh/i.test(ua))
        return 'macOS';
    if (/CrOS/i.test(ua))
        return 'ChromeOS';
    if (/Linux/i.test(ua))
        return 'Linux';
    return nav.platform || null;
}
exports.plataformaDe = plataformaDe;
function zonaPorDefecto() {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
    }
    catch {
        return null;
    }
}
/** Texto ≤ max, o null si vacío. */
function corto(v, max) {
    if (v === null || v === undefined)
        return null;
    const s = String(v).trim();
    return s ? s.slice(0, max) : null;
}
/**
 * Completa el contexto técnico con lo que se sabe del navegador. Lo que no se
 * sabe va como `null` (nunca `undefined`).
 */
function contextoTecnico(base = {}, entorno = entornoNavegador()) {
    const nav = entorno.navigator ?? null;
    const pantalla = entorno.screen && entorno.screen.width && entorno.screen.height
        ? `${entorno.screen.width}x${entorno.screen.height}` +
            (entorno.innerWidth && entorno.innerHeight ? ` (ventana ${entorno.innerWidth}x${entorno.innerHeight})` : '') +
            (entorno.devicePixelRatio ? ` @${Math.round(entorno.devicePixelRatio * 100) / 100}x` : '')
        : null;
    return {
        appVersion: corto(base.appVersion, 40),
        build: corto(base.build, 40),
        ruta: entorno.location ? rutaSinConsulta(entorno.location.pathname, entorno.location.hash) : null,
        navegador: navegadorDeUserAgent(nav?.userAgent),
        plataforma: plataformaDe(nav),
        pantalla,
        zona: entorno.zona !== undefined ? entorno.zona : zonaPorDefecto(),
        idioma: corto(nav?.language, 20),
        roles: (base.roles ?? []).filter((r) => typeof r === 'string' && r).slice(0, 10).map((r) => r.slice(0, 40)),
        plan: corto(base.plan, 40),
        errores: erroresRecientes(),
        enviadoAt: (entorno.ahora ?? new Date()).toISOString(),
    };
}
exports.contextoTecnico = contextoTecnico;
// ─── Errores recientes ──────────────────────────────────────────────────────
const errores = [];
/** Mensaje de un error, sin traza y sin los parámetros de las URLs que lleve. */
function textoDeError(e) {
    let s;
    if (e instanceof Error)
        s = `${e.name}: ${e.message}`;
    else if (typeof e === 'string')
        s = e;
    else if (e && typeof e === 'object' && 'message' in e)
        s = String(e.message);
    else {
        try {
            s = JSON.stringify(e) ?? String(e);
        }
        catch {
            s = String(e);
        }
    }
    // Las URLs pueden llevar tokens en la consulta: fuera.
    s = s.replace(/(https?:\/\/[^\s?#"']+)\?[^\s"']*/g, '$1');
    return s.replace(/\s+/g, ' ').trim().slice(0, tipos_1.LIMITES_SOPORTE.errorCaracteres);
}
exports.textoDeError = textoDeError;
/** Apunta un error (también se puede llamar a mano desde un `catch`). Guarda los 5 últimos. */
function anotarError(e) {
    const s = textoDeError(e);
    if (!s)
        return;
    errores.push(s);
    while (errores.length > tipos_1.LIMITES_SOPORTE.errores)
        errores.shift();
}
exports.anotarError = anotarError;
/** Copia de los últimos errores apuntados, del más antiguo al más reciente. */
function erroresRecientes() {
    return errores.slice();
}
exports.erroresRecientes = erroresRecientes;
function limpiarErroresRecientes() {
    errores.length = 0;
}
exports.limpiarErroresRecientes = limpiarErroresRecientes;
let quitarRegistro = null;
/**
 * Escucha `error` y `unhandledrejection` de la ventana y guarda en memoria los
 * 5 últimos. Llamarla dos veces no duplica. Devuelve la función que deja de
 * escuchar.
 */
function registrarErroresRecientes(objetivo) {
    const destino = objetivo ?? globalThis.window;
    if (!destino || typeof destino.addEventListener !== 'function')
        return () => { };
    if (quitarRegistro)
        return quitarRegistro;
    const alError = (ev) => {
        const fichero = typeof ev?.filename === 'string' && ev.filename ? ` (${ev.filename.split('?')[0].split('/').pop()}:${ev.lineno ?? 0})` : '';
        anotarError(ev?.error ?? ev?.message ?? 'Error');
        if (fichero && errores.length) {
            errores[errores.length - 1] = `${errores[errores.length - 1]}${fichero}`.slice(0, tipos_1.LIMITES_SOPORTE.errorCaracteres);
        }
    };
    const alRechazo = (ev) => anotarError(ev?.reason ?? 'Promesa rechazada');
    destino.addEventListener('error', alError);
    destino.addEventListener('unhandledrejection', alRechazo);
    quitarRegistro = () => {
        destino.removeEventListener('error', alError);
        destino.removeEventListener('unhandledrejection', alRechazo);
        quitarRegistro = null;
    };
    return quitarRegistro;
}
exports.registrarErroresRecientes = registrarErroresRecientes;
//# sourceMappingURL=contexto.js.map