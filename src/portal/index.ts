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
export const VERSION_CONTRATO_PORTAL = 1 as const;

/** Nombre del endpoint de cada app. */
export const PUENTE_PORTAL = 'portalPacienteBridge' as const;

export type AppPortal = 'salufile' | 'salufirst' | 'salufact';
export const APPS_PORTAL: readonly AppPortal[] = ['salufile', 'salufirst', 'salufact'];

export type SeccionPortal =
  | 'mensajes'
  | 'citas'
  | 'recetas'
  | 'consultas'
  | 'documentos'
  | 'consentimientos'
  | 'salud'
  | 'facturas'
  | 'clinicas'
  | 'accesos'
  | 'historia';

/** Qué sirve cada app. Una petición de otra sección a esa app es un error. */
export const SECCIONES_POR_APP: Readonly<Record<AppPortal, readonly SeccionPortal[]>> = {
  salufile: ['mensajes', 'citas', 'recetas', 'documentos', 'consentimientos', 'salud', 'clinicas', 'accesos', 'historia'],
  salufirst: ['mensajes', 'consultas', 'documentos'],
  salufact: ['mensajes', 'facturas'],
};

/**
 * Secciones que ningún puente sirve aún. La historia clínica ya se sirve (fase 7,
 * 2026-11-30): la encienden el interruptor general de Identity y el de cada
 * clínica (`ConfigPortalClinica.historia`), y el puente lo vuelve a comprobar.
 */
export const SECCIONES_APAGADAS: readonly SeccionPortal[] = [];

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
  representante?: { nombre: string; documento: string | null; vinculo: string } | null;
  /** Clínicas cuyo portal está activo y con las que el paciente tiene relación. */
  clinicaIds: string[];
  seccion?: SeccionPortal;
  /** Paginación opaca devuelta por el propio puente. */
  cursor?: string | null;
  /** Referencia opaca de un elemento (la que devolvió el puente). */
  ref?: string;
  /** Acción sobre un elemento. */
  accion?: { tipo: string; datos?: Record<string, unknown> };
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
export function refPortal(...partes: string[]): string {
  const texto = JSON.stringify(partes.map((p) => String(p)));
  const b64 = typeof btoa === 'function'
    ? btoa(unescape(encodeURIComponent(texto)))
    : Buffer.from(texto, 'utf8').toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/** Las partes de una referencia de `refPortal`, o null si no lo es (o no tiene `n` partes). */
export function leerRefPortal(ref: unknown, n?: number): string[] | null {
  if (typeof ref !== 'string' || !ref || ref.length > 600 || !/^[A-Za-z0-9_-]+$/.test(ref)) return null;
  try {
    const b64 = ref.replace(/-/g, '+').replace(/_/g, '/');
    const texto = typeof atob === 'function'
      ? decodeURIComponent(escape(atob(b64)))
      : Buffer.from(b64, 'base64').toString('utf8');
    const partes = JSON.parse(texto);
    if (!Array.isArray(partes) || partes.some((p) => typeof p !== 'string' || !p)) return null;
    if (n !== undefined && partes.length !== n) return null;
    return partes;
  } catch {
    return null;
  }
}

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

// ─── Guardas ────────────────────────────────────────────────────────────────

/**
 * Texto que las pruebas de cada puente ponen en TODOS los campos de un
 * paciente de prueba (y en sus notas confidenciales). Si aparece en una
 * respuesta, algo se ha colado.
 */
export const CENTINELA = 'CENTINELA-PORTAL-NO-DEBE-SALIR';

/**
 * Nombres de campo que no pueden aparecer en NINGUNA respuesta del portal,
 * de ninguna app, en ninguna sección. Se comparan tal cual (sensible a
 * mayúsculas) con cada clave del objeto de respuesta, a cualquier profundidad.
 * Si un día hace falta una de estas palabras con otro significado, se cambia
 * el nombre en la proyección, no esta lista.
 */
export const CAMPOS_PROHIBIDOS: readonly string[] = [
  // Confidencial de cada médico (SaluFile) y su residuo de FileMaker.
  'confidential_notes', 'confidentialContent', 'isConfidential', 'Confidencial', 'confidencial',
  // Notas internas del centro.
  'internalNotes', 'notasInternas', 'notasMedico', 'doctorNotes',
  // Análisis de IA (SaluFile, SaluFirst).
  'aiAnalysis', 'aiSummary', 'previousAiSummary', 'historiaClinica', 'previousHistoriaClinica', 'aiExcludedAttachments',
  // Etiquetas y seguimiento interno.
  'tagsByPro', 'tagNames', 'participatingPros', 'patient_tags', 'patient_followups',
  // Contenido bruto de FileMaker.
  'legacy_fm_data',
  // Datos fiscales y de cobro internos (SaluFact, SaluFirst).
  'pacienteInterno', 'xmlRegistro', 'xmlFirmado', 'cuentaStripe', 'comision', 'comisionCents',
  'cuentasBancarias', 'notasBancarias',
  // Rutas, URLs permanentes y secretos de acceso.
  'storagePath', 'pdfStoragePath', 'downloadUrl', 'pdfUrl', 'firebaseStorageDownloadTokens',
  'acceptCode', 'rejectCode', 'confirmationToken', 'cancellationToken', 'reportAccessToken',
  // Datos que identifican al personal en los registros técnicos.
  'ipAddress', 'userAgent',
];

/**
 * Campos de contenido clínico (nombres internos de SaluFile): solo pueden
 * salir en la sección `historia` con `historiaActiva`. El puente de la historia
 * proyecta con otros nombres (`apartados`), así que en la práctica no salen nunca.
 */
export const CAMPOS_SOLO_HISTORIA: readonly string[] = [
  'medicalData', 'soap', 'typeData', 'historySnapshot', 'currentHistory', 'personalHistory',
  'examination', 'diagnosis', 'diagnosisCodes', 'transcripcionesVideollamada', 'cuestionarioRespuestas',
];

export interface Hallazgo {
  /** Ruta dentro de la respuesta: `elementos[3].detalle`. */
  ruta: string;
  motivo: 'centinela' | 'campo_prohibido' | 'campo_solo_historia';
}

function recorrer(valor: unknown, ruta: string, visita: (v: unknown, ruta: string, clave: string | null) => void, clave: string | null = null, vistos = new Set<unknown>()): void {
  visita(valor, ruta, clave);
  if (valor && typeof valor === 'object') {
    if (vistos.has(valor)) return;
    vistos.add(valor);
    if (Array.isArray(valor)) {
      valor.forEach((v, i) => recorrer(v, `${ruta}[${i}]`, visita, null, vistos));
    } else {
      for (const [k, v] of Object.entries(valor as Record<string, unknown>)) {
        recorrer(v, ruta ? `${ruta}.${k}` : k, visita, k, vistos);
      }
    }
  }
}

/** Dónde aparece el CENTINELA (en valores o en claves). Vacío = limpio. */
export function buscarCentinela(respuesta: unknown): string[] {
  const rutas: string[] = [];
  recorrer(respuesta, '', (v, ruta, clave) => {
    if (typeof v === 'string' && v.includes(CENTINELA)) rutas.push(ruta || '(raíz)');
    else if (clave && clave.includes(CENTINELA)) rutas.push(ruta);
  });
  return rutas;
}

/**
 * Revisa una respuesta de puente: centinela, campos prohibidos y, fuera de
 * `historia` (o con `historia` apagada), contenido clínico.
 */
export function revisarRespuesta(respuesta: unknown, opciones: { seccion?: SeccionPortal | null; historiaActiva?: boolean } = {}): Hallazgo[] {
  const hallazgos: Hallazgo[] = buscarCentinela(respuesta).map((ruta) => ({ ruta, motivo: 'centinela' as const }));
  const permiteClinico = opciones.seccion === 'historia' && opciones.historiaActiva === true;
  const prohibidos = new Set(CAMPOS_PROHIBIDOS);
  const soloHistoria = new Set(CAMPOS_SOLO_HISTORIA);
  recorrer(respuesta, '', (_v, ruta, clave) => {
    if (!clave) return;
    if (prohibidos.has(clave)) hallazgos.push({ ruta, motivo: 'campo_prohibido' });
    else if (!permiteClinico && soloHistoria.has(clave)) hallazgos.push({ ruta, motivo: 'campo_solo_historia' });
  });
  return hallazgos;
}

export class RespuestaNoLimpia extends Error {
  readonly hallazgos: Hallazgo[];
  constructor(hallazgos: Hallazgo[]) {
    // El mensaje lleva rutas y motivos, nunca los valores (pueden ser datos de salud).
    super(`Respuesta del portal bloqueada: ${hallazgos.map((h) => `${h.ruta} (${h.motivo})`).join(', ')}`);
    this.name = 'RespuestaNoLimpia';
    this.hallazgos = hallazgos;
  }
}

/**
 * Lo llama cada puente justo antes de responder: si hay algo que no debe
 * salir, lanza y no sale NADA (mejor una sección vacía que una fuga).
 */
export function exigirRespuestaLimpia<T>(respuesta: T, opciones: { seccion?: SeccionPortal | null; historiaActiva?: boolean } = {}): T {
  const hallazgos = revisarRespuesta(respuesta, opciones);
  if (hallazgos.length) throw new RespuestaNoLimpia(hallazgos);
  return respuesta;
}

// ─── Ayudas para proyectar ──────────────────────────────────────────────────

/**
 * Copia SOLO los campos nombrados (lista blanca). Lo que no esté en la lista
 * no pasa, aunque se añada al documento el día de mañana.
 */
export function soloCampos<T extends Record<string, unknown>, K extends string>(origen: T | null | undefined, campos: readonly K[]): Partial<Record<K, unknown>> {
  const salida: Partial<Record<K, unknown>> = {};
  if (!origen) return salida;
  for (const c of campos) {
    if (Object.prototype.hasOwnProperty.call(origen, c) && origen[c] !== undefined) salida[c] = origen[c];
  }
  return salida;
}

/**
 * Fecha a ISO: Timestamp de Firestore (`toDate`, `seconds`, `_seconds`),
 * Date, número (ms) o texto ya ISO. Lo que no se entiende → null.
 */
export function fechaPortal(valor: unknown): string | null {
  if (valor == null || valor === '') return null;
  if (typeof valor === 'string') {
    if (/^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor;
    const d = new Date(valor);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  if (valor instanceof Date) return Number.isNaN(valor.getTime()) ? null : valor.toISOString();
  if (typeof valor === 'number') return Number.isFinite(valor) ? new Date(valor).toISOString() : null;
  if (typeof valor === 'object') {
    const v = valor as { toDate?: () => Date; seconds?: number; _seconds?: number };
    if (typeof v.toDate === 'function') return fechaPortal(v.toDate());
    const s = v.seconds ?? v._seconds;
    if (typeof s === 'number') return new Date(s * 1000).toISOString();
  }
  return null;
}

/** Texto para el portal: recortado, sin espacios sobrantes; vacío → null. */
export function textoPortal(valor: unknown, max = 500): string | null {
  if (valor == null) return null;
  const t = String(valor).replace(/\s+/g, ' ').trim();
  if (!t) return null;
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** ¿Es una petición válida de este contrato para esta app? Devuelve el error o null. */
export function validarPeticion(p: unknown, app: AppPortal): ErrorPuente | null {
  const x = p as Partial<PeticionPuente> | null;
  if (!x || typeof x !== 'object') return { codigo: 'argumento', mensaje: 'Petición vacía' };
  if (x.v !== VERSION_CONTRATO_PORTAL) return { codigo: 'version', mensaje: `Versión de contrato no admitida: ${String(x.v)}` };
  if (!['resumen', 'listar', 'descargar', 'accion'].includes(String(x.operacion))) return { codigo: 'argumento', mensaje: 'Operación desconocida' };
  if (typeof x.pacienteId !== 'string' || !x.pacienteId) return { codigo: 'argumento', mensaje: 'Falta el paciente' };
  if (!Array.isArray(x.clinicaIds) || x.clinicaIds.some((c) => typeof c !== 'string' || !c)) return { codigo: 'argumento', mensaje: 'Clínicas no válidas' };
  if (typeof x.solicitudId !== 'string' || !x.solicitudId) return { codigo: 'argumento', mensaje: 'Falta la solicitud' };
  if (x.operacion === 'listar') {
    if (!x.seccion || !SECCIONES_POR_APP[app].includes(x.seccion)) return { codigo: 'seccion', mensaje: `Sección no disponible en ${app}` };
    if (SECCIONES_APAGADAS.includes(x.seccion)) return { codigo: 'no_permitido', mensaje: 'Sección no activa' };
  }
  if ((x.operacion === 'descargar' || x.operacion === 'accion') && (typeof x.ref !== 'string' || !x.ref)) {
    return { codigo: 'argumento', mensaje: 'Falta la referencia' };
  }
  if (x.traducirA != null && (x.operacion !== 'descargar' || typeof x.traducirA !== 'string' || !/^[a-z]{2}$/.test(x.traducirA))) {
    return { codigo: 'argumento', mensaje: 'Idioma de traducción no válido' };
  }
  return null;
}
