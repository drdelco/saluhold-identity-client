// Perfiles a cargo en el Portal del Paciente (fase 5b, D5): menores y adultos
// con medidas de apoyo, dentro de la cuenta de un adulto responsable.
//
// Regla ÚNICA para Identity (sesión, vínculos, cuentas), las apps (pantalla de
// la clínica, puentes) y el portal (selector y avisos). Decisión de Diego
// (2026-11-29): mientras el menor sea un perfil, su responsable lo ve TODO;
// la ley solo fija los 16 años (Ley 41/2002, art. 9.3.c):
//   - hasta los 16: el adulto ve y gestiona todo, salvo lo que el profesional
//     reserve a mano «solo para el paciente» (criterio clínico, p. ej. una
//     sospecha de maltrato); de 14 a 15 el menor puede pedir en su clínica su
//     propia cuenta;
//   - a los 16: su información pasa a su propia cuenta (el perfil se cierra
//     solo), con aviso a los dos 60 días antes.
// Un adulto con medidas de apoyo no se separa por edad; el alcance lo fija la
// clínica según la medida o la autorización (`limitado`: sin su salud sexual
// y reproductiva, sus conversaciones con sus profesionales ni lo reservado).
// PAGAR (facturas, teleconsultas) lo puede hacer siempre el responsable.
//
// Las fechas son días `AAAA-MM-DD` (la fecha de nacimiento de la ficha y el
// día de hoy en Madrid): nada de husos.

export type TipoPerfil = 'menor' | 'apoyo';
export type VinculoPerfil = 'padre' | 'madre' | 'tutor' | 'curador' | 'apoderado' | 'guardador' | 'autorizado';
export const VINCULOS_MENOR: readonly VinculoPerfil[] = ['madre', 'padre', 'tutor'];
export const VINCULOS_APOYO: readonly VinculoPerfil[] = ['curador', 'apoderado', 'guardador', 'autorizado'];

/** Alcance de la vista del responsable de un adulto con apoyos (lo fija la clínica). */
export type AlcancePerfil = 'completo' | 'limitado';

/** Lo que el responsable deja de ver de un perfil. */
export type RestriccionPerfil = 'salud_sexual' | 'conversaciones' | 'reservado';
/** Lo que no ve el responsable de un adulto con apoyos de alcance limitado. */
export const RESTRICCIONES_LIMITADO: readonly RestriccionPerfil[] = ['salud_sexual', 'conversaciones', 'reservado'];
/** Lo que no ve NINGÚN responsable: lo que el profesional reservó a mano. */
export const RESTRICCIONES_SIEMPRE: readonly RestriccionPerfil[] = ['reservado'];

/** pleno = lo ve todo · protegido = con restricciones · cerrado = ya no se gestiona (16 años). */
export type EtapaPerfil = 'pleno' | 'protegido' | 'cerrado';

/** Desde esta edad, la clínica puede abrirle su propia cuenta (separándolo antes). */
export const EDAD_CUENTA_POR_INVITACION = 14;
export const EDAD_SEPARACION = 16;
export const EDAD_MAYORIA = 18;
export const DIAS_AVISO_SEPARACION = 60;
/** Topes: responsables por perfil y perfiles por cuenta. */
export const MAX_RESPONSABLES_POR_PERFIL = 4;
export const MAX_PERFILES_POR_CUENTA = 10;

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const valida = (f: unknown): f is string => typeof f === 'string' && FECHA.test(f) && !Number.isNaN(Date.parse(`${f}T00:00:00Z`));

/** Años cumplidos el día `hoy` (los dos `AAAA-MM-DD`). Un 29 de febrero cumple el 1 de marzo. */
export function edadEnDia(nacimiento: string | null | undefined, hoy: string): number | null {
  if (!valida(nacimiento) || !valida(hoy)) return null;
  const [a, m, d] = nacimiento.split('-').map(Number);
  const [ha, hm, hd] = hoy.split('-').map(Number);
  let edad = ha - a;
  if (hm < m || (hm === m && hd < d)) edad--;
  return edad;
}

/** El día en que cumple `anos` (29 de febrero → 1 de marzo en un año no bisiesto). */
export function diaQueCumple(nacimiento: string | null | undefined, anos: number): string | null {
  if (!valida(nacimiento)) return null;
  const [a, m, d] = nacimiento.split('-').map(Number);
  const f = new Date(Date.UTC(a + anos, m - 1, d));
  // Date.UTC(2027, 1, 29) = 1 de marzo de 2027: es justo lo que se quiere.
  return f.toISOString().slice(0, 10);
}

const diasEntre = (desde: string, hasta: string) => Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86400000);

export interface EstadoPerfil {
  etapa: EtapaPerfil;
  restricciones: RestriccionPerfil[];
  edad: number | null;
  /** Menor: el día en que su información pasa a su propia cuenta. */
  separacionEl: string | null;
  /** Menor: faltan 60 días o menos para separarse (hay que avisar a los dos). */
  avisoSeparacion: boolean;
}

/** Cómo está hoy un perfil a cargo. */
export function estadoDePerfil(p: { tipo: TipoPerfil; alcance?: AlcancePerfil | null; nacimiento: string | null | undefined }, hoy: string): EstadoPerfil {
  const edad = edadEnDia(p.nacimiento, hoy);
  if (p.tipo === 'apoyo') {
    const limitado = p.alcance === 'limitado';
    return {
      etapa: limitado ? 'protegido' : 'pleno', restricciones: limitado ? [...RESTRICCIONES_LIMITADO] : [...RESTRICCIONES_SIEMPRE],
      edad, separacionEl: null, avisoSeparacion: false,
    };
  }
  // Un menor sin fecha de nacimiento no se puede gestionar (no se sabe su edad).
  if (edad === null) return { etapa: 'cerrado', restricciones: [], edad, separacionEl: null, avisoSeparacion: false };
  const separacionEl = diaQueCumple(p.nacimiento, EDAD_SEPARACION);
  if (edad >= EDAD_SEPARACION) return { etapa: 'cerrado', restricciones: [], edad, separacionEl, avisoSeparacion: false };
  const faltan = separacionEl ? diasEntre(hoy, separacionEl) : Infinity;
  return {
    etapa: 'pleno',
    restricciones: [...RESTRICCIONES_SIEMPRE],
    edad, separacionEl, avisoSeparacion: faltan > 0 && faltan <= DIAS_AVISO_SEPARACION,
  };
}

export type MotivoVinculoNoValido =
  | 'mismo' | 'tipo' | 'vinculo' | 'alcance'
  | 'perfil_sin_fecha' | 'menor_de_16_o_mas' | 'apoyo_menor_de_edad'
  | 'responsable_sin_fecha' | 'responsable_menor_de_edad';

/** ¿Se puede dar este vínculo hoy? null = sí. */
export function motivoVinculoNoValido(v: {
  perfilId: string; responsableId: string; tipo: unknown; vinculo: unknown; alcance?: unknown;
  nacimientoPerfil: string | null | undefined; nacimientoResponsable: string | null | undefined;
}, hoy: string): MotivoVinculoNoValido | null {
  if (!v.perfilId || v.perfilId === v.responsableId) return 'mismo';
  if (v.tipo !== 'menor' && v.tipo !== 'apoyo') return 'tipo';
  const lista = v.tipo === 'menor' ? VINCULOS_MENOR : VINCULOS_APOYO;
  if (!lista.includes(v.vinculo as VinculoPerfil)) return 'vinculo';
  if (v.tipo === 'apoyo' && v.alcance != null && v.alcance !== 'completo' && v.alcance !== 'limitado') return 'alcance';
  const edadR = edadEnDia(v.nacimientoResponsable, hoy);
  if (edadR === null) return 'responsable_sin_fecha';
  if (edadR < EDAD_MAYORIA) return 'responsable_menor_de_edad';
  const edadP = edadEnDia(v.nacimientoPerfil, hoy);
  if (edadP === null) return 'perfil_sin_fecha';
  if (v.tipo === 'menor' && edadP >= EDAD_SEPARACION) return 'menor_de_16_o_mas';
  if (v.tipo === 'apoyo' && edadP < EDAD_MAYORIA) return 'apoyo_menor_de_edad';
  return null;
}

export type MotivoSinCuentaPropia = 'sin_fecha' | 'menor_de_14' | 'menor_sin_clinica' | 'perfil_activo' | 'apoyo_activo';

/**
 * ¿Puede esta persona tener su propia cuenta? null = sí.
 *   - desde los 16 años, sí (salvo un vínculo de apoyo vivo);
 *   - de 14 a 15, solo por invitación de su clínica y sin un perfil vivo en la
 *     cuenta de un adulto (la clínica tiene que separarlo antes);
 *   - antes de los 14, no: es un perfil.
 */
export function motivoSinCuentaPropia(p: {
  nacimiento: string | null | undefined;
  /** Vínculos VIVOS en los que esta persona es el perfil. */
  vinculos: Array<{ tipo: TipoPerfil }>;
  origen: 'invitacion' | 'autoservicio';
}, hoy: string): MotivoSinCuentaPropia | null {
  const edad = edadEnDia(p.nacimiento, hoy);
  if (edad === null) return 'sin_fecha';
  if (p.vinculos.some((v) => v.tipo === 'apoyo')) return 'apoyo_activo';
  if (edad >= EDAD_SEPARACION) return null;
  if (edad < EDAD_CUENTA_POR_INVITACION) return 'menor_de_14';
  if (p.vinculos.some((v) => v.tipo === 'menor')) return 'perfil_activo';
  return p.origen === 'invitacion' ? null : 'menor_sin_clinica';
}

/** Rótulos en castellano para las pantallas de la clínica (el portal lleva los suyos en 12 idiomas). */
export const ROTULO_VINCULO: Readonly<Record<VinculoPerfil, string>> = {
  madre: 'Madre', padre: 'Padre', tutor: 'Tutor legal',
  curador: 'Curador', apoderado: 'Apoderado', guardador: 'Guardador de hecho', autorizado: 'Persona autorizada',
};

export const TEXTO_MOTIVO_VINCULO: Readonly<Record<MotivoVinculoNoValido, string>> = {
  mismo: 'Elija a otra persona como responsable.',
  tipo: 'Indique si es un menor o un adulto con medidas de apoyo.',
  vinculo: 'El vínculo no corresponde a ese tipo de perfil.',
  alcance: 'El alcance no es válido.',
  perfil_sin_fecha: 'La ficha del paciente no tiene fecha de nacimiento: complétela antes.',
  menor_de_16_o_mas: 'Desde los 16 años el paciente tiene su propia cuenta: no puede ser un perfil a cargo de un adulto.',
  apoyo_menor_de_edad: 'Un menor de edad va como «menor», con su madre, padre o tutor.',
  responsable_sin_fecha: 'La ficha del responsable no tiene fecha de nacimiento: complétela antes.',
  responsable_menor_de_edad: 'El responsable tiene que ser mayor de edad.',
};

export const TEXTO_MOTIVO_SIN_CUENTA: Readonly<Record<MotivoSinCuentaPropia, string>> = {
  sin_fecha: 'La ficha no tiene fecha de nacimiento: complétela antes de invitarle.',
  menor_de_14: 'Un menor de 14 años no tiene cuenta propia: su información se ve como perfil en la cuenta de su madre, padre o tutor.',
  menor_sin_clinica: 'De 14 a 15 años la cuenta propia solo se abre con la invitación de la clínica.',
  perfil_activo: 'Este menor es un perfil en la cuenta de un adulto. Si pide su propia cuenta, sepárelo primero en «Responsables en Mi SaluFile».',
  apoyo_activo: 'Esta persona es un perfil en la cuenta de su responsable. Para que tenga su propia cuenta, retire antes ese vínculo.',
};
