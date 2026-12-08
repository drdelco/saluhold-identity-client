// Pruebas del soporte unificado (`/soporte`, núcleo sin React): callables,
// validación y subida de adjuntos, contexto técnico, textos en 5 idiomas y el
// formato mínimo de las respuestas.
//
//   npm test   (compila y ejecuta)

const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../dist-cjs/soporte/nucleo.js');

// ─── Callables ───────────────────────────────────────────────────────────────

function llamarFalso(respuestas = {}) {
  const llamadas = [];
  const llamar = async (nombre, datos) => {
    llamadas.push({ nombre, datos });
    return respuestas[nombre] ?? { ok: true };
  };
  return { llamar, llamadas };
}

test('cada método llama a su callable con los datos del contrato', async () => {
  const { llamar, llamadas } = llamarFalso({
    soporteCrear: { ticketId: 't1', numero: 101 },
    soporteMisTickets: { tickets: [], sinLeer: 0 },
    soporteFirmarSubida: { url: 'u', cabeceras: {}, ruta: 'r' },
    soporteAdjunto: { url: 'https://x' },
  });
  const api = S.crearApiSoporte(llamar);
  const datosCrear = {
    app: 'saluFile', clinicaId: null, asunto: 'No carga', categoria: 'error', mensaje: 'Hola',
    adjuntos: [], contexto: null, salu: null,
  };
  assert.deepEqual(await api.crear(datosCrear), { ticketId: 't1', numero: 101 });
  await api.misTickets('saluFact');
  await api.ver('t1');
  await api.responder('t1', 'más', [{ ruta: 'r', nombre: 'a.png' }]);
  await api.cerrar('t1');
  await api.salu('saluFirst', true);
  await api.firmarSubida({ nombre: 'a.png', tipo: 'image/png', bytes: 10 });
  await api.adjunto('t1', 'm1', 2);
  assert.deepEqual(llamadas, [
    { nombre: 'soporteCrear', datos: datosCrear },
    { nombre: 'soporteMisTickets', datos: { app: 'saluFact' } },
    { nombre: 'soporteVer', datos: { ticketId: 't1' } },
    { nombre: 'soporteResponder', datos: { ticketId: 't1', mensaje: 'más', adjuntos: [{ ruta: 'r', nombre: 'a.png' }] } },
    { nombre: 'soporteCerrar', datos: { ticketId: 't1' } },
    { nombre: 'soporteSalu', datos: { app: 'saluFirst', resuelto: true } },
    { nombre: 'soporteFirmarSubida', datos: { nombre: 'a.png', tipo: 'image/png', bytes: 10 } },
    { nombre: 'soporteAdjunto', datos: { ticketId: 't1', mensajeId: 'm1', indice: 2 } },
  ]);
  // Ninguna callable de superadmin en el cliente del usuario.
  assert.ok(Object.values(S.CALLABLES_SOPORTE).every((n) => !/Admin|Conocimiento|Config|Estadisticas/.test(n)));
});

test('misTickets cuenta los sin leer si el servidor no los manda', async () => {
  const { llamar } = llamarFalso({
    soporteMisTickets: { tickets: [{ id: 'a', sinLeerUsuario: true }, { id: 'b', sinLeerUsuario: false }] },
  });
  const r = await S.crearApiSoporte(llamar).misTickets('saluFile');
  assert.equal(r.sinLeer, 1);
  assert.equal(r.tickets.length, 2);
});

// ─── Adjuntos ────────────────────────────────────────────────────────────────

test('tipos admitidos: PNG, JPEG, WEBP, GIF y PDF (también por extensión si no hay tipo)', () => {
  for (const [n, t, esperado] of [
    ['a.png', 'image/png', 'image/png'],
    ['a.jpg', 'image/jpeg', 'image/jpeg'],
    ['a.jpg', 'image/jpg', 'image/jpeg'],
    ['a.webp', 'image/webp', 'image/webp'],
    ['a.gif', 'image/gif', 'image/gif'],
    ['a.pdf', 'application/pdf', 'application/pdf'],
    ['a.PDF', '', 'application/pdf'],
    ['a.jpeg', undefined, 'image/jpeg'],
  ]) assert.equal(S.tipoDeAdjunto(n, t), esperado, `${n} ${t}`);
  for (const [n, t] of [['a.heic', 'image/heic'], ['a.svg', 'image/svg+xml'], ['a.docx', ''], ['a.png', 'text/html'], ['a.exe', '']]) {
    assert.equal(S.tipoDeAdjunto(n, t), null, `${n} ${t}`);
  }
});

test('validarAdjunto: tipo, vacío y 8 MB', () => {
  const MB = 1024 * 1024;
  assert.equal(S.validarAdjunto({ name: 'a.png', type: 'image/png', size: 100 }), null);
  assert.equal(S.validarAdjunto({ name: 'a.png', type: 'image/png', size: 8 * MB }), null);
  assert.equal(S.validarAdjunto({ name: 'a.png', type: 'image/png', size: 8 * MB + 1 }), 'tamano');
  assert.equal(S.validarAdjunto({ name: 'a.png', type: 'image/png', size: 0 }), 'vacio');
  assert.equal(S.validarAdjunto({ name: 'a.zip', type: 'application/zip', size: 10 }), 'tipo');
});

test('validarAdjuntos: tope de 5 por mensaje contando los que ya hay', () => {
  const f = (i, extra = {}) => ({ name: `c${i}.png`, type: 'image/png', size: 10, ...extra });
  const r = S.validarAdjuntos([f(1), f(2), f(3, { type: 'text/plain', name: 'x.txt' }), f(4), f(5)], 2);
  assert.deepEqual(r.validos.map((a) => a.name), ['c1.png', 'c2.png', 'c4.png']);
  assert.deepEqual(r.rechazados.map((x) => [x.archivo.name, x.motivo]), [['x.txt', 'tipo'], ['c5.png', 'demasiados']]);
  assert.equal(S.MAX_ADJUNTOS_SOPORTE, 5);
  assert.equal(S.MAX_BYTES_ADJUNTO_SOPORTE, 8 * 1024 * 1024);
});

test('subirAdjunto: valida, firma con nombre/tipo/bytes y sube con TODAS las cabeceras', async () => {
  const firmas = [];
  const api = {
    firmarSubida: async (d) => {
      firmas.push(d);
      return { url: 'https://storage/put', cabeceras: { 'Content-Type': 'image/png', 'x-goog-content-length-range': '0,8388608' }, ruta: 'soporte/subidas/u/1.png' };
    },
  };
  const subidas = [];
  const subir = async (url, cabeceras, archivo, onProgreso) => {
    subidas.push({ url, cabeceras, tam: archivo.size });
    onProgreso?.(1);
  };
  const progreso = [];
  const archivo = Object.assign(new Blob([new Uint8Array(20)], { type: 'image/png' }), { name: 'captura.png' });
  const r = await S.subirAdjunto(api, archivo, { subir, onProgreso: (p) => progreso.push(p) });
  assert.deepEqual(r, { ruta: 'soporte/subidas/u/1.png', nombre: 'captura.png' });
  assert.deepEqual(firmas, [{ nombre: 'captura.png', tipo: 'image/png', bytes: 20 }]);
  assert.deepEqual(subidas, [{ url: 'https://storage/put', cabeceras: { 'Content-Type': 'image/png', 'x-goog-content-length-range': '0,8388608' }, tam: 20 }]);
  assert.deepEqual(progreso, [1]);

  const malo = Object.assign(new Blob(['x'], { type: 'text/plain' }), { name: 'nota.txt' });
  await assert.rejects(() => S.subirAdjunto(api, malo, { subir }), (e) => e instanceof S.AdjuntoNoValido && e.motivo === 'tipo');
  assert.equal(firmas.length, 1, 'un adjunto no válido no pide firma');
});

test('subirConPut por defecto: XMLHttpRequest con todas las cabeceras firmadas, progreso y error', async () => {
  const instancias = [];
  class XHRFalso {
    constructor() {
      this.cabeceras = {};
      this.upload = {};
      this.status = 200;
      instancias.push(this);
    }
    open(m, u) { this.metodo = m; this.url = u; }
    setRequestHeader(k, v) { this.cabeceras[k] = v; }
    send(cuerpo) {
      this.cuerpo = cuerpo;
      setTimeout(() => {
        this.upload.onprogress?.({ lengthComputable: true, loaded: 5, total: 10 });
        this.onload();
      }, 0);
    }
  }
  const antes = globalThis.XMLHttpRequest;
  globalThis.XMLHttpRequest = XHRFalso;
  try {
    const progreso = [];
    await S.subirConPut('https://s/put', { 'Content-Type': 'application/pdf', 'x-goog-meta-a': '1', Host: 'x', 'Content-Length': '3' }, new Blob(['abc']), (p) => progreso.push(p));
    const x = instancias[0];
    assert.equal(x.metodo, 'PUT');
    assert.equal(x.url, 'https://s/put');
    assert.deepEqual(x.cabeceras, { 'Content-Type': 'application/pdf', 'x-goog-meta-a': '1' }, 'las que pone el navegador no se fuerzan');
    assert.deepEqual(progreso, [0.5, 1]);

    class XHR400 extends XHRFalso { constructor() { super(); this.status = 400; } }
    globalThis.XMLHttpRequest = XHR400;
    await assert.rejects(() => S.subirConPut('https://s/put', {}, new Blob(['a'])), (e) => e instanceof S.ErrorSubidaSoporte && e.estado === 400);
  } finally {
    if (antes === undefined) delete globalThis.XMLHttpRequest; else globalThis.XMLHttpRequest = antes;
  }
});

// ─── Contexto técnico ────────────────────────────────────────────────────────

const UA_CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

test('contextoTecnico: ruta sin consulta (ni en la URL ni en el hash), navegador, pantalla y nulls', () => {
  S.limpiarErroresRecientes();
  const ctx = S.contextoTecnico(
    { appVersion: '2.3.1', build: 62, roles: ['doctor', 'admin'], plan: 'clinica' },
    {
      location: { pathname: '/app', hash: '#tareas?tarea=ABC123&hilo=1' },
      navigator: { userAgent: UA_CHROME, language: 'es-ES' },
      screen: { width: 1920, height: 1080 },
      innerWidth: 1440,
      innerHeight: 900,
      devicePixelRatio: 1.25,
      zona: 'Europe/Madrid',
      ahora: new Date('2026-12-08T10:00:00Z'),
    },
  );
  assert.deepEqual(ctx, {
    appVersion: '2.3.1',
    build: '62',
    ruta: '/app#tareas',
    navegador: 'Chrome 131',
    plataforma: 'Windows',
    pantalla: '1920x1080 (ventana 1440x900) @1.25x',
    zona: 'Europe/Madrid',
    idioma: 'es-ES',
    roles: ['doctor', 'admin'],
    plan: 'clinica',
    errores: [],
    enviadoAt: '2026-12-08T10:00:00.000Z',
  });
  assert.equal(S.rutaSinConsulta('/d/token?x=1', ''), '/d/token');
  assert.equal(S.rutaSinConsulta('/app', '#'), '/app');
});

test('contextoTecnico sin navegador: todo null o vacío, nunca undefined', () => {
  S.limpiarErroresRecientes();
  const ctx = S.contextoTecnico({}, { zona: null });
  for (const [k, v] of Object.entries(ctx)) assert.notEqual(v, undefined, k);
  assert.equal(ctx.ruta, null);
  assert.equal(ctx.navegador, null);
  assert.deepEqual(ctx.roles, []);
});

test('navegador y plataforma de los user-agent habituales', () => {
  assert.equal(S.navegadorDeUserAgent('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36 Edg/131.0.2903'), 'Edge 131');
  assert.equal(S.navegadorDeUserAgent('Mozilla/5.0 (Windows NT 10.0; rv:133.0) Gecko/20100101 Firefox/133.0'), 'Firefox 133');
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
  assert.equal(S.navegadorDeUserAgent(iphone), 'Safari 18');
  assert.equal(S.plataformaDe({ userAgent: iphone }), 'iOS');
  assert.equal(S.plataformaDe({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 7) Chrome/131.0 Mobile' }), 'Android');
});

test('errores recientes: guarda los 5 últimos, recortados a 500 y sin consulta en las URLs', () => {
  S.limpiarErroresRecientes();
  const oyentes = {};
  const ventana = {
    addEventListener: (t, f) => { oyentes[t] = f; },
    removeEventListener: (t) => { delete oyentes[t]; },
  };
  const quitar = S.registrarErroresRecientes(ventana);
  assert.equal(S.registrarErroresRecientes(ventana), quitar, 'registrar dos veces no duplica');
  for (let i = 1; i <= 7; i++) oyentes.error({ error: new TypeError(`fallo ${i}`), filename: 'https://salufile.com/assets/app.js?v=1', lineno: i });
  oyentes.unhandledrejection({ reason: new Error('x'.repeat(900)) });
  oyentes.unhandledrejection({ reason: 'No se pudo abrir https://x.com/d/abc?token=SECRETO&a=1 ahora' });
  const e = S.erroresRecientes();
  assert.equal(e.length, 5);
  assert.deepEqual(e.slice(0, 3), ['TypeError: fallo 5 (app.js:5)', 'TypeError: fallo 6 (app.js:6)', 'TypeError: fallo 7 (app.js:7)']);
  assert.equal(e[3].length, 500);
  assert.equal(e[4], 'No se pudo abrir https://x.com/d/abc ahora');
  assert.ok(!e.join(' ').includes('SECRETO'));
  // Y llegan al contexto.
  assert.deepEqual(S.contextoTecnico({}, { zona: null }).errores, e);
  quitar();
  assert.deepEqual(Object.keys(oyentes), []);
  S.limpiarErroresRecientes();
});

// ─── Textos ──────────────────────────────────────────────────────────────────

const marcadores = (s) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort();

test('textos: las mismas claves, ninguna vacía y los mismos marcadores en los 5 idiomas', () => {
  assert.deepEqual(Object.keys(S.TEXTOS_SOPORTE).sort(), ['de', 'en', 'es', 'fr', 'it']);
  const claves = Object.keys(S.TEXTOS_SOPORTE.es).sort();
  for (const [idioma, tabla] of Object.entries(S.TEXTOS_SOPORTE)) {
    assert.deepEqual(Object.keys(tabla).sort(), claves, idioma);
    for (const k of claves) {
      assert.equal(typeof tabla[k], 'string', `${idioma}.${k}`);
      assert.ok(tabla[k].trim().length > 0, `${idioma}.${k} vacío`);
      assert.deepEqual(marcadores(tabla[k]), marcadores(S.TEXTOS_SOPORTE.es[k]), `${idioma}.${k} marcadores`);
      assert.doesNotMatch(tabla[k], /\p{Extended_Pictographic}/u, `${idioma}.${k} lleva emoji`);
    }
  }
});

test('textos: cada estado y categoría tiene su etiqueta; idioma desconocido = castellano', () => {
  for (const idioma of S.IDIOMAS_SOPORTE) {
    const t = S.textosSoporte(idioma);
    for (const e of S.ESTADOS_TICKET) assert.ok(S.etiquetaEstado(t, e) && S.etiquetaEstado(t, e) !== e, `${idioma} ${e}`);
    for (const c of S.CATEGORIAS_TICKET) assert.ok(S.etiquetaCategoria(t, c), `${idioma} ${c}`);
  }
  assert.equal(S.textosSoporte('en-GB'), S.TEXTOS_SOPORTE.en);
  assert.equal(S.textosSoporte('pt'), S.TEXTOS_SOPORTE.es);
  assert.equal(S.textosSoporte(null), S.TEXTOS_SOPORTE.es);
  assert.equal(S.formatearTexto(S.TEXTOS_SOPORTE.es.enviadoTitulo, { numero: 104 }), 'Consulta enviada: T-104');
});

test('mensajes de adjunto y de error de las callables', () => {
  const t = S.textosSoporte('es');
  assert.match(S.mensajeAdjuntoNoValido(t, 'tamano', { name: 'grande.png', size: 9 * 1024 * 1024 }, 'es'), /«grande\.png» ocupa 9 MB/);
  assert.match(S.mensajeAdjuntoNoValido(t, 'tipo', { name: 'a.heic', size: 1 }, 'es'), /PNG, JPEG, WEBP o GIF/);
  assert.equal(S.mensajeDeErrorSoporte(t, { code: 'functions/unauthenticated' }, 'X', 'SaluFact'), 'Tu sesión ha caducado. Vuelve a entrar en SaluFact y repite la operación.');
  assert.equal(S.mensajeDeErrorSoporte(t, { code: 'resource-exhausted' }, 'X', 'SaluFile'), t.errorLimite);
  assert.equal(S.mensajeDeErrorSoporte(t, new Error('raro'), 'Por defecto en {{app}}', 'SaluFirst'), 'Por defecto en SaluFirst');
});

// ─── Formato de las respuestas ───────────────────────────────────────────────

test('formato: párrafos, negrita y listas, sin HTML', () => {
  const b = S.bloquesDeTexto('Hola **Ana**,\nmira esto:\n\n- Paso **uno**\n- Paso dos\n1. Primero\n2) Segundo\n\n## Nota\n<b>no es html</b>');
  assert.deepEqual(b, [
    { tipo: 'parrafo', lineas: [[{ texto: 'Hola ', negrita: false }, { texto: 'Ana', negrita: true }, { texto: ',', negrita: false }], [{ texto: 'mira esto:', negrita: false }]] },
    { tipo: 'lista', ordenada: false, elementos: [[{ texto: 'Paso ', negrita: false }, { texto: 'uno', negrita: true }], [{ texto: 'Paso dos', negrita: false }]] },
    { tipo: 'lista', ordenada: true, elementos: [[{ texto: 'Primero', negrita: false }], [{ texto: 'Segundo', negrita: false }]] },
    { tipo: 'parrafo', lineas: [[{ texto: 'Nota', negrita: true }], [{ texto: '<b>no es html</b>', negrita: false }]] },
  ]);
  assert.deepEqual(S.bloquesDeTexto(''), []);
  assert.deepEqual(S.bloquesDeTexto(null), []);
});
