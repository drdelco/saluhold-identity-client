// Coberturas del paciente (D16): catálogo único, selección doble de las
// mutualidades, registro de EIOPA.
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../dist-cjs/coberturas/index.js');

const CAB = '"International Name";"Name of NCA";"Home Country";"Identification code";"LEI";"Official name of the entity";"Cross border status";"EU Country where the entity operates";"Local/Commercial name";"Registration start date";"Registration end date";"Street Name";"Street Number";"Post Code";"City";"County";"Website address";"Operation Start Date";"Operation End Date";';
const fila = (pais, codigo, nombre, estado, opera, extra = {}) => [
  nombre, 'NCA', pais, codigo, 'LEI', nombre, estado, opera, extra.comercial || '', '01/01/2000 00:00:00', extra.fin || '', '', '', '', '', '', extra.web || '', '01/01/2000 00:00:00', '',
].map((v) => `"${v}"`).join(';') + ';';
const CSV = [CAB,
  fila('ES', 'C0320', 'SANITAS, SOCIEDAD ANONIMA DE SEGUROS.', 'Domestic undertaking', 'ES', { web: 'https://www.sanitas.es' }),
  fila('ES', 'C0124', 'SEGURCAIXA ADESLAS, SOCIEDAD ANONIMA DE SEGUROS Y REASEGUROS', 'Domestic undertaking', 'ES'),
  fila('ES', 'C0461', 'ASISA, ASISTENCIA SANITARIA INTERPROVINCIAL DE SEGUROS, S.A.U.', 'Domestic undertaking', 'ES'),
  fila('ES', 'C0161', 'DKV SEGUROS Y REASEGUROS, SOCIEDAD ANONIMA ESPAÑOLA', 'Domestic undertaking', 'ES'),
  fila('ES', 'C0999', 'ACME VIDA, S.A. DE SEGUROS', 'Domestic undertaking', 'ES'),
  fila('ES', 'R0019', 'MAPFRE RE, COMPAÑIA DE REASEGUROS, S.A.', 'Domestic undertaking', 'ES'),
  fila('ES', 'C0001', 'DE BAJA, S.A.', 'Domestic undertaking', 'ES', { fin: '01/01/2020 00:00:00' }),
  fila('BE', '938', 'Cigna Life Insurance Company of Europe|Cigna Life Insurance Company of Europe', 'EEA branch', 'ES'),
  fila('BE', '938', 'Cigna Life Insurance Company of Europe', 'EEA FPS', 'ES'),
  fila('MT', 'C 3500', 'ELMO INSURANCE LIMITED', 'Domestic undertaking', 'MT'),
  fila('FR', '123', 'ASSUREUR FPS', 'EEA FPS', 'ES'),
].join('\r\n');

const HOY = '2026-11-28';
const catalogo = () => C.catalogoInicial(C.leerRegistroEiopa(CSV));

test('registro de EIOPA: españolas y sucursales en España; sin reaseguradoras, bajas, FPS ni otros países', () => {
  const f = C.leerRegistroEiopa(CSV);
  assert.deepEqual(f.map((x) => x.id), ['ase-BE-938', 'ase-C0124', 'ase-C0161', 'ase-C0320', 'ase-C0461', 'ase-C0999']);
  assert.equal(f.find((x) => x.id === 'ase-BE-938').presencia, 'sucursal');
  assert.equal(f.find((x) => x.id === 'ase-BE-938').nombreOficial, 'Cigna Life Insurance Company of Europe');
  assert.equal(f.find((x) => x.id === 'ase-C0320').web, 'https://www.sanitas.es');
  assert.throws(() => C.leerRegistroEiopa('"a";"b"\n"1";"2"'), /columnas/);
});

test('catálogo inicial: sanitarias conocidas con su nombre, mutualidades y las 18 mutuas', () => {
  const k = catalogo();
  const s = C.entidadPorId(k, 'ase-C0124');
  assert.equal(s.nombre, 'Adeslas');
  assert.ok(s.alias.includes('SegurCaixa Adeslas'));
  assert.equal(s.sanitaria, true);
  assert.equal(C.entidadPorId(k, 'ase-C0999').sanitaria, false);
  assert.equal(C.entidadPorId(k, 'ase-C0999').nombre, 'Acme Vida');
  assert.equal(C.entidadPorId(k, 'ase-BE-938').nombre, 'Cigna');
  assert.equal(k.filter((e) => e.tipo === 'mutua_laboral').length, 18);
  assert.equal(C.entidadPorId(k, 'mcss-061').nombre, 'Fremap');
  assert.equal(C.entidadPorId(k, 'mcss-274').alias[0], 'Ibermutuamur');
  assert.deepEqual(k.filter((e) => e.tipo === 'mutualidad').map((e) => e.id), ['mut-ISFAS', 'mut-MUFACE', 'mut-MUGEJU']);
  assert.equal(k[0].tipo, 'mutualidad', 'mutualidades primero');
});

test('buscar: sin tildes, por alias y clave, sanitarias primero, solo activas', () => {
  const k = catalogo();
  assert.equal(C.buscarEntidades(k, 'segurcaixa')[0].id, 'ase-C0124');
  assert.equal(C.buscarEntidades(k, 'C0320')[0].id, 'ase-C0320');
  assert.equal(C.buscarEntidades(k, 'ibermutuamur', { tipo: 'mutua_laboral' })[0].nombre, 'Ibermutua');
  assert.equal(C.buscarEntidades(k, 'asisa')[0].id, 'ase-C0461');
  const todas = C.buscarEntidades(k, '', { tipo: 'aseguradora' });
  assert.equal(todas[todas.length - 1].sanitaria, false, 'las no sanitarias al final');
  const sinActiva = k.map((e) => (e.id === 'ase-C0161' ? { ...e, activa: false } : e));
  assert.equal(C.buscarEntidades(sinActiva, 'dkv').length, 0);
  assert.equal(C.buscarEntidades(sinActiva, 'dkv', { incluirInactivas: true }).length, 1);
});

test('mutualidades: selección doble, solo prestadoras con concierto vigente', () => {
  const k = catalogo();
  assert.deepEqual(C.prestadorasVigentes(k, 'mut-MUFACE', HOY).map((e) => e.nombre).sort(), ['ASISA', 'Adeslas']);
  assert.deepEqual(C.prestadorasVigentes(k, 'mut-ISFAS', '2027-01-15'), [], 'ISFAS 2027: desierto');
  assert.deepEqual(C.prestadorasVigentes(k, 'ase-C0320', HOY), [], 'una aseguradora no es mutualidad');
  const ok = C.validarCoberturas([
    { tipo: 'mutualidad', mutualidadId: 'mut-MUFACE', prestadoraId: 'ase-C0124', afiliacion: ' 28/123456 ' },
    { tipo: 'privada', aseguradoraId: 'ase-C0320', poliza: '' },
    { tipo: 'privada', aseguradoraId: 'ase-C0161', poliza: 'EMPRESA-77' },
    { tipo: 'mutua_laboral', mutuaId: 'mcss-061' },
  ], k, HOY);
  assert.equal(ok.ok, true);
  assert.equal(ok.coberturas[0].afiliacion, '28/123456');
  assert.equal(ok.coberturas[1].poliza, null);
  assert.equal(C.textoCobertura(ok.coberturas[0], k), 'MUFACE · Adeslas');
  assert.deepEqual(ok.coberturas.map(C.claveCobertura), ['mutualidad:mut-MUFACE:ase-C0124', 'privada:ase-C0320', 'privada:ase-C0161', 'mutua:mcss-061']);
  // DKV ya no tiene concierto con MUFACE.
  const sinConcierto = C.validarCoberturas([{ tipo: 'mutualidad', mutualidadId: 'mut-MUFACE', prestadoraId: 'ase-C0161' }], k, HOY);
  assert.deepEqual(sinConcierto, { ok: false, motivo: 'prestadora_sin_concierto', indice: 0 });
  // …salvo que ya estuviera en la ficha (no se obliga a corregirla por un cambio de concierto).
  const previa = { tipo: 'mutualidad', mutualidadId: 'mut-MUFACE', prestadoraId: 'ase-C0161', afiliacion: null };
  assert.equal(C.validarCoberturas([previa], k, HOY, [previa]).ok, true);
  // Sanidad pública.
  assert.equal(C.validarCoberturas([{ tipo: 'mutualidad', mutualidadId: 'mut-ISFAS', prestadoraId: C.PRESTADORA_PUBLICA }], k, '2027-03-01').ok, true);
  assert.equal(C.textoCobertura({ tipo: 'mutualidad', mutualidadId: 'mut-ISFAS', prestadoraId: 'publica', afiliacion: null }, k), 'ISFAS · Sanidad pública');
});

test('validar: lo que no sale del catálogo no entra', () => {
  const k = catalogo();
  const v = (l, hoy = HOY) => C.validarCoberturas(l, k, hoy);
  assert.equal(v([{ tipo: 'privada', aseguradoraId: 'Sanitas' }]).motivo, 'entidad');
  assert.equal(v([{ tipo: 'privada', aseguradoraId: 'mut-MUFACE' }]).motivo, 'no_es_aseguradora');
  assert.equal(v([{ tipo: 'mutualidad', mutualidadId: 'ase-C0320', prestadoraId: 'ase-C0124' }]).motivo, 'no_es_mutualidad');
  assert.equal(v([{ tipo: 'mutua_laboral', mutuaId: 'ase-C0320' }]).motivo, 'no_es_mutua');
  assert.equal(v([{ tipo: 'privada', aseguradoraId: 'ase-C0320' }, { tipo: 'privada', aseguradoraId: 'ase-C0320' }]).motivo, 'repetida');
  assert.equal(v([{ tipo: 'otra' }]).motivo, 'tipo');
  assert.equal(v('x').motivo, 'tipo');
  assert.equal(v(Array.from({ length: 6 }, (_, i) => ({ tipo: 'mutua_laboral', mutuaId: `mcss-00${i}` }))).motivo, 'demasiadas');
  const baja = k.map((e) => (e.id === 'ase-C0161' ? { ...e, activa: false } : e));
  assert.equal(C.validarCoberturas([{ tipo: 'privada', aseguradoraId: 'ase-C0161' }], baja, HOY).motivo, 'entidad_inactiva');
  assert.equal(C.validarCoberturas([{ tipo: 'privada', aseguradoraId: 'ase-C0161', poliza: null }], baja, HOY, [{ tipo: 'privada', aseguradoraId: 'ase-C0161', poliza: 'x' }]).ok, true);
});

test('comparar con el registro: altas, bajas, vuelve, cambios; no toca lo del superadmin', () => {
  let k = catalogo();
  k = k.map((e) => (e.id === 'ase-C0999' ? { ...e, nombre: 'Acme (a mano)', sanitaria: true } : e));
  const CSV2 = CSV.replaceAll('ACME VIDA, S.A. DE SEGUROS', 'ACME VIDA Y SALUD, S.A. DE SEGUROS')
    .split('\r\n').filter((l) => !l.includes('"C0161"')).join('\r\n')
    + '\r\n' + fila('ES', 'C0800', 'NUEVA ASEGURADORA, S.A.', 'Domestic undertaking', 'ES');
  const c = C.compararConRegistro(k, C.leerRegistroEiopa(CSV2));
  assert.deepEqual(c.nuevas.map((e) => e.id), ['ase-C0800']);
  assert.deepEqual(c.bajas.map((e) => e.id), ['ase-C0161']);
  assert.deepEqual(c.cambios, [{ id: 'ase-C0999', campo: 'nombreOficial', antes: 'ACME VIDA, S.A. DE SEGUROS', despues: 'ACME VIDA Y SALUD, S.A. DE SEGUROS' }]);
  const k2 = C.aplicarComparacion(k, c, '2026-11-28T10:00:00Z');
  const acme = C.entidadPorId(k2, 'ase-C0999');
  assert.equal(acme.nombre, 'Acme (a mano)', 'el nombre que puso el superadmin se queda');
  assert.equal(acme.sanitaria, true);
  assert.equal(acme.nombreOficial, 'ACME VIDA Y SALUD, S.A. DE SEGUROS');
  assert.equal(C.entidadPorId(k2, 'ase-C0161').activa, false);
  assert.equal(C.entidadPorId(k2, 'mcss-061').activa, true, 'las mutuas no vienen del registro: no se dan de baja');
  // Vuelve a aparecer.
  const c3 = C.compararConRegistro(k2, C.leerRegistroEiopa(CSV));
  assert.deepEqual(c3.altasDeNuevo.map((e) => e.id), ['ase-C0161']);
  assert.equal(C.entidadPorId(C.aplicarComparacion(k2, c3, 'x'), 'ase-C0161').activa, true);
});

test('cambios del superadmin: lista blanca y conciertos válidos', () => {
  const k = catalogo();
  const r = C.aplicarCambiosEntidad(k, 'mut-ISFAS', { conciertos: [{ prestadoraId: 'ase-C0161', desde: '2027-01-01', hasta: '2028-12-31' }] }, 'x');
  assert.equal(r.ok, true);
  assert.equal(r.entidad.conciertos[0].prestadoraId, 'ase-C0161');
  assert.equal(C.aplicarCambiosEntidad(k, 'mut-ISFAS', { conciertos: [{ prestadoraId: 'mcss-061' }] }, 'x').ok, false);
  assert.equal(C.aplicarCambiosEntidad(k, 'mut-ISFAS', { conciertos: [{ prestadoraId: 'ase-C0124', desde: '2028-01-01', hasta: '2027-01-01' }] }, 'x').ok, false);
  assert.equal(C.aplicarCambiosEntidad(k, 'mcss-061', { sanitaria: false }, 'x').ok, false);
  const b = C.aplicarCambiosEntidad(k, 'ase-C0999', { sanitaria: true, alias: ['Acme', ' Acme ', ''], activa: false }, '2026-11-28T00:00:00Z');
  assert.deepEqual(b.entidad.alias, ['Acme']);
  assert.equal(b.entidad.bajaAt, '2026-11-28T00:00:00Z');
  assert.equal(C.aplicarCambiosEntidad(k, 'nada', {}, 'x').ok, false);
});

test('nombre corto y núcleo para casar textos antiguos', () => {
  assert.equal(C.nombreCorto('SANITAS, SOCIEDAD ANONIMA DE SEGUROS.'), 'Sanitas');
  assert.equal(C.nombreCorto('MUTUALIDAD GENERAL DE LA ABOGACIA MUTUALIDAD DE PREVISION'), 'Mutualidad General de la Abogacia Mutualidad de Prevision');
  assert.equal(C.nombreCorto('Cigna Life Insurance Company of Europe'), 'Cigna Life Insurance Company of Europe');
  assert.equal(C.nucleoDeNombre('SANITAS S.A.'), 'sanitas');
  assert.equal(C.nucleoDeNombre('Sanitas, Sociedad Anónima de Seguros'), 'sanitas');
});

test('ninguna entidad lleva claves undefined (Firestore las rechaza)', () => {
  const sinUndefined = (o, ruta = '') => {
    for (const [k, v] of Object.entries(o)) {
      assert.notEqual(v, undefined, `${ruta}${k}`);
      if (v && typeof v === 'object') sinUndefined(v, `${ruta}${k}.`);
    }
  };
  const k = catalogo();
  k.forEach((e) => sinUndefined(e, `${e.id}.`));
  sinUndefined(C.aplicarCambiosEntidad(k, 'ase-C0320', { alias: ['x'] }, 'x').entidad);
  sinUndefined(C.aplicarCambiosEntidad(k, 'mcss-061', { activa: false }, 'x').entidad);
});

test('parche de la ficha: las coberturas viajan enteras solo si cambian; vaciar es borrar', () => {
  const R = require('../dist-cjs/index.js');
  const a = [{ tipo: 'privada', aseguradoraId: 'ase-C0320', poliza: '123' }];
  const original = R.fichaEditableDesdeIdentity({ nombre: 'Ana', coberturas: a });
  assert.deepEqual(original.coberturas, a);
  assert.deepEqual(R.construirParchePaciente(original, { coberturas: [{ ...a[0] }] }).cambios, []);
  const otra = [...a, { tipo: 'mutua_laboral', mutuaId: 'mcss-061' }];
  const p = R.construirParchePaciente(original, { coberturas: otra });
  assert.deepEqual(p.cambios, ['coberturas']);
  assert.deepEqual(p.parche.coberturas, otra);
  assert.deepEqual(R.construirParchePaciente(original, { coberturas: [{ ...a[0], poliza: '999' }] }).cambios, ['coberturas'], 'cambiar la póliza es un cambio');
  const vacia = R.construirParchePaciente(original, { coberturas: [] });
  assert.deepEqual(vacia.borrar, ['coberturas']);
  assert.deepEqual(R.construirParchePaciente(original, { nombre: 'Ana' }).cambios, [], 'sin coberturas en el formulario no se tocan');
  assert.equal('aseguradora' in R.fichaEditableDesdeIdentity({ aseguradora: 'X' }), false, 'el texto libre ya no es un campo editable');
});

test('red asistencial delegada: Generali con el cuadro de Sanitas casa con la clínica que atiende Sanitas', () => {
  const CSV3 = CSV + '\r\n' + fila('ES', 'C0467', 'GENERALI ESPAÑA DE SEGUROS Y REASEGUROS, S.A.', 'Domestic undertaking', 'ES');
  const k = C.catalogoInicial(C.leerRegistroEiopa(CSV3));
  const g = C.entidadPorId(k, 'ase-C0467');
  assert.equal(g.nombre, 'Generali');
  assert.equal(g.redAsistencial[0].prestadoraId, 'ase-C0320');
  assert.deepEqual(C.redesVigentes(k, 'ase-C0467', HOY).map((e) => e.nombre), ['Sanitas']);
  assert.deepEqual(C.redesVigentes(k, 'ase-C0467', '2033-01-01'), [], 'acabado el acuerdo, ya no');
  const cob = { tipo: 'privada', aseguradoraId: 'ase-C0467', poliza: null };
  assert.deepEqual(C.clavesQueAtienden(cob, k, HOY), ['privada:ase-C0467', 'privada:ase-C0320']);
  assert.equal(C.textoCobertura(cob, k, undefined, HOY), 'Generali (cuadro de Sanitas)');
  assert.equal(C.textoCobertura(cob, k), 'Generali', 'sin día, sin red');
  // Una mutualidad casa solo con su concierto exacto.
  assert.deepEqual(C.clavesQueAtienden({ tipo: 'mutualidad', mutualidadId: 'mut-MUFACE', prestadoraId: 'ase-C0124', afiliacion: null }, k, HOY), ['mutualidad:mut-MUFACE:ase-C0124']);
  // El superadmin la edita; no puede delegar en sí misma ni una mutua.
  assert.equal(C.aplicarCambiosEntidad(k, 'ase-C0467', { redAsistencial: [{ prestadoraId: 'ase-C0467' }] }, 'x').ok, false);
  assert.equal(C.aplicarCambiosEntidad(k, 'mcss-061', { redAsistencial: [] }, 'x').ok, false);
  const r = C.aplicarCambiosEntidad(k, 'ase-C0161', { redAsistencial: [{ prestadoraId: 'ase-C0124', desde: '2027-01-01', hasta: null }] }, 'x');
  assert.equal(r.ok, true);
  assert.equal(r.entidad.redAsistencial[0].prestadoraId, 'ase-C0124');
});

test('nombre desde la clave: siempre el del catálogo vivo (renombrar cambia en todas partes)', () => {
  const k = catalogo();
  assert.equal(C.nombreDeClave('privada:ase-C0124', k), 'Adeslas');
  assert.equal(C.nombreDeClave('mutualidad:mut-MUFACE:ase-C0461', k), 'MUFACE · ASISA');
  assert.equal(C.nombreDeClave('mutua:mcss-061', k), 'Fremap');
  const renombrado = k.map((e) => (e.id === 'ase-C0124' ? { ...e, nombre: 'Adeslas Salud' } : e));
  assert.equal(C.nombreDeClave('privada:ase-C0124', renombrado), 'Adeslas Salud');
  assert.equal(C.nombreDeClave('privada:ase-NOEXISTE', k, 'Antigua'), 'Antigua');
  assert.equal(C.nombreDeClave('basura', k, 'X'), 'X');
  assert.equal(C.nombreDeClave('privada:ase-C0124', null, 'Adeslas guardado'), 'Adeslas guardado');
  assert.deepEqual(C.coberturaDeClave('mutualidad:mut-ISFAS:publica', ' 1 '), { tipo: 'mutualidad', mutualidadId: 'mut-ISFAS', prestadoraId: 'publica', afiliacion: '1' });
});
