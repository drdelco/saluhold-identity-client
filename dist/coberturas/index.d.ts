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
export type TipoEntidadCobertura = 'aseguradora' | 'mutualidad' | 'mutua_laboral';
export type OrigenEntidad = 'eiopa' | 'seguridad_social' | 'manual';
/** Concierto de una mutualidad con una prestadora (días `AAAA-MM-DD`, null = sin límite). */
export interface Concierto {
    prestadoraId: string;
    desde: string | null;
    hasta: string | null;
    nota?: string | null;
}
export interface EntidadCobertura {
    /** `ase-C0320`, `ase-BE-938`, `mut-MUFACE`, `mcss-061`. */
    id: string;
    tipo: TipoEntidadCobertura;
    /** Nombre con el que se la conoce («Sanitas»). */
    nombre: string;
    /** Nombre oficial del registro. */
    nombreOficial: string;
    /** Otros nombres con los que se la busca («SegurCaixa», «Adeslas»…). */
    alias: string[];
    /** Clave oficial: DGSFP (C0320), código del país de origen en sucursales, MUFACE…, número de mutua (61). */
    claveOficial: string | null;
    /** Solo aseguradoras: opera en salud (lo marca el superadmin). */
    sanitaria: boolean;
    /** Dada de baja en el registro (o a mano): no se ofrece para elegir; las fichas que la tengan la siguen enseñando. */
    activa: boolean;
    origen: OrigenEntidad;
    /** Aseguradoras: española o sucursal en España de una extranjera. */
    presencia?: 'domestica' | 'sucursal' | null;
    /** País de origen (sucursales). */
    paisOrigen?: string | null;
    web?: string | null;
    /** Solo mutualidades: las prestadoras entre las que ELIGE el mutualista. */
    conciertos?: Concierto[];
    /**
     * Solo aseguradoras: la red de OTRA compañía que atiende a sus asegurados
     * (Generali → Sanitas). No se elige: vale para todos sus asegurados mientras
     * esté vigente.
     */
    redAsistencial?: Concierto[];
    /** Cuándo dejó de estar activa (ISO). */
    bajaAt?: string | null;
}
export interface CatalogoCoberturas {
    version: number;
    actualizadoAt: string | null;
    entidades: EntidadCobertura[];
}
/** La prestadora de un mutualista que optó por la sanidad pública. */
export declare const PRESTADORA_PUBLICA = "publica";
export declare const MAX_COBERTURAS = 5;
export declare const MAX_REFERENCIA = 40;
export type Cobertura = {
    tipo: 'privada';
    aseguradoraId: string;
    poliza: string | null;
} | {
    tipo: 'mutualidad';
    mutualidadId: string;
    prestadoraId: string;
    afiliacion: string | null;
} | {
    tipo: 'mutua_laboral';
    mutuaId: string;
};
/** minúsculas, sin tildes, signos fuera y espacios simples. */
export declare function normalizarTexto(s: unknown): string;
/** Para casar un nombre escrito a mano con el catálogo: sin formas societarias. */
export declare function nucleoDeNombre(s: unknown): string;
/** «SANITAS, SOCIEDAD ANONIMA DE SEGUROS.» → «Sanitas». Para lo que no viene con nombre comercial. */
export declare function nombreCorto(oficial: string): string;
/**
 * Buscar en el catálogo. Por defecto solo activas; las sanitarias primero
 * (en aseguradoras), y dentro, por cómo casa (empieza por > contiene).
 */
export declare function buscarEntidades(catalogo: readonly EntidadCobertura[], texto: string, opciones?: {
    tipo?: TipoEntidadCobertura;
    incluirInactivas?: boolean;
    limite?: number;
}): EntidadCobertura[];
export declare function entidadPorId(catalogo: readonly EntidadCobertura[], id: string | null | undefined): EntidadCobertura | null;
/** Las compañías cuya red atiende hoy a los asegurados de esta aseguradora (Generali → Sanitas). */
export declare function redesVigentes(catalogo: readonly EntidadCobertura[], aseguradoraId: string, hoy: string): EntidadCobertura[];
/** Las prestadoras con concierto vigente ese día (`AAAA-MM-DD`) con esa mutualidad. */
export declare function prestadorasVigentes(catalogo: readonly EntidadCobertura[], mutualidadId: string, hoy: string): EntidadCobertura[];
/**
 * La clave con la que casan la ficha del paciente y lo que atiende una
 * clínica. «Adeslas» (privado) y «MUFACE con Adeslas» son claves distintas:
 * una clínica puede estar en un cuadro y no en el otro.
 */
export declare function claveCobertura(c: Cobertura): string;
/**
 * Las claves de lo que atiende una clínica con las que casa esta cobertura,
 * por orden: la suya y, si la aseguradora delega la asistencia en la red de
 * otra compañía (vigente hoy), la de esa compañía (Generali → `privada:ase-C0320`
 * de Sanitas). Una mutualidad casa solo con su concierto exacto.
 */
export declare function clavesQueAtienden(c: Cobertura, catalogo: readonly EntidadCobertura[], hoy: string): string[];
/**
 * La cobertura que corresponde a una clave (`claveCobertura`), con la
 * referencia (póliza o afiliación) que se le dé. null si la clave no tiene esa forma.
 */
export declare function coberturaDeClave(clave: string | null | undefined, referencia?: string | null): Cobertura | null;
/**
 * El nombre de lo que atiende una clínica a partir de su CLAVE, siempre del
 * catálogo vivo: si el superadmin renombra una compañía, cambia en todas
 * partes. Si la clave no se entiende o la entidad no está, `respaldo`.
 */
export declare function nombreDeClave(clave: string | null | undefined, catalogo: readonly EntidadCobertura[] | null | undefined, respaldo?: string): string;
/** Texto para pintar una cobertura («MUFACE · Adeslas», «Sanitas», «Generali (cuadro de Sanitas)» si se pasa `hoy`). */
export declare function textoCobertura(c: Cobertura, catalogo: readonly EntidadCobertura[], textoPublica?: string, hoy?: string, textoRed?: string): string;
export type MotivoCobertura = 'tipo' | 'entidad' | 'entidad_inactiva' | 'no_es_aseguradora' | 'no_es_mutualidad' | 'no_es_mutua' | 'prestadora' | 'prestadora_sin_concierto' | 'repetida' | 'demasiadas';
/**
 * Valida y normaliza las coberturas que se van a guardar en la ficha. Solo
 * claves del catálogo; una prestadora tiene que tener concierto VIGENTE con la
 * mutualidad (o ser la sanidad pública). Lo que ya estaba guardado y sigue
 * igual se acepta aunque la entidad se haya dado de baja después (`previas`):
 * no se obliga a corregir una ficha por un cambio del registro.
 */
export declare function validarCoberturas(lista: unknown, catalogo: readonly EntidadCobertura[], hoy: string, previas?: readonly Cobertura[]): {
    ok: true;
    coberturas: Cobertura[];
} | {
    ok: false;
    motivo: MotivoCobertura;
    indice: number;
};
/** Una aseguradora del registro que opera en España (española o sucursal). */
export interface FilaRegistro {
    id: string;
    claveOficial: string;
    nombreOficial: string;
    nombreComercial: string | null;
    presencia: 'domestica' | 'sucursal';
    paisOrigen: string;
    web: string | null;
}
/** Página del registro (para el superadmin). */
export declare const URL_REGISTRO_EIOPA = "https://register.eiopa.europa.eu/registers/register-of-insurance-undertakings";
/** Registros públicos de la DGSFP (para comprobar una entidad a mano). */
export declare const URL_CONSULTA_DGSFP = "https://dgsfp.mineco.gob.es/es/Entidades/Paginas/rrpp.aspx";
/** Relación oficial de mutuas colaboradoras (memoria anual de la Seguridad Social). */
export declare const URL_MUTUAS_SEGURIDAD_SOCIAL = "https://www.seg-social.es/descarga/es/311025MEFGMCCLSS24";
/**
 * Lee la exportación CSV del registro de EIOPA y se queda con las
 * aseguradoras que operan en España: las españolas (todas las de la DGSFP, sin
 * las reaseguradoras puras, claves R…) y las sucursales en España de las
 * extranjeras. La libre prestación de servicios (FPS) no: no tienen
 * establecimiento ni cuadro médico aquí. Las dadas de baja tampoco.
 */
export declare function leerRegistroEiopa(csv: string): FilaRegistro[];
export interface ComparacionRegistro {
    /** En el registro y no en el catálogo. */
    nuevas: EntidadCobertura[];
    /** Activas en el catálogo (origen EIOPA) que ya no están en el registro. */
    bajas: EntidadCobertura[];
    /** Vuelven a estar en el registro tras una baja. */
    altasDeNuevo: EntidadCobertura[];
    /** Cambió el nombre oficial o la web. */
    cambios: Array<{
        id: string;
        campo: 'nombreOficial' | 'web';
        antes: string | null;
        despues: string | null;
    }>;
    sinCambios: number;
}
/**
 * Lo que cambiaría en el catálogo con este registro. Nunca toca lo que pone el
 * superadmin (nombre conocido, alias, sanitaria) ni las entidades de otro
 * origen (mutualidades, mutuas, altas a mano).
 */
export declare function compararConRegistro(actuales: readonly EntidadCobertura[], filas: readonly FilaRegistro[]): ComparacionRegistro;
/** Aplica una comparación al catálogo (devuelve las entidades nuevas; no muta). */
export declare function aplicarComparacion(actuales: readonly EntidadCobertura[], c: ComparacionRegistro, ahoraIso: string): EntidadCobertura[];
export declare function ordenCatalogo(a: EntidadCobertura, b: EntidadCobertura): number;
/**
 * Aseguradoras que hacen salud, con el nombre con que se las conoce (clave
 * DGSFP del registro de EIOPA, 28-11-2026). El superadmin marca o desmarca
 * otras desde su pantalla.
 */
export declare const ASEGURADORAS_SANITARIAS: ReadonlyArray<{
    id: string;
    nombre: string;
    alias?: string[];
    red?: Concierto[];
}>;
/**
 * Mutualidades de funcionarios y sus conciertos (noviembre de 2026; los
 * mantiene el superadmin). MUFACE 2025-2027: Adeslas y ASISA (DKV salió).
 * MUGEJU: Adeslas y ASISA (pujaron por 2027). ISFAS: Adeslas y ASISA hasta el
 * 31-12-2026; el concierto de 2027 quedó desierto.
 */
export declare const MUTUALIDADES: ReadonlyArray<{
    id: string;
    nombre: string;
    nombreOficial: string;
    conciertos: Concierto[];
}>;
/**
 * Mutuas colaboradoras con la Seguridad Social (18), con su número.
 * Relación oficial: Memoria económico-financiera y de gestión de las MCSS,
 * ejercicio 2024 (Seguridad Social, publicada en octubre de 2025).
 */
export declare const MUTUAS_LABORALES: ReadonlyArray<{
    numero: number;
    nombre: string;
    nombreOficial: string;
    alias?: string[];
}>;
export declare const idMutuaLaboral: (numero: number) => string;
/**
 * El catálogo inicial: las aseguradoras del registro (con las sanitarias
 * conocidas marcadas y con su nombre), las mutualidades y las mutuas.
 */
export declare function catalogoInicial(filas: readonly FilaRegistro[]): EntidadCobertura[];
/** Lo que puede cambiar el superadmin de una entidad (lista blanca). */
export interface CambiosEntidad {
    nombre?: string;
    alias?: string[];
    sanitaria?: boolean;
    activa?: boolean;
    conciertos?: Concierto[];
    redAsistencial?: Concierto[];
}
/** Valida los cambios del superadmin a una entidad; devuelve la entidad nueva o el motivo. */
export declare function aplicarCambiosEntidad(catalogo: readonly EntidadCobertura[], id: string, cambios: CambiosEntidad, ahoraIso: string): {
    ok: true;
    entidad: EntidadCobertura;
} | {
    ok: false;
    motivo: string;
};
//# sourceMappingURL=index.d.ts.map