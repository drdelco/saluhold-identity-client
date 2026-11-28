"use strict";
/**
 * Coberturas del paciente (D16 del Portal del Paciente, Diego 28-11-2026):
 * catálogo ÚNICO de quién paga la asistencia, para que el paciente, la clínica
 * y el médico elijan de la misma lista y siempre casen («Sanitas», «SANITAS
 * S.A.» y «Sanitas Seguros» dejan de ser tres cosas distintas).
 *
 * Tres tipos de entidad:
 *   - `aseguradora`: compañías del registro oficial (DGSFP, tal como lo publica
 *     el registro europeo de EIOPA, que lo alimenta la propia DGSFP). Su clave
 *     es la de la DGSFP (C0320 = Sanitas). `sanitaria` marca las que hacen
 *     salud (el registro no trae el ramo: lo marca el superadmin; las conocidas
 *     vienen marcadas). El buscador las pone primero, pero encuentra todas.
 *   - `mutualidad`: MUFACE, ISFAS y MUGEJU. NO son una aseguradora más: son el
 *     PAGADOR, y el mutualista elige una PRESTADORA entre las aseguradoras con
 *     concierto vigente con su mutualidad (o la sanidad pública). Selección
 *     doble. Los conciertos cambian: los mantiene el superadmin.
 *   - `mutua_laboral`: las mutuas colaboradoras con la Seguridad Social
 *     (Fremap, Asepeyo…), relación oficial de la Seguridad Social.
 *
 * Un paciente puede tener VARIAS coberturas (la mutualidad, un seguro propio y
 * otro de su empresa, su mutua laboral): `pacientes.coberturas[]`.
 *
 * RED ASISTENCIAL DELEGADA (Diego, 28-11): a veces una aseguradora encarga la
 * asistencia a la red de otra (desde el 1-1-2023, los asegurados de salud de
 * Generali usan el cuadro médico de Sanitas). `redAsistencial` de la
 * aseguradora, con fechas, lo mantiene el superadmin. El paciente sigue siendo
 * «de Generali», pero casa también con la clínica que atiende Sanitas
 * (`clavesQueAtienden`).
 *
 * El catálogo vive en Identity, en UN documento (`catalogos/coberturas`), que
 * escribe solo el servidor y lee cualquier sesión. Aquí, lo puro: tipos,
 * búsqueda, validación, la clave con la que casan paciente y clínica, la
 * lectura del registro de EIOPA y la comparación con el catálogo.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.aplicarCambiosEntidad = exports.catalogoInicial = exports.idMutuaLaboral = exports.MUTUAS_LABORALES = exports.MUTUALIDADES = exports.ASEGURADORAS_SANITARIAS = exports.ordenCatalogo = exports.aplicarComparacion = exports.compararConRegistro = exports.leerRegistroEiopa = exports.URL_MUTUAS_SEGURIDAD_SOCIAL = exports.URL_CONSULTA_DGSFP = exports.URL_REGISTRO_EIOPA = exports.validarCoberturas = exports.textoCobertura = exports.nombreDeClave = exports.coberturaDeClave = exports.clavesQueAtienden = exports.claveCobertura = exports.prestadorasVigentes = exports.redesVigentes = exports.entidadPorId = exports.buscarEntidades = exports.nombreCorto = exports.nucleoDeNombre = exports.normalizarTexto = exports.MAX_REFERENCIA = exports.MAX_COBERTURAS = exports.PRESTADORA_PUBLICA = void 0;
/** La prestadora de un mutualista que optó por la sanidad pública. */
exports.PRESTADORA_PUBLICA = 'publica';
exports.MAX_COBERTURAS = 5;
exports.MAX_REFERENCIA = 40;
// ─── Texto y búsqueda ───────────────────────────────────────────────────────
/** minúsculas, sin tildes, signos fuera y espacios simples. */
function normalizarTexto(s) {
    return String(s == null ? '' : s)
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .toLowerCase().replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
}
exports.normalizarTexto = normalizarTexto;
const FORMAS = /\b(sociedad anonima|s a u|s a|sa|sau|sl|s l|compania|compañia|de seguros y reaseguros|de seguros|y reaseguros|seguros generales|mutua de seguros|a prima fija|mutualidad de prevision social|espanola|espanol)\b/g;
/** Para casar un nombre escrito a mano con el catálogo: sin formas societarias. */
function nucleoDeNombre(s) {
    return normalizarTexto(s).replace(FORMAS, ' ').replace(/\s+/g, ' ').trim();
}
exports.nucleoDeNombre = nucleoDeNombre;
const MINUSCULAS = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e', 'el', 'en', 'para', 'por']);
const SIGLAS = /^(s\.?a\.?u?\.?|s\.?l\.?|psn|imq|ama|hna|asc|mgs|dkv|axa|asisa|acunsa|fiatc|mac|maz|c\.v\.|cv)$/i;
/** «SANITAS, SOCIEDAD ANONIMA DE SEGUROS.» → «Sanitas». Para lo que no viene con nombre comercial. */
function nombreCorto(oficial) {
    let base = String(oficial || '').split(/[,|]/)[0].trim();
    base = base.replace(/\s+(S\.?\s?A\.?U?\.?|SOCIEDAD AN[OÓ]NIMA.*|COMPA[ÑN][IÍ]A DE SEGUROS.*|DE SEGUROS Y REASEGUROS.*|MUTUA DE SEGUROS.*)$/i, '').trim();
    if (!base)
        base = String(oficial || '').trim();
    const esMayusculas = base === base.toUpperCase();
    if (!esMayusculas)
        return base;
    return base.toLowerCase().split(' ').map((w, i) => {
        if (SIGLAS.test(w) || /^([a-z]\.){2,}$/.test(w))
            return w.toUpperCase();
        if (i > 0 && MINUSCULAS.has(w))
            return w;
        return w.charAt(0).toUpperCase() + w.slice(1);
    }).join(' ');
}
exports.nombreCorto = nombreCorto;
/**
 * Buscar en el catálogo. Por defecto solo activas; las sanitarias primero
 * (en aseguradoras), y dentro, por cómo casa (empieza por > contiene).
 */
function buscarEntidades(catalogo, texto, opciones = {}) {
    const q = normalizarTexto(texto);
    const lim = opciones.limite ?? 30;
    const candidatas = catalogo.filter((e) => (!opciones.tipo || e.tipo === opciones.tipo) && (opciones.incluirInactivas || e.activa));
    const puntuar = (e) => {
        if (!q)
            return 0;
        const nombres = [e.nombre, e.nombreOficial, ...(e.alias || []), e.claveOficial || ''].map(normalizarTexto);
        if (nombres.some((n) => n === q))
            return 0;
        if (nombres.some((n) => n.startsWith(q)))
            return 1;
        if (nombres.some((n) => n.split(' ').some((p) => p.startsWith(q))))
            return 2;
        if (nombres.some((n) => n.includes(q)))
            return 3;
        return 99;
    };
    return candidatas
        .map((e) => ({ e, p: puntuar(e) }))
        .filter((x) => x.p < 99)
        .sort((a, b) => (a.e.sanitaria === b.e.sanitaria ? 0 : a.e.sanitaria ? -1 : 1) || a.p - b.p || a.e.nombre.localeCompare(b.e.nombre, 'es'))
        .slice(0, lim)
        .map((x) => x.e);
}
exports.buscarEntidades = buscarEntidades;
function entidadPorId(catalogo, id) {
    return (id && catalogo.find((e) => e.id === id)) || null;
}
exports.entidadPorId = entidadPorId;
const vigente = (c, hoy) => (!c.desde || c.desde <= hoy) && (!c.hasta || c.hasta >= hoy);
/** Las compañías cuya red atiende hoy a los asegurados de esta aseguradora (Generali → Sanitas). */
function redesVigentes(catalogo, aseguradoraId, hoy) {
    const a = entidadPorId(catalogo, aseguradoraId);
    if (!a || a.tipo !== 'aseguradora')
        return [];
    return (a.redAsistencial || []).filter((c) => vigente(c, hoy))
        .map((c) => entidadPorId(catalogo, c.prestadoraId))
        .filter((e) => !!e && e.tipo === 'aseguradora' && e.id !== a.id);
}
exports.redesVigentes = redesVigentes;
/** Las prestadoras con concierto vigente ese día (`AAAA-MM-DD`) con esa mutualidad. */
function prestadorasVigentes(catalogo, mutualidadId, hoy) {
    const m = entidadPorId(catalogo, mutualidadId);
    if (!m || m.tipo !== 'mutualidad')
        return [];
    const ids = (m.conciertos || [])
        .filter((c) => vigente(c, hoy))
        .map((c) => c.prestadoraId);
    return ids.map((id) => entidadPorId(catalogo, id)).filter((e) => !!e && e.tipo === 'aseguradora');
}
exports.prestadorasVigentes = prestadorasVigentes;
// ─── Coberturas del paciente ────────────────────────────────────────────────
/**
 * La clave con la que casan la ficha del paciente y lo que atiende una
 * clínica. «Adeslas» (privado) y «MUFACE con Adeslas» son claves distintas:
 * una clínica puede estar en un cuadro y no en el otro.
 */
function claveCobertura(c) {
    if (c.tipo === 'privada')
        return `privada:${c.aseguradoraId}`;
    if (c.tipo === 'mutualidad')
        return `mutualidad:${c.mutualidadId}:${c.prestadoraId}`;
    return `mutua:${c.mutuaId}`;
}
exports.claveCobertura = claveCobertura;
/**
 * Las claves de lo que atiende una clínica con las que casa esta cobertura,
 * por orden: la suya y, si la aseguradora delega la asistencia en la red de
 * otra compañía (vigente hoy), la de esa compañía (Generali → `privada:ase-C0320`
 * de Sanitas). Una mutualidad casa solo con su concierto exacto.
 */
function clavesQueAtienden(c, catalogo, hoy) {
    const propias = [claveCobertura(c)];
    if (c.tipo !== 'privada')
        return propias;
    return [...propias, ...redesVigentes(catalogo, c.aseguradoraId, hoy).map((e) => `privada:${e.id}`)];
}
exports.clavesQueAtienden = clavesQueAtienden;
/**
 * La cobertura que corresponde a una clave (`claveCobertura`), con la
 * referencia (póliza o afiliación) que se le dé. null si la clave no tiene esa forma.
 */
function coberturaDeClave(clave, referencia = null) {
    const ref = referencia ? String(referencia).replace(/\s+/g, ' ').trim().slice(0, exports.MAX_REFERENCIA) || null : null;
    const p = String(clave || '').split(':');
    if (p[0] === 'privada' && p.length === 2 && p[1])
        return { tipo: 'privada', aseguradoraId: p[1], poliza: ref };
    if (p[0] === 'mutualidad' && p.length === 3 && p[1] && p[2])
        return { tipo: 'mutualidad', mutualidadId: p[1], prestadoraId: p[2], afiliacion: ref };
    if (p[0] === 'mutua' && p.length === 2 && p[1])
        return { tipo: 'mutua_laboral', mutuaId: p[1] };
    return null;
}
exports.coberturaDeClave = coberturaDeClave;
/**
 * El nombre de lo que atiende una clínica a partir de su CLAVE, siempre del
 * catálogo vivo: si el superadmin renombra una compañía, cambia en todas
 * partes. Si la clave no se entiende o la entidad no está, `respaldo`.
 */
function nombreDeClave(clave, catalogo, respaldo = '') {
    if (!catalogo || !catalogo.length)
        return respaldo;
    const c = coberturaDeClave(clave);
    if (!c)
        return respaldo;
    const ids = c.tipo === 'privada' ? [c.aseguradoraId] : c.tipo === 'mutualidad' ? [c.mutualidadId, c.prestadoraId] : [c.mutuaId];
    if (ids.some((id) => id !== exports.PRESTADORA_PUBLICA && !entidadPorId(catalogo, id)))
        return respaldo;
    return textoCobertura(c, catalogo);
}
exports.nombreDeClave = nombreDeClave;
/** Texto para pintar una cobertura («MUFACE · Adeslas», «Sanitas», «Generali (cuadro de Sanitas)» si se pasa `hoy`). */
function textoCobertura(c, catalogo, textoPublica = 'Sanidad pública', hoy, textoRed = 'cuadro de {red}') {
    const n = (id) => entidadPorId(catalogo, id)?.nombre || id;
    if (c.tipo === 'privada') {
        const redes = hoy ? redesVigentes(catalogo, c.aseguradoraId, hoy) : [];
        return redes.length ? `${n(c.aseguradoraId)} (${textoRed.replace('{red}', redes.map((e) => e.nombre).join(', '))})` : n(c.aseguradoraId);
    }
    if (c.tipo === 'mutualidad')
        return `${n(c.mutualidadId)} · ${c.prestadoraId === exports.PRESTADORA_PUBLICA ? textoPublica : n(c.prestadoraId)}`;
    return n(c.mutuaId);
}
exports.textoCobertura = textoCobertura;
const referencia = (v) => {
    const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, exports.MAX_REFERENCIA);
    return s || null;
};
/**
 * Valida y normaliza las coberturas que se van a guardar en la ficha. Solo
 * claves del catálogo; una prestadora tiene que tener concierto VIGENTE con la
 * mutualidad (o ser la sanidad pública). Lo que ya estaba guardado y sigue
 * igual se acepta aunque la entidad se haya dado de baja después (`previas`):
 * no se obliga a corregir una ficha por un cambio del registro.
 */
function validarCoberturas(lista, catalogo, hoy, previas = []) {
    if (!Array.isArray(lista))
        return { ok: false, motivo: 'tipo', indice: -1 };
    if (lista.length > exports.MAX_COBERTURAS)
        return { ok: false, motivo: 'demasiadas', indice: exports.MAX_COBERTURAS };
    const previasClaves = new Set(previas.map(claveCobertura));
    const salida = [];
    const vistas = new Set();
    for (let i = 0; i < lista.length; i++) {
        const x = (lista[i] || {});
        let c;
        if (x.tipo === 'privada')
            c = { tipo: 'privada', aseguradoraId: String(x.aseguradoraId || ''), poliza: referencia(x.poliza) };
        else if (x.tipo === 'mutualidad')
            c = { tipo: 'mutualidad', mutualidadId: String(x.mutualidadId || ''), prestadoraId: String(x.prestadoraId || ''), afiliacion: referencia(x.afiliacion) };
        else if (x.tipo === 'mutua_laboral')
            c = { tipo: 'mutua_laboral', mutuaId: String(x.mutuaId || '') };
        else
            return { ok: false, motivo: 'tipo', indice: i };
        const clave = claveCobertura(c);
        if (vistas.has(clave))
            return { ok: false, motivo: 'repetida', indice: i };
        vistas.add(clave);
        const yaEstaba = previasClaves.has(clave);
        const exigir = (id, tipo, motivoTipo) => {
            const e = entidadPorId(catalogo, id);
            if (!e)
                return 'entidad';
            if (e.tipo !== tipo)
                return motivoTipo;
            if (!e.activa && !yaEstaba)
                return 'entidad_inactiva';
            return null;
        };
        let m = null;
        if (c.tipo === 'privada')
            m = exigir(c.aseguradoraId, 'aseguradora', 'no_es_aseguradora');
        else if (c.tipo === 'mutua_laboral')
            m = exigir(c.mutuaId, 'mutua_laboral', 'no_es_mutua');
        else {
            m = exigir(c.mutualidadId, 'mutualidad', 'no_es_mutualidad');
            if (!m && c.prestadoraId !== exports.PRESTADORA_PUBLICA) {
                if (!entidadPorId(catalogo, c.prestadoraId))
                    m = 'prestadora';
                else if (!yaEstaba && !prestadorasVigentes(catalogo, c.mutualidadId, hoy).some((p) => p.id === c.prestadoraId))
                    m = 'prestadora_sin_concierto';
            }
        }
        if (m)
            return { ok: false, motivo: m, indice: i };
        salida.push(c);
    }
    return { ok: true, coberturas: salida };
}
exports.validarCoberturas = validarCoberturas;
/** Página del registro (para el superadmin). */
exports.URL_REGISTRO_EIOPA = 'https://register.eiopa.europa.eu/registers/register-of-insurance-undertakings';
/** Registros públicos de la DGSFP (para comprobar una entidad a mano). */
exports.URL_CONSULTA_DGSFP = 'https://dgsfp.mineco.gob.es/es/Entidades/Paginas/rrpp.aspx';
/** Relación oficial de mutuas colaboradoras (memoria anual de la Seguridad Social). */
exports.URL_MUTUAS_SEGURIDAD_SOCIAL = 'https://www.seg-social.es/descarga/es/311025MEFGMCCLSS24';
function partirLineaCsv(linea) {
    const v = [];
    let cur = '';
    let q = false;
    for (let i = 0; i < linea.length; i++) {
        const ch = linea[i];
        if (ch === '"') {
            if (q && linea[i + 1] === '"') {
                cur += '"';
                i++;
            }
            else
                q = !q;
            continue;
        }
        if (ch === ';' && !q) {
            v.push(cur);
            cur = '';
            continue;
        }
        cur += ch;
    }
    v.push(cur);
    return v.map((s) => s.trim());
}
/**
 * Lee la exportación CSV del registro de EIOPA y se queda con las
 * aseguradoras que operan en España: las españolas (todas las de la DGSFP, sin
 * las reaseguradoras puras, claves R…) y las sucursales en España de las
 * extranjeras. La libre prestación de servicios (FPS) no: no tienen
 * establecimiento ni cuadro médico aquí. Las dadas de baja tampoco.
 */
function leerRegistroEiopa(csv) {
    const lineas = String(csv || '').replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
    if (!lineas.length)
        return [];
    const cab = partirLineaCsv(lineas[0]);
    const col = (n) => cab.indexOf(n);
    const I = {
        pais: col('Home Country'), codigo: col('Identification code'), oficial: col('Official name of the entity'),
        estado: col('Cross border status'), opera: col('EU Country where the entity operates'), comercial: col('Local/Commercial name'),
        finReg: col('Registration end date'), finOp: col('Operation End Date'), web: col('Website address'),
    };
    if (Object.values(I).some((x) => x < 0))
        throw new Error('El archivo no tiene las columnas del registro de EIOPA.');
    const porId = new Map();
    for (const l of lineas.slice(1)) {
        const v = partirLineaCsv(l);
        if (v[I.opera] !== 'ES')
            continue;
        if (v[I.finReg] || v[I.finOp])
            continue;
        const estado = v[I.estado];
        const pais = (v[I.pais] || '').toUpperCase();
        const codigo = (v[I.codigo] || '').trim();
        if (!codigo)
            continue;
        let presencia;
        if (pais === 'ES' && /domestic/i.test(estado))
            presencia = 'domestica';
        else if (pais !== 'ES' && /branch/i.test(estado) && !/FPS/.test(estado))
            presencia = 'sucursal';
        else
            continue;
        if (presencia === 'domestica' && /^R/i.test(codigo))
            continue; // reaseguradoras
        const id = presencia === 'domestica' ? `ase-${codigo.toUpperCase()}` : `ase-${pais}-${codigo.replace(/[^A-Za-z0-9]+/g, '')}`;
        const oficial = (v[I.oficial] || '').split('|')[0].trim();
        const comercial = (v[I.comercial] || '').split('|')[0].trim();
        porId.set(id, {
            id, claveOficial: codigo, nombreOficial: oficial,
            nombreComercial: comercial && normalizarTexto(comercial) !== normalizarTexto(oficial) && !normalizarTexto(oficial).startsWith(normalizarTexto(comercial).slice(0, 20)) ? comercial : null,
            presencia, paisOrigen: pais, web: (v[I.web] || '').trim() || null,
        });
    }
    return [...porId.values()].sort((a, b) => a.id.localeCompare(b.id));
}
exports.leerRegistroEiopa = leerRegistroEiopa;
/**
 * Lo que cambiaría en el catálogo con este registro. Nunca toca lo que pone el
 * superadmin (nombre conocido, alias, sanitaria) ni las entidades de otro
 * origen (mutualidades, mutuas, altas a mano).
 */
function compararConRegistro(actuales, filas) {
    const porId = new Map(actuales.map((e) => [e.id, e]));
    const enRegistro = new Set(filas.map((f) => f.id));
    const r = { nuevas: [], bajas: [], altasDeNuevo: [], cambios: [], sinCambios: 0 };
    for (const f of filas) {
        const e = porId.get(f.id);
        if (!e) {
            r.nuevas.push({
                id: f.id, tipo: 'aseguradora', nombre: f.nombreComercial || nombreCorto(f.nombreOficial), nombreOficial: f.nombreOficial,
                alias: [], claveOficial: f.claveOficial, sanitaria: SANITARIAS_CONOCIDAS.has(f.id), activa: true, origen: 'eiopa',
                presencia: f.presencia, paisOrigen: f.paisOrigen, web: f.web, bajaAt: null,
            });
            continue;
        }
        let cambio = false;
        if (!e.activa && e.origen === 'eiopa') {
            r.altasDeNuevo.push(e);
            cambio = true;
        }
        if (e.nombreOficial !== f.nombreOficial) {
            r.cambios.push({ id: f.id, campo: 'nombreOficial', antes: e.nombreOficial, despues: f.nombreOficial });
            cambio = true;
        }
        if ((e.web || null) !== f.web) {
            r.cambios.push({ id: f.id, campo: 'web', antes: e.web || null, despues: f.web });
            cambio = true;
        }
        if (!cambio)
            r.sinCambios++;
    }
    for (const e of actuales)
        if (e.tipo === 'aseguradora' && e.origen === 'eiopa' && e.activa && !enRegistro.has(e.id))
            r.bajas.push(e);
    return r;
}
exports.compararConRegistro = compararConRegistro;
/** Aplica una comparación al catálogo (devuelve las entidades nuevas; no muta). */
function aplicarComparacion(actuales, c, ahoraIso) {
    const bajas = new Set(c.bajas.map((e) => e.id));
    const deNuevo = new Set(c.altasDeNuevo.map((e) => e.id));
    const cambios = new Map();
    for (const x of c.cambios)
        cambios.set(x.id, { ...(cambios.get(x.id) || {}), [x.campo]: x.despues });
    const salida = actuales.map((e) => {
        let n = { ...e, ...(cambios.get(e.id) || {}) };
        if (bajas.has(e.id))
            n = { ...n, activa: false, bajaAt: ahoraIso };
        if (deNuevo.has(e.id))
            n = { ...n, activa: true, bajaAt: null };
        return n;
    });
    return [...salida, ...c.nuevas].sort(ordenCatalogo);
}
exports.aplicarComparacion = aplicarComparacion;
function ordenCatalogo(a, b) {
    const t = { mutualidad: 0, aseguradora: 1, mutua_laboral: 2 };
    return t[a.tipo] - t[b.tipo] || a.nombre.localeCompare(b.nombre, 'es');
}
exports.ordenCatalogo = ordenCatalogo;
// ─── Semillas ───────────────────────────────────────────────────────────────
/**
 * Aseguradoras que hacen salud, con el nombre con que se las conoce (clave
 * DGSFP del registro de EIOPA, 28-11-2026). El superadmin marca o desmarca
 * otras desde su pantalla.
 */
exports.ASEGURADORAS_SANITARIAS = [
    { id: 'ase-C0320', nombre: 'Sanitas' },
    { id: 'ase-C0124', nombre: 'Adeslas', alias: ['SegurCaixa Adeslas', 'CaixaBank Adeslas'] },
    { id: 'ase-C0461', nombre: 'ASISA' },
    { id: 'ase-C0161', nombre: 'DKV' },
    { id: 'ase-C0058', nombre: 'Mapfre', alias: ['Mapfre Salud'] },
    { id: 'ase-C0723', nombre: 'AXA', alias: ['AXA Salud'] },
    { id: 'ase-C0109', nombre: 'Allianz' },
    { id: 'ase-C0467', nombre: 'Generali', red: [{ prestadoraId: 'ase-C0320', desde: '2023-01-01', hasta: '2032-12-31', nota: 'Acuerdo Sanitas-Generali (10 años)' }] },
    { id: 'ase-C0031', nombre: 'Caser', alias: ['Caja de Seguros Reunidos'] },
    { id: 'ase-C0758', nombre: 'IMQ', alias: ['Igualatorio Médico Quirúrgico'] },
    { id: 'ase-C0391', nombre: 'IMQ Asturias' },
    { id: 'ase-C0465', nombre: 'IMQ (Compañía de Seguros Igualatorio)' },
    { id: 'ase-C0789', nombre: 'Aegon' },
    { id: 'ase-M0134', nombre: 'FIATC' },
    { id: 'ase-BE-938', nombre: 'Cigna' },
    { id: 'ase-M0381', nombre: 'Divina Pastora' },
    { id: 'ase-M0380', nombre: 'Nueva Mutua Sanitaria' },
    { id: 'ase-P3162', nombre: 'Previsora General' },
    { id: 'ase-P3028', nombre: 'HNA', alias: ['Hermandad Nacional de Arquitectos'] },
    { id: 'ase-C0325', nombre: 'ACUNSA', alias: ['Asistencia Clínica Universitaria de Navarra'] },
    { id: 'ase-C0437', nombre: 'Agrupación Sanitaria Seguros' },
    { id: 'ase-M0377', nombre: 'PSN', alias: ['Previsión Sanitaria Nacional'] },
    { id: 'ase-C0416', nombre: 'ASC', alias: ['Asistencia Sanitaria Colegial'] },
    { id: 'ase-C0448', nombre: 'Salus Asistencia Sanitaria' },
    { id: 'ase-C0222', nombre: 'Atlántida Médica' },
    { id: 'ase-C0208', nombre: 'Unión Médica La Fuencisla' },
    { id: 'ase-C0323', nombre: 'Policlínico' },
    { id: 'ase-C0315', nombre: 'Hércules Salud' },
    { id: 'ase-C0794', nombre: 'MGS Seguros' },
    { id: 'ase-C0174', nombre: 'Santalucía', alias: ['Santa Lucía'] },
    { id: 'ase-P1840', nombre: 'Asociación Ferroviaria Médico Farmacéutica' },
];
const SANITARIAS_CONOCIDAS = new Set(exports.ASEGURADORAS_SANITARIAS.map((a) => a.id));
/**
 * Mutualidades de funcionarios y sus conciertos (noviembre de 2026; los
 * mantiene el superadmin). MUFACE 2025-2027: Adeslas y ASISA (DKV salió).
 * MUGEJU: Adeslas y ASISA (pujaron por 2027). ISFAS: Adeslas y ASISA hasta el
 * 31-12-2026; el concierto de 2027 quedó desierto.
 */
exports.MUTUALIDADES = [
    {
        id: 'mut-MUFACE', nombre: 'MUFACE', nombreOficial: 'Mutualidad General de Funcionarios Civiles del Estado',
        conciertos: [
            { prestadoraId: 'ase-C0124', desde: '2025-05-01', hasta: '2027-12-31' },
            { prestadoraId: 'ase-C0461', desde: '2025-05-01', hasta: '2027-12-31' },
        ],
    },
    {
        id: 'mut-ISFAS', nombre: 'ISFAS', nombreOficial: 'Instituto Social de las Fuerzas Armadas',
        conciertos: [
            { prestadoraId: 'ase-C0124', desde: null, hasta: '2026-12-31' },
            { prestadoraId: 'ase-C0461', desde: null, hasta: '2026-12-31' },
        ],
    },
    {
        id: 'mut-MUGEJU', nombre: 'MUGEJU', nombreOficial: 'Mutualidad General Judicial',
        conciertos: [
            { prestadoraId: 'ase-C0124', desde: null, hasta: null },
            { prestadoraId: 'ase-C0461', desde: null, hasta: null },
        ],
    },
];
/**
 * Mutuas colaboradoras con la Seguridad Social (18), con su número.
 * Relación oficial: Memoria económico-financiera y de gestión de las MCSS,
 * ejercicio 2024 (Seguridad Social, publicada en octubre de 2025).
 */
exports.MUTUAS_LABORALES = [
    { numero: 1, nombre: 'MC Mutual', nombreOficial: 'Mutual Midat Cyclops' },
    { numero: 2, nombre: 'Mutualia', nombreOficial: 'Mutualia' },
    { numero: 3, nombre: 'Umivale Activa', nombreOficial: 'Umivale Activa' },
    { numero: 7, nombre: 'Mutua Montañesa', nombreOficial: 'Mutua Montañesa' },
    { numero: 10, nombre: 'Mutua Universal', nombreOficial: 'Mutua Universal Mugenat', alias: ['Universal'] },
    { numero: 11, nombre: 'MAZ', nombreOficial: 'MAZ' },
    { numero: 21, nombre: 'Mutua Navarra', nombreOficial: 'Mutua Navarra' },
    { numero: 39, nombre: 'Mutua Intercomarcal', nombreOficial: 'Mutua Intercomarcal' },
    { numero: 61, nombre: 'Fremap', nombreOficial: 'Fremap' },
    { numero: 72, nombre: 'Solimat', nombreOficial: 'Solimat' },
    { numero: 115, nombre: 'Mutua de Andalucía y de Ceuta', nombreOficial: 'Mutua de Andalucía y de Ceuta', alias: ['Cesma'] },
    { numero: 151, nombre: 'Asepeyo', nombreOficial: 'Asepeyo' },
    { numero: 183, nombre: 'Mutua Balear', nombreOficial: 'Mutua Balear' },
    { numero: 267, nombre: 'Unión de Mutuas', nombreOficial: 'Unión de Mutuas', alias: ['Unimat'] },
    { numero: 272, nombre: 'MAC Mutua de Accidentes de Canarias', nombreOficial: 'M.A.C. Mutua de Accidentes de Canarias' },
    { numero: 274, nombre: 'Ibermutua', nombreOficial: 'Ibermutua', alias: ['Ibermutuamur'] },
    { numero: 275, nombre: 'Fraternidad-Muprespa', nombreOficial: 'Fraternidad Muprespa' },
    { numero: 276, nombre: 'Egarsat', nombreOficial: 'Egarsat' },
];
const idMutuaLaboral = (numero) => `mcss-${String(numero).padStart(3, '0')}`;
exports.idMutuaLaboral = idMutuaLaboral;
/**
 * El catálogo inicial: las aseguradoras del registro (con las sanitarias
 * conocidas marcadas y con su nombre), las mutualidades y las mutuas.
 */
function catalogoInicial(filas) {
    const conocidas = new Map(exports.ASEGURADORAS_SANITARIAS.map((a) => [a.id, a]));
    const aseguradoras = compararConRegistro([], filas).nuevas.map((e) => {
        const k = conocidas.get(e.id);
        return k ? { ...e, nombre: k.nombre, alias: k.alias ? [...k.alias] : [], sanitaria: true, ...(k.red ? { redAsistencial: k.red.map((c) => ({ ...c })) } : {}) } : e;
    });
    const mutualidades = exports.MUTUALIDADES.map((m) => ({
        id: m.id, tipo: 'mutualidad', nombre: m.nombre, nombreOficial: m.nombreOficial, alias: [], claveOficial: m.nombre,
        sanitaria: true, activa: true, origen: 'manual', conciertos: m.conciertos.map((c) => ({ ...c })), bajaAt: null,
    }));
    const mutuas = exports.MUTUAS_LABORALES.map((m) => ({
        id: (0, exports.idMutuaLaboral)(m.numero), tipo: 'mutua_laboral', nombre: m.nombre, nombreOficial: m.nombreOficial, alias: m.alias ? [...m.alias] : [],
        claveOficial: String(m.numero), sanitaria: true, activa: true, origen: 'seguridad_social', bajaAt: null,
    }));
    return [...mutualidades, ...aseguradoras, ...mutuas].sort(ordenCatalogo);
}
exports.catalogoInicial = catalogoInicial;
const DIA = /^\d{4}-\d{2}-\d{2}$/;
/** Valida los cambios del superadmin a una entidad; devuelve la entidad nueva o el motivo. */
function aplicarCambiosEntidad(catalogo, id, cambios, ahoraIso) {
    const e = entidadPorId(catalogo, id);
    if (!e)
        return { ok: false, motivo: 'No existe esa entidad.' };
    // Sin claves `undefined` (Firestore las rechaza): `conciertos`/`redAsistencial` solo si las tiene.
    const n = {
        ...e, alias: [...(e.alias || [])],
        ...(e.conciertos ? { conciertos: e.conciertos.map((c) => ({ ...c })) } : {}),
        ...(e.redAsistencial ? { redAsistencial: e.redAsistencial.map((c) => ({ ...c })) } : {}),
    };
    if (cambios.nombre !== undefined) {
        const s = String(cambios.nombre || '').replace(/\s+/g, ' ').trim();
        if (!s || s.length > 80)
            return { ok: false, motivo: 'El nombre tiene que tener entre 1 y 80 caracteres.' };
        n.nombre = s;
    }
    if (cambios.alias !== undefined) {
        if (!Array.isArray(cambios.alias) || cambios.alias.length > 10)
            return { ok: false, motivo: 'Como mucho 10 nombres alternativos.' };
        n.alias = [...new Set(cambios.alias.map((a) => String(a || '').replace(/\s+/g, ' ').trim()).filter((a) => a && a.length <= 80))];
    }
    if (cambios.sanitaria !== undefined) {
        if (e.tipo !== 'aseguradora')
            return { ok: false, motivo: 'Solo las aseguradoras se marcan como sanitarias.' };
        n.sanitaria = cambios.sanitaria === true;
    }
    if (cambios.activa !== undefined) {
        n.activa = cambios.activa === true;
        n.bajaAt = n.activa ? null : (e.bajaAt || ahoraIso);
    }
    const listaDeConciertos = (entrada) => {
        if (!Array.isArray(entrada) || entrada.length > 10)
            return 'Como mucho 10 entradas.';
        const lista = [];
        for (const c of entrada) {
            const p = entidadPorId(catalogo, String(c && c.prestadoraId || ''));
            if (!p || p.tipo !== 'aseguradora')
                return 'La compañía tiene que ser una aseguradora del catálogo.';
            if (p.id === e.id)
                return 'Una compañía no puede delegar en sí misma.';
            const desde = c.desde ? String(c.desde) : null;
            const hasta = c.hasta ? String(c.hasta) : null;
            if ((desde && !DIA.test(desde)) || (hasta && !DIA.test(hasta)))
                return 'Fechas no válidas.';
            if (desde && hasta && desde > hasta)
                return 'No puede acabar antes de empezar.';
            lista.push({ prestadoraId: p.id, desde, hasta, nota: c.nota ? String(c.nota).slice(0, 200) : null });
        }
        return lista;
    };
    if (cambios.conciertos !== undefined) {
        if (e.tipo !== 'mutualidad')
            return { ok: false, motivo: 'Solo las mutualidades tienen conciertos.' };
        const l = listaDeConciertos(cambios.conciertos);
        if (typeof l === 'string')
            return { ok: false, motivo: l };
        n.conciertos = l;
    }
    if (cambios.redAsistencial !== undefined) {
        if (e.tipo !== 'aseguradora')
            return { ok: false, motivo: 'Solo una aseguradora delega su asistencia en la red de otra.' };
        const l = listaDeConciertos(cambios.redAsistencial);
        if (typeof l === 'string')
            return { ok: false, motivo: l };
        n.redAsistencial = l;
    }
    return { ok: true, entidad: n };
}
exports.aplicarCambiosEntidad = aplicarCambiosEntidad;
//# sourceMappingURL=index.js.map