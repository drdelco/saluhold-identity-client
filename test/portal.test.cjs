// Pruebas del contrato del Portal del Paciente (`/portal`): las guardas que
// impiden que salga lo que no debe y las ayudas de proyección.
//
//   npm test   (compila y ejecuta)

const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../dist-cjs/portal/index.js');

const elemento = (extra = {}) => ({
  app: 'salufile', clinicaId: 'c1', seccion: 'documentos', id: 'd1', tipo: 'informe',
  titulo: 'Informe ginecológico', fecha: '2026-11-27', estado: 'entregado', acciones: [{ tipo: 'descargar' }], ref: 'r1',
  ...extra,
});

test('una respuesta proyectada bien pasa limpia', () => {
  const r = { elementos: [elemento(), elemento({ id: 'd2' })], cursor: null };
  assert.deepEqual(P.revisarRespuesta(r, { seccion: 'documentos' }), []);
  assert.equal(P.exigirRespuestaLimpia(r, { seccion: 'documentos' }), r);
});

test('el centinela se detecta en cualquier valor y profundidad', () => {
  const r = { elementos: [elemento({ detalle: `Nota: ${P.CENTINELA}` })], cursor: null };
  assert.deepEqual(P.buscarCentinela(r), ['elementos[0].detalle']);
  const hondo = { a: [{ b: { c: ['x', `..${P.CENTINELA}..`] } }] };
  assert.deepEqual(P.buscarCentinela(hondo), ['a[0].b.c[1]']);
  assert.deepEqual(P.buscarCentinela(P.CENTINELA), ['(raíz)']);
});

test('las notas confidenciales y demás campos prohibidos bloquean la respuesta', () => {
  for (const campo of ['confidential_notes', 'confidentialContent', 'internalNotes', 'aiSummary', 'storagePath', 'pacienteInterno', 'downloadUrl']) {
    const r = { elementos: [{ ...elemento(), [campo]: 'algo' }] };
    const h = P.revisarRespuesta(r, { seccion: 'documentos' });
    assert.deepEqual(h, [{ ruta: `elementos[0].${campo}`, motivo: 'campo_prohibido' }], campo);
    assert.throws(() => P.exigirRespuestaLimpia(r), P.RespuestaNoLimpia, campo);
  }
});

test('el error no lleva los valores (pueden ser datos de salud)', () => {
  const r = { x: { aiSummary: 'diagnóstico secreto' } };
  try { P.exigirRespuestaLimpia(r); assert.fail('debía lanzar'); } catch (e) {
    assert.ok(e instanceof P.RespuestaNoLimpia);
    assert.doesNotMatch(e.message, /diagnóstico secreto/);
    assert.match(e.message, /x\.aiSummary \(campo_prohibido\)/);
  }
});

test('el contenido clínico solo sale en historia activa (fase 7)', () => {
  const r = { elementos: [{ ...elemento({ seccion: 'historia' }), medicalData: { soap: { diagnosis: 'x' } } }] };
  const fuera = P.revisarRespuesta(r, { seccion: 'documentos' });
  assert.ok(fuera.some((h) => h.ruta === 'elementos[0].medicalData' && h.motivo === 'campo_solo_historia'));
  assert.ok(P.revisarRespuesta(r, { seccion: 'historia' }).length > 0, 'historia sin activar = sigue bloqueado');
  assert.deepEqual(P.revisarRespuesta(r, { seccion: 'historia', historiaActiva: true }), []);
  // Las prohibidas siguen prohibidas también con la historia activa.
  const conf = { elementos: [{ ...elemento({ seccion: 'historia' }), confidential_notes: 'x' }] };
  assert.equal(P.revisarRespuesta(conf, { seccion: 'historia', historiaActiva: true })[0].motivo, 'campo_prohibido');
  // Fase 7: la sección ya se sirve; la encienden los interruptores (Identity y clínica).
  assert.ok(!P.SECCIONES_APAGADAS.includes('historia'));
  assert.deepEqual([...P.TIPOS_HISTORIA], ['episodio', 'informe', 'solicitud']);
  assert.ok(P.APARTADOS_HISTORIA.includes('diagnostico') && !P.APARTADOS_HISTORIA.some((a) => /confiden/i.test(a)));
});

test('soloCampos copia solo la lista blanca', () => {
  const doc = { date: '2026-12-01', startTime: '10:00', internalNotes: 'no', status: 'confirmed', nuevoCampo: 'mañana', vacio: undefined };
  assert.deepEqual(P.soloCampos(doc, ['date', 'startTime', 'status', 'vacio']), { date: '2026-12-01', startTime: '10:00', status: 'confirmed' });
  assert.deepEqual(P.soloCampos(null, ['a']), {});
});

test('fechaPortal entiende Timestamp, Date, ms y textos', () => {
  const iso = '2026-11-27T10:00:00.000Z';
  assert.equal(P.fechaPortal({ toDate: () => new Date(iso) }), iso);
  assert.equal(P.fechaPortal({ seconds: Date.parse(iso) / 1000 }), iso);
  assert.equal(P.fechaPortal({ _seconds: Date.parse(iso) / 1000 }), iso);
  assert.equal(P.fechaPortal(new Date(iso)), iso);
  assert.equal(P.fechaPortal(Date.parse(iso)), iso);
  assert.equal(P.fechaPortal('2026-11-27'), '2026-11-27');
  assert.equal(P.fechaPortal('no es fecha'), null);
  assert.equal(P.fechaPortal(null), null);
});

test('textoPortal recorta y limpia', () => {
  assert.equal(P.textoPortal('  hola \n  mundo '), 'hola mundo');
  assert.equal(P.textoPortal(''), null);
  assert.equal(P.textoPortal('abcdef', 4), 'abc…');
});

test('validarPeticion: versión, sección por app, historia, referencias', () => {
  const base = { v: 1, operacion: 'listar', pacienteId: 'p1', clinicaIds: ['c1'], seccion: 'citas', solicitudId: 's1', idioma: 'es' };
  assert.equal(P.validarPeticion(base, 'salufile'), null);
  assert.equal(P.validarPeticion({ ...base, v: 2 }, 'salufile').codigo, 'version');
  assert.equal(P.validarPeticion(base, 'salufact').codigo, 'seccion', 'SaluFact no sirve citas');
  assert.equal(P.validarPeticion({ ...base, seccion: 'historia' }, 'salufile'), null);
  assert.equal(P.validarPeticion({ ...base, seccion: 'historia' }, 'salufirst').codigo, 'seccion');
  assert.equal(P.validarPeticion({ ...base, operacion: 'descargar' }, 'salufile').codigo, 'argumento');
  assert.equal(P.validarPeticion({ ...base, operacion: 'descargar', ref: 'r' }, 'salufile'), null);
  assert.equal(P.validarPeticion({ ...base, operacion: 'descargar', ref: 'r', traducirA: 'en' }, 'salufile'), null);
  assert.equal(P.validarPeticion({ ...base, operacion: 'descargar', ref: 'r', traducirA: null }, 'salufile'), null);
  assert.equal(P.validarPeticion({ ...base, operacion: 'descargar', ref: 'r', traducirA: 'EN' }, 'salufile').codigo, 'argumento');
  assert.equal(P.validarPeticion({ ...base, operacion: 'descargar', ref: 'r', traducirA: '../x' }, 'salufile').codigo, 'argumento');
  assert.equal(P.validarPeticion({ ...base, traducirA: 'en' }, 'salufile').codigo, 'argumento', 'solo al descargar');
  assert.equal(P.validarPeticion({ ...base, pacienteId: '' }, 'salufile').codigo, 'argumento');
  assert.equal(P.validarPeticion({ ...base, clinicaIds: [''] }, 'salufile').codigo, 'argumento');
  assert.equal(P.validarPeticion(null, 'salufile').codigo, 'argumento');
});

test('cada app declara sus secciones y todas existen', () => {
  for (const app of P.APPS_PORTAL) assert.ok(P.SECCIONES_POR_APP[app].length > 0, app);
  assert.equal(P.PUENTE_PORTAL, 'portalPacienteBridge');
  // Recetas (fase 2b): solo SaluFile, y se puede listar.
  assert.ok(P.SECCIONES_POR_APP.salufile.includes('recetas'));
  assert.ok(!P.SECCIONES_POR_APP.salufirst.includes('recetas'));
  const base = { v: 1, operacion: 'listar', pacienteId: 'p', clinicaIds: ['c'], solicitudId: 's', idioma: 'es' };
  assert.equal(P.validarPeticion({ ...base, seccion: 'recetas' }, 'salufile'), null);
  assert.equal(P.validarPeticion({ ...base, seccion: 'recetas' }, 'salufact').codigo, 'seccion');
});

// ─── La cuenta de acceso (2026-11-27) ───────────────────────────────────────

test('la dirección técnica sale del documento canónico y es estable', async () => {
  const a = await P.emailDeCuentaPortal('5004388W');
  const b = await P.emailDeCuentaPortal(' 05004388-w ');
  assert.equal(a, b, 'el mismo DNI escrito de dos formas da la misma cuenta');
  assert.match(a, /^p[0-9a-f]{40}@cuentas\.mi\.salufile\.com$/);
  assert.doesNotMatch(a, /05004388/, 'el documento no aparece en la dirección');
  assert.notEqual(await P.emailDeCuentaPortal('X1234567L'), a);
  assert.equal(await P.emailDeCuentaPortal(''), null);
  // Valor fijo: si cambia la fórmula, las cuentas existentes dejan de casar.
  const crypto = require('node:crypto');
  const esperado = 'p' + crypto.createHash('sha256').update('salu-portal-cuenta:05004388W').digest('hex').slice(0, 40) + '@cuentas.mi.salufile.com';
  assert.equal(a, esperado);
  assert.equal(P.TENANT_PACIENTES, 'pacientes-65lnv');
});

test('códigos: forma, normalización y formato', () => {
  assert.equal(P.normalizarCodigoPortal(' abcd-ef23 '), 'ABCDEF23');
  assert.equal(P.esCodigoPortal('ABCD-EF23'), true);
  assert.equal(P.esCodigoPortal('ABCD-EF2'), false, 'corto');
  assert.equal(P.esCodigoPortal('ABCD-EF2O'), false, 'O no está en el alfabeto');
  assert.equal(P.esCodigoPortal('ABCD-EF21'), false, '1 no está en el alfabeto');
  assert.equal(P.formatoCodigoPortal('abcdef23'), 'ABCD-EF23');
  for (const c of 'ILO01') assert.ok(!P.ALFABETO_CODIGO_PORTAL.includes(c), c);
});

test('contraseña: mínimo 8, ni el documento ni de un solo tipo', () => {
  assert.deepEqual(P.motivosContrasenaPortal('abc12345', '05004388W'), []);
  assert.ok(P.motivosContrasenaPortal('abc1234').includes('corta'));
  assert.ok(P.motivosContrasenaPortal('abcdefghij').includes('solo_un_tipo'));
  assert.ok(P.motivosContrasenaPortal('1234567890').includes('solo_un_tipo'));
  assert.ok(P.motivosContrasenaPortal('mi05004388w!', '5004388W').includes('es_el_documento'));
  assert.ok(P.motivosContrasenaPortal('a1'.repeat(70)).includes('larga'));
});

test('configuración del portal de una clínica: apagado y solo en persona por defecto', () => {
  const ninguna = { salufile: false, salufirst: false, salufact: false };
  assert.deepEqual(P.configPortalDe(null), { activo: false, apps: ninguna, codigoSinSms: 'presencial', historia: false });
  // Cada app abre lo suyo; «activo» = alguna.
  assert.deepEqual(P.configPortalDe({ portalPaciente: { apps: { salufirst: true }, codigoSinSms: 'email' } }), { activo: true, apps: { ...ninguna, salufirst: true }, codigoSinSms: 'email', historia: false });
  // La historia solo cuenta con SaluFile abierto.
  assert.equal(P.configPortalDe({ portalPaciente: { apps: { salufirst: true }, historia: true } }).historia, false);
  assert.equal(P.configPortalDe({ portalPaciente: { apps: { salufile: true }, historia: true } }).historia, true);
  assert.equal(P.configPortalDe({ portalPaciente: { apps: { salufile: true }, historia: 'si' } }).historia, false);
  assert.deepEqual(P.configPortalDe({ portalPaciente: { apps: { salufile: 'si', salufact: 1 }, codigoSinSms: 'sms' } }), { activo: false, apps: ninguna, codigoSinSms: 'presencial', historia: false });
  // El «activo» de antes ya no abre nada (se migra a apps).
  assert.equal(P.configPortalDe({ portalPaciente: { activo: true } }).activo, false);
});

test('referencias opacas: ida y vuelta, y lo que no lo es se rechaza', () => {
  const r = P.refPortal('cita', 'clinicaÁ', 'abc/123');
  assert.match(r, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(P.leerRefPortal(r), ['cita', 'clinicaÁ', 'abc/123']);
  assert.deepEqual(P.leerRefPortal(r, 3), ['cita', 'clinicaÁ', 'abc/123']);
  assert.equal(P.leerRefPortal(r, 2), null);
  for (const malo of [null, '', 'no válido', 'clinics/x/appointments/y', 'a'.repeat(700), P.refPortal('x').slice(0, -2) + '!!']) {
    assert.equal(P.leerRefPortal(malo), null, String(malo));
  }
  // Una referencia de partes vacías no vale.
  assert.equal(P.leerRefPortal(Buffer.from('["a",""]').toString('base64url')), null);
});

test('zona y datos de un elemento pasan por las mismas guardas', () => {
  const limpio = { elementos: [elemento({ zona: 'Europe/Madrid', datos: { hora: '10:00', profesional: 'Dra. X' } })], cursor: null };
  assert.deepEqual(P.revisarRespuesta(limpio, { seccion: 'citas' }), []);
  const sucio = { elementos: [elemento({ datos: { internalNotes: 'x', nota: P.CENTINELA } })], cursor: null };
  const motivos = P.revisarRespuesta(sucio, { seccion: 'citas' }).map((h) => h.motivo).sort();
  assert.deepEqual(motivos, ['campo_prohibido', 'centinela']);
});
