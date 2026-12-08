// tipos.ts — el contrato de datos del soporte unificado de la suite.
//
// Especificación: `identity/docs/soporte-unificado.md`. Los tickets viven en
// Identity (`soporte_tickets`) y se leen y escriben SOLO por callables; las
// fechas viajan como texto ISO (las callables no devuelven Timestamp).

/** La app del ticket: el `AppId` de Identity. eXCausis queda fuera. */
export type AppSoporte = 'saluFile' | 'saluFirst' | 'saluFact' | 'factronia';
export const APPS_SOPORTE: readonly AppSoporte[] = ['saluFile', 'saluFirst', 'saluFact', 'factronia'];

/** Nombre comercial de cada app, para los textos. */
export const NOMBRE_APP_SOPORTE: Record<AppSoporte, string> = {
  saluFile: 'SaluFile',
  saluFirst: 'SaluFirst',
  saluFact: 'SaluFact',
  factronia: 'Factronia',
};

export type EstadoTicket = 'abierto' | 'en_curso' | 'esperando_usuario' | 'resuelto' | 'cerrado';
export const ESTADOS_TICKET: readonly EstadoTicket[] = ['abierto', 'en_curso', 'esperando_usuario', 'resuelto', 'cerrado'];

/** Estados en los que el usuario puede darlo por resuelto. */
export const ESTADOS_ACTIVOS: readonly EstadoTicket[] = ['abierto', 'en_curso', 'esperando_usuario'];

export type PrioridadTicket = 'baja' | 'normal' | 'alta' | 'urgente';
export const PRIORIDADES_TICKET: readonly PrioridadTicket[] = ['baja', 'normal', 'alta', 'urgente'];

export type CategoriaTicket = 'error' | 'duda' | 'sugerencia' | 'cuenta' | 'facturacion' | 'otro';
export const CATEGORIAS_TICKET: readonly CategoriaTicket[] = ['error', 'duda', 'sugerencia', 'cuenta', 'facturacion', 'otro'];

/** Idiomas en que se pinta el componente y salen los correos al usuario. */
export type IdiomaSoporte = 'es' | 'en' | 'fr' | 'de' | 'it';
export const IDIOMAS_SOPORTE: readonly IdiomaSoporte[] = ['es', 'en', 'fr', 'de', 'it'];

/** Límites del asunto y del texto de un mensaje (los mismos que el servidor). */
export const LIMITES_SOPORTE = {
  asuntoMin: 3,
  asuntoMax: 140,
  mensajeMax: 8000,
  errores: 5,
  errorCaracteres: 500,
} as const;

/**
 * Contexto técnico que manda la app al abrir un ticket. Lista CERRADA: el
 * servidor recorta y descarta lo que no está aquí. Nunca datos de pacientes.
 * Lo ausente va como `null` (nunca `undefined`: acaba en Firestore).
 */
export interface ContextoTecnico {
  appVersion: string | null;
  build: string | null;
  /** `location.pathname` + `location.hash`, sin parámetros de consulta. */
  ruta: string | null;
  navegador: string | null;
  plataforma: string | null;
  pantalla: string | null;
  /** Zona horaria IANA del equipo. */
  zona: string | null;
  idioma: string | null;
  roles: string[];
  plan: string | null;
  /** Últimos errores de la página (≤ 5, ≤ 500 caracteres cada uno). */
  errores: string[];
  /** ISO. */
  enviadoAt: string | null;
}

/** Quién escribió un mensaje, tal como lo ve el usuario (las notas internas no le llegan nunca). */
export type AutorMensaje = 'usuario' | 'soporte' | 'sistema';

export interface UltimoMensaje {
  de: AutorMensaje;
  /** ≤ 160 caracteres. */
  texto: string;
  at: string | null;
}

/** Fila de la lista «Mis consultas» (`soporteMisTickets`). */
export interface TicketResumen {
  id: string;
  numero: number;
  asunto: string;
  estado: EstadoTicket;
  categoria: CategoriaTicket;
  ultimoMensaje: UltimoMensaje | null;
  /** Hay una respuesta del equipo que el usuario no ha visto. */
  sinLeerUsuario: boolean;
  creadoAt: string | null;
  actualizadoAt: string | null;
}

/** Lo que contestó Salu antes de abrir el ticket. */
export interface SaluTicket {
  pregunta: string;
  respuesta: string;
  at: string | null;
}

/** El ticket tal como lo ve su autor (`soporteVer`): sin prioridad, notas ni contexto técnico. */
export interface TicketVista extends TicketResumen {
  app: AppSoporte;
  salu: SaluTicket | null;
  resueltoAt: string | null;
  cerradoAt: string | null;
}

/** Un adjunto ya guardado. `indice` = su posición en el mensaje, para pedir la URL. */
export interface AdjuntoVista {
  nombre: string;
  tipo: string;
  bytes: number;
  indice: number;
}

export interface MensajeVista {
  id: string;
  de: AutorMensaje;
  autorNombre: string | null;
  texto: string;
  adjuntos: AdjuntoVista[];
  creadoAt: string | null;
}

/** Lo que devuelve el helperbot de la app (`preguntarASalu`). */
export interface RespuestaSalu {
  texto: string;
  /** Salu considera que esto tiene que verlo el equipo. */
  escalar: boolean;
}

/** Un archivo ya subido por URL firmada, listo para ir en `soporteCrear` / `soporteResponder`. */
export interface AdjuntoSubido {
  ruta: string;
  nombre: string;
}

/** Respuesta de `soporteFirmarSubida`. Hay que reenviar TODAS las cabeceras en el PUT. */
export interface FirmaSubida {
  url: string;
  cabeceras: Record<string, string>;
  ruta: string;
}
