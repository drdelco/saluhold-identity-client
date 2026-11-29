export type TipoPerfil = 'menor' | 'apoyo';
export type VinculoPerfil = 'padre' | 'madre' | 'tutor' | 'curador' | 'apoderado' | 'guardador' | 'autorizado';
export declare const VINCULOS_MENOR: readonly VinculoPerfil[];
export declare const VINCULOS_APOYO: readonly VinculoPerfil[];
/** Alcance de la vista del responsable de un adulto con apoyos (lo fija la clínica). */
export type AlcancePerfil = 'completo' | 'limitado';
/** Lo que el responsable deja de ver de un perfil. */
export type RestriccionPerfil = 'salud_sexual' | 'conversaciones' | 'reservado';
/** Lo que no ve el responsable de un adulto con apoyos de alcance limitado. */
export declare const RESTRICCIONES_LIMITADO: readonly RestriccionPerfil[];
/** Lo que no ve NINGÚN responsable: lo que el profesional reservó a mano. */
export declare const RESTRICCIONES_SIEMPRE: readonly RestriccionPerfil[];
/** pleno = lo ve todo · protegido = con restricciones · cerrado = ya no se gestiona (16 años). */
export type EtapaPerfil = 'pleno' | 'protegido' | 'cerrado';
/** Desde esta edad, la clínica puede abrirle su propia cuenta (separándolo antes). */
export declare const EDAD_CUENTA_POR_INVITACION = 14;
export declare const EDAD_SEPARACION = 16;
export declare const EDAD_MAYORIA = 18;
export declare const DIAS_AVISO_SEPARACION = 60;
/** Topes: responsables por perfil y perfiles por cuenta. */
export declare const MAX_RESPONSABLES_POR_PERFIL = 4;
export declare const MAX_PERFILES_POR_CUENTA = 10;
/** Años cumplidos el día `hoy` (los dos `AAAA-MM-DD`). Un 29 de febrero cumple el 1 de marzo. */
export declare function edadEnDia(nacimiento: string | null | undefined, hoy: string): number | null;
/** El día en que cumple `anos` (29 de febrero → 1 de marzo en un año no bisiesto). */
export declare function diaQueCumple(nacimiento: string | null | undefined, anos: number): string | null;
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
export declare function estadoDePerfil(p: {
    tipo: TipoPerfil;
    alcance?: AlcancePerfil | null;
    nacimiento: string | null | undefined;
}, hoy: string): EstadoPerfil;
export type MotivoVinculoNoValido = 'mismo' | 'tipo' | 'vinculo' | 'alcance' | 'perfil_sin_fecha' | 'menor_de_16_o_mas' | 'apoyo_menor_de_edad' | 'responsable_sin_fecha' | 'responsable_menor_de_edad';
/** ¿Se puede dar este vínculo hoy? null = sí. */
export declare function motivoVinculoNoValido(v: {
    perfilId: string;
    responsableId: string;
    tipo: unknown;
    vinculo: unknown;
    alcance?: unknown;
    nacimientoPerfil: string | null | undefined;
    nacimientoResponsable: string | null | undefined;
}, hoy: string): MotivoVinculoNoValido | null;
export type MotivoSinCuentaPropia = 'sin_fecha' | 'menor_de_14' | 'menor_sin_clinica' | 'perfil_activo' | 'apoyo_activo';
/**
 * ¿Puede esta persona tener su propia cuenta? null = sí.
 *   - desde los 16 años, sí (salvo un vínculo de apoyo vivo);
 *   - de 14 a 15, solo por invitación de su clínica y sin un perfil vivo en la
 *     cuenta de un adulto (la clínica tiene que separarlo antes);
 *   - antes de los 14, no: es un perfil.
 */
export declare function motivoSinCuentaPropia(p: {
    nacimiento: string | null | undefined;
    /** Vínculos VIVOS en los que esta persona es el perfil. */
    vinculos: Array<{
        tipo: TipoPerfil;
    }>;
    origen: 'invitacion' | 'autoservicio';
}, hoy: string): MotivoSinCuentaPropia | null;
/** Rótulos en castellano para las pantallas de la clínica (el portal lleva los suyos en 12 idiomas). */
export declare const ROTULO_VINCULO: Readonly<Record<VinculoPerfil, string>>;
export declare const TEXTO_MOTIVO_VINCULO: Readonly<Record<MotivoVinculoNoValido, string>>;
export declare const TEXTO_MOTIVO_SIN_CUENTA: Readonly<Record<MotivoSinCuentaPropia, string>>;
//# sourceMappingURL=perfiles.d.ts.map