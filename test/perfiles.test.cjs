// Perfiles a cargo del Portal del Paciente (fase 5b): edades, vínculos y
// cuenta propia, tal como dicen las Condiciones de uso (cláusula 7.3).
const test = require('node:test');
const assert = require('node:assert/strict');
const P = require('../dist-cjs/portal/index.js');

test('edad en un día y cumpleaños (29 de febrero → 1 de marzo)', () => {
  assert.equal(P.edadEnDia('2012-06-15', '2026-06-14'), 13);
  assert.equal(P.edadEnDia('2012-06-15', '2026-06-15'), 14);
  assert.equal(P.edadEnDia(null, '2026-06-15'), null);
  assert.equal(P.edadEnDia('2012-13-40', '2026-06-15'), null);
  assert.equal(P.diaQueCumple('2012-06-15', 16), '2028-06-15');
  assert.equal(P.diaQueCumple('2012-02-29', 15), '2027-03-01');
  assert.equal(P.edadEnDia('2012-02-29', '2027-02-28'), 14);
  assert.equal(P.edadEnDia('2012-02-29', '2027-03-01'), 15);
});

test('menor: el responsable lo ve todo hasta los 16 (salvo lo reservado a mano); cerrado a los 16', () => {
  const m = (nac, hoy) => P.estadoDePerfil({ tipo: 'menor', nacimiento: nac }, hoy);
  const nino = m('2016-03-10', '2026-11-29');
  assert.equal(nino.etapa, 'pleno');
  assert.deepEqual(nino.restricciones, ['reservado']);
  const ado = m('2012-01-10', '2026-11-29');
  assert.equal(ado.etapa, 'pleno', 'de 14 a 15 también lo ve todo (Diego, 29-11)');
  assert.deepEqual(ado.restricciones, ['reservado'], 'solo lo reservado a mano');
  assert.equal(ado.separacionEl, '2028-01-10');
  assert.equal(ado.avisoSeparacion, false);
  // 60 días antes de los 16: aviso; el día que cumple: cerrado.
  assert.equal(m('2010-12-20', '2026-11-29').avisoSeparacion, true);
  assert.equal(m('2010-12-20', '2026-10-21').avisoSeparacion, true);
  assert.equal(m('2010-12-20', '2026-10-20').avisoSeparacion, false);
  assert.equal(m('2010-12-20', '2026-12-19').etapa, 'pleno');
  assert.equal(m('2010-12-20', '2026-12-20').etapa, 'cerrado');
  // Sin fecha de nacimiento no se gestiona.
  assert.equal(m(null, '2026-11-29').etapa, 'cerrado');
});

test('adulto con apoyos: no se separa por edad; el alcance lo fija la clínica', () => {
  const a = P.estadoDePerfil({ tipo: 'apoyo', nacimiento: '1940-01-01', alcance: 'completo' }, '2026-11-29');
  assert.equal(a.etapa, 'pleno');
  assert.deepEqual(a.restricciones, ['reservado']);
  const l = P.estadoDePerfil({ tipo: 'apoyo', nacimiento: '1940-01-01', alcance: 'limitado' }, '2026-11-29');
  assert.equal(l.etapa, 'protegido');
  assert.deepEqual(l.restricciones, ['salud_sexual', 'conversaciones', 'reservado']);
  assert.equal(P.estadoDePerfil({ tipo: 'apoyo', nacimiento: null }, '2026-11-29').etapa, 'pleno');
});

test('vínculos válidos e inválidos', () => {
  const base = { perfilId: 'p', responsableId: 'r', tipo: 'menor', vinculo: 'madre', nacimientoPerfil: '2016-01-01', nacimientoResponsable: '1985-01-01' };
  const hoy = '2026-11-29';
  assert.equal(P.motivoVinculoNoValido(base, hoy), null);
  assert.equal(P.motivoVinculoNoValido({ ...base, responsableId: 'p' }, hoy), 'mismo');
  assert.equal(P.motivoVinculoNoValido({ ...base, vinculo: 'curador' }, hoy), 'vinculo');
  assert.equal(P.motivoVinculoNoValido({ ...base, tipo: 'otro' }, hoy), 'tipo');
  assert.equal(P.motivoVinculoNoValido({ ...base, nacimientoPerfil: null }, hoy), 'perfil_sin_fecha');
  assert.equal(P.motivoVinculoNoValido({ ...base, nacimientoPerfil: '2010-11-29' }, hoy), 'menor_de_16_o_mas');
  assert.equal(P.motivoVinculoNoValido({ ...base, nacimientoResponsable: '2010-01-01' }, hoy), 'responsable_menor_de_edad');
  assert.equal(P.motivoVinculoNoValido({ ...base, nacimientoResponsable: null }, hoy), 'responsable_sin_fecha');
  const apoyo = { ...base, tipo: 'apoyo', vinculo: 'guardador', alcance: 'limitado', nacimientoPerfil: '1940-01-01' };
  assert.equal(P.motivoVinculoNoValido(apoyo, hoy), null);
  assert.equal(P.motivoVinculoNoValido({ ...apoyo, nacimientoPerfil: '2012-01-01' }, hoy), 'apoyo_menor_de_edad');
  assert.equal(P.motivoVinculoNoValido({ ...apoyo, alcance: 'todo' }, hoy), 'alcance');
  // Cada motivo tiene su texto para la clínica.
  for (const k of ['mismo', 'tipo', 'vinculo', 'alcance', 'perfil_sin_fecha', 'menor_de_16_o_mas', 'apoyo_menor_de_edad', 'responsable_sin_fecha', 'responsable_menor_de_edad']) {
    assert.ok(P.TEXTO_MOTIVO_VINCULO[k], k);
  }
});

test('cuenta propia: 16 o más sí; 14-15 solo invitado y sin perfil vivo; menos de 14 no', () => {
  const hoy = '2026-11-29';
  const c = (nac, vinculos = [], origen = 'autoservicio') => P.motivoSinCuentaPropia({ nacimiento: nac, vinculos, origen }, hoy);
  assert.equal(c('1980-01-01'), null);
  assert.equal(c('2010-01-01'), null);
  assert.equal(c('2010-01-01', [{ tipo: 'menor' }]), null);
  assert.equal(c('2012-01-01'), 'menor_sin_clinica');
  assert.equal(c('2012-01-01', [], 'invitacion'), null);
  assert.equal(c('2012-01-01', [{ tipo: 'menor' }], 'invitacion'), 'perfil_activo');
  assert.equal(c('2016-01-01', [], 'invitacion'), 'menor_de_14');
  assert.equal(c(null), 'sin_fecha');
  assert.equal(c('1940-01-01', [{ tipo: 'apoyo' }], 'invitacion'), 'apoyo_activo');
  for (const k of ['sin_fecha', 'menor_de_14', 'menor_sin_clinica', 'perfil_activo', 'apoyo_activo']) assert.ok(P.TEXTO_MOTIVO_SIN_CUENTA[k], k);
});
