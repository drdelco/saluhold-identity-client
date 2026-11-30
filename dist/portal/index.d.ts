/**
 * Portal del Paciente (mi.salufile.com): el CONTRATO común entre el servidor
 * del portal (Identity) y los puentes de cada app (SaluFile, SaluFirst,
 * SaluFact), más las guardas que impiden que salga lo que no debe.
 *
 * Cómo funciona (plan del 2026-11-27):
 *   - El paciente inicia sesión en Identity (lista de cuentas de pacientes,
 *     aparte de la de profesionales). Identity saca su `pacienteId` de la
 *     sesión, NUNCA de lo que mande el navegador.
 *   - Identity llama al puente de cada app (`portalPacienteBridge`, endpoint
 *     HTTP no público: solo lo invoca la cuenta de Identity, como el borrado
 *     en cadena) con una `PeticionPuente`.
 *   - Cada app responde con una PROYECCIÓN por lista blanca: construye cada
 *     `ElementoPortal` campo a campo. Nunca copia un documento entero.
 *   - Antes de devolver nada, la app pasa su respuesta por
 *     `exigirRespuestaLimpia`, y sus pruebas la pasan por
 *     `buscarCentinela` con un paciente de prueba que lleva el CENTINELA en
 *     todos los campos, incluidas las notas confidenciales.
 *
 * Lo que NUNCA sale (lista de `CAMPOS_PROHIBIDOS`): las notas confidenciales
 * de cada médico, notas internas, análisis de IA, etiquetas, datos fiscales
 * internos, rutas y URLs permanentes de Storage, tokens. Y, mientras la
 * historia clínica no se active (sección `historia`, fase 7: interruptor general
 * y de cada clínica), tampoco el contenido clínico de los episodios.
 */
export * from './cuenta';
export * from './perfiles';
export * from './historia';
/** Versión del contrato. Un puente rechaza una petición de otra versión. */
export declare const VERSION_CONTRATO_PORTAL: 1;
/** Nombre del endpoint de cada app. */
export declare const PUENTE_PORTAL: "portalPacienteBridge";
export type AppPortal = 'salufile' | 'salufirst' | 'salufact';
export declare const APPS_PORTAL: readonly AppPortal[];
export type SeccionPortal = 'mensajes' | 'citas' | 'recetas' | 'consultas' | 'documentos' | 'consentimientos' | 'salud' | 'facturas' | 'clinicas' | 'accesos' | 'historia';
/** Qué sirve cada app. Una petición de otra sección a esa app es un error. */
export declare const SECCIONES_POR_APP: Readonly<Record<AppPortal, readonly SeccionPortal[]>>;
/**
 * Secciones que ningún puente sirve aún. La historia clínica ya se sirve (fase 7,
 * 2026-11-30): la encienden el interruptor general de Identity y el de cada
 * clínica (`ConfigPortalClinica.historia`), y el puente lo vuelve a comprobar.
 */
export declare const SECCIONES_APAGADAS: readonly SeccionPortal[];
export type OperacionPuente = 'resumen' | 'listar' | 'descargar' | 'accion';
/** Lo que Identity manda a un puente. */
export interface PeticionPuente {
    v: typeof VERSION_CONTRATO_PORTAL;
    operacion: OperacionPuente;
    /** Ficha de Identity de quien se consulta (la propia o un perfil a cargo). */
    pacienteId: string;
    /** Si se consulta un perfil a cargo (menor o dependiente): la ficha del adulto. */
    responsableId?: string | null;
    /** Lo que el responsable NO puede ver de ese perfil (`estadoDePerfil`): la app lo filtra. */
    restricciones?: Array<'salud_sexual' | 'conversaciones'>;
    /** Quién actúa en nombre del perfil (para apuntarlo en lo que escribe o firma). */
    representante?: {
        nombre: string;
        documento: string | null;
        vinculo: string;
    } | null;
    /** Clínicas cuyo portal está activo y con las que el paciente tiene relación. */
    clinicaIds: string[];
    seccion?: SeccionPortal;
    /** Paginación opaca devuelta por el propio puente. */
    cursor?: string | null;
    /** Referencia opaca de un elemento (la que devolvió el puente). */
    ref?: string;
    /** Acción sobre un elemento. */
    accion?: {
        tipo: string;
        datos?: Record<string, unknown>;
    };
    /**
     * Para `descargar`: idioma (código de 2 letras) al que el paciente pide el
     * documento TRADUCIDO. Sin él, el original en el idioma del profesional. La app
     * lo admite solo donde puede traducir (historia de SaluFile: consultas e informes).
     */
    traducirA?: string | null;
    /** Identificador de la petición (registro y repetición segura). */
    solicitudId: string;
    /** Idioma del paciente (los 12 de la suite), para textos del puente. */
    idioma: string;
}
/** Una acción que el paciente puede hacer sobre un elemento. */
export interface AccionPortal {
    /** p. ej. `descargar`, `confirmar`, `cancelar`, `pagar`, `responder`, `abrir`. */
    tipo: string;
    /** Si la acción abre una página de la app (cuestionario, sala): su dirección. */
    url?: string | null;
}
/** Un elemento de cualquier sección, tal como lo pinta el portal. */
export interface ElementoPortal {
    app: AppPortal;
    clinicaId: string;
    seccion: SeccionPortal;
    /** Id estable dentro de la app (no tiene por qué ser el id de Firestore). */
    id: string;
    /** Tipo dentro de la sección (`informe`, `receta`, `cita`, `factura`…). */
    tipo: string;
    titulo: string;
    /** Fecha del elemento, ISO 8601 (instante) o AAAA-MM-DD (día). */
    fecha: string | null;
    /** Estado legible por la app (`pendiente`, `confirmada`, `pagada`…). */
    estado?: string | null;
    /** Una línea de contexto: profesional, importe, número… */
    detalle?: string | null;
    /** Hay algo sin leer o pendiente del paciente. */
    nuevo?: boolean;
    acciones: AccionPortal[];
    /** Referencia OPACA para `descargar` o `accion` (nunca una ruta de Storage). */
    ref: string;
    /**
     * Zona horaria (IANA) de la clínica del elemento. Con ella el portal pinta
     * la hora de pared de la clínica (una cita a las 10:00 de Madrid es a las
     * 10:00, la vea quien la vea), y avisa si el navegador está en otra zona.
     */
    zona?: string | null;
    /**
     * Campos propios de la sección (p. ej. la hora y el profesional de una
     * cita, o con quién es una conversación). Pasan por las mismas guardas que
     * el resto de la respuesta.
     */
    datos?: Record<string, unknown>;
}
/**
 * Referencia opaca de un elemento: las partes (ids) en base64url. No es un
 * secreto: el puente vuelve a comprobar SIEMPRE que lo referido es del
 * paciente de la sesión. Sirve para que el navegador no maneje rutas.
 */
export declare function refPortal(...partes: string[]): string;
/** Las partes de una referencia de `refPortal`, o null si no lo es (o no tiene `n` partes). */
export declare function leerRefPortal(ref: unknown, n?: number): string[] | null;
export interface RespuestaListar {
    elementos: ElementoPortal[];
    cursor: string | null;
}
/** Lo que pinta «Inicio» de cada app. */
export interface ResumenApp {
    app: AppPortal;
    /** Contadores por sección: lo que hay sin leer o pendiente. */
    pendientes: Partial<Record<SeccionPortal, number>>;
    /** Los próximos o más recientes (citas, mensajes nuevos…), máx. 5. */
    destacados: ElementoPortal[];
}
/** Descarga: o los bytes (base64) o una URL firmada de vida corta (≤ 5 min). */
export interface RespuestaDescargar {
    nombre: string;
    tipoMime: string;
    base64?: string;
    urlFirmada?: string;
    caducaAt?: string;
}
/** Error de un puente: código estable + mensaje para el paciente (ya traducido o neutro). */
export interface ErrorPuente {
    codigo: 'version' | 'seccion' | 'no_encontrado' | 'no_permitido' | 'argumento' | 'interno';
    mensaje: string;
}
/**
 * Texto que las pruebas de cada puente ponen en TODOS los campos de un
 * paciente de prueba (y en sus notas confidenciales). Si aparece en una
 * respuesta, algo se ha colado.
 */
export declare const CENTINELA = "CENTINELA-PORTAL-NO-DEBE-SALIR";
/**
 * Nombres de campo que no pueden aparecer en NINGUNA respuesta del portal,
 * de ninguna app, en ninguna sección. Se comparan tal cual (sensible a
 * mayúsculas) con cada clave del objeto de respuesta, a cualquier profundidad.
 * Si un día hace falta una de estas palabras con otro significado, se cambia
 * el nombre en la proyección, no esta lista.
 */
export declare const CAMPOS_PROHIBIDOS: readonly string[];
/**
 * Campos de contenido clínico (nombres internos de SaluFile): solo pueden
 * salir en la sección `historia` con `historiaActiva`. El puente de la historia
 * proyecta con otros nombres (`apartados`), así que en la práctica no salen nunca.
 */
export declare const CAMPOS_SOLO_HISTORIA: readonly string[];
export interface Hallazgo {
    /** Ruta dentro de la respuesta: `elementos[3].detalle`. */
    ruta: string;
    motivo: 'centinela' | 'campo_prohibido' | 'campo_solo_historia';
}
/** Dónde aparece el CENTINELA (en valores o en claves). Vacío = limpio. */
export declare function buscarCentinela(respuesta: unknown): string[];
/**
 * Revisa una respuesta de puente: centinela, campos prohibidos y, fuera de
 * `historia` (o con `historia` apagada), contenido clínico.
 */
export declare function revisarRespuesta(respuesta: unknown, opciones?: {
    seccion?: SeccionPortal | null;
    historiaActiva?: boolean;
}): Hallazgo[];
export declare class RespuestaNoLimpia extends Error {
    readonly hallazgos: Hallazgo[];
    constructor(hallazgos: Hallazgo[]);
}
/**
 * Lo llama cada puente justo antes de responder: si hay algo que no debe
 * salir, lanza y no sale NADA (mejor una sección vacía que una fuga).
 */
export declare function exigirRespuestaLimpia<T>(respuesta: T, opciones?: {
    seccion?: SeccionPortal | null;
    historiaActiva?: boolean;
}): T;
/**
 * Copia SOLO los campos nombrados (lista blanca). Lo que no esté en la lista
 * no pasa, aunque se añada al documento el día de mañana.
 */
export declare function soloCampos<T extends Record<string, unknown>, K extends string>(origen: T | null | undefined, campos: readonly K[]): Partial<Record<K, unknown>>;
/**
 * Fecha a ISO: Timestamp de Firestore (`toDate`, `seconds`, `_seconds`),
 * Date, número (ms) o texto ya ISO. Lo que no se entiende → null.
 */
export declare function fechaPortal(valor: unknown): string | null;
/** Texto para el portal: recortado, sin espacios sobrantes; vacío → null. */
export declare function textoPortal(valor: unknown, max?: number): string | null;
/** ¿Es una petición válida de este contrato para esta app? Devuelve el error o null. */
export declare function validarPeticion(p: unknown, app: AppPortal): ErrorPuente | null;
//# sourceMappingURL=index.d.ts.map