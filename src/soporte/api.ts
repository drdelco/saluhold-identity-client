// api.ts — las callables DEL USUARIO del soporte unificado y la subida de
// adjuntos por URL firmada.
//
// El SDK no sabe cómo llama cada app a Identity: recibe `llamar(nombre, datos)`
// y lo usa tal cual. En las apps:
//
//   const api = crearApiSoporte((nombre, datos) =>
//     httpsCallable(identityFunctions, nombre)(datos).then((r) => r.data));
//
// Las callables de superadmin (`soporteAdmin*`) NO están aquí: las usa solo el
// panel de Identity.

import type {
  AdjuntoSubido,
  AppSoporte,
  CategoriaTicket,
  ContextoTecnico,
  FirmaSubida,
  MensajeVista,
  SaluTicket,
  TicketResumen,
  TicketVista,
} from './tipos';

export type LlamarCallable = (nombre: string, datos: unknown) => Promise<any>;

/** Nombre de cada callable del usuario en Identity. */
export const CALLABLES_SOPORTE = {
  crear: 'soporteCrear',
  misTickets: 'soporteMisTickets',
  ver: 'soporteVer',
  responder: 'soporteResponder',
  cerrar: 'soporteCerrar',
  salu: 'soporteSalu',
  firmarSubida: 'soporteFirmarSubida',
  adjunto: 'soporteAdjunto',
} as const;

export interface DatosCrearTicket {
  app: AppSoporte;
  clinicaId: string | null;
  asunto: string;
  categoria: CategoriaTicket;
  mensaje: string;
  adjuntos: AdjuntoSubido[];
  contexto: ContextoTecnico | null;
  salu: SaluTicket | null;
}

export interface ApiSoporte {
  crear(datos: DatosCrearTicket): Promise<{ ticketId: string; numero: number }>;
  misTickets(app: AppSoporte): Promise<{ tickets: TicketResumen[]; sinLeer: number }>;
  ver(ticketId: string): Promise<{ ticket: TicketVista; mensajes: MensajeVista[] }>;
  responder(ticketId: string, mensaje: string, adjuntos: AdjuntoSubido[]): Promise<{ ok: boolean }>;
  cerrar(ticketId: string): Promise<{ ok: boolean }>;
  salu(app: AppSoporte, resuelto: boolean): Promise<{ ok: boolean }>;
  firmarSubida(datos: { nombre: string; tipo: string; bytes: number }): Promise<FirmaSubida>;
  adjunto(ticketId: string, mensajeId: string, indice: number): Promise<{ url: string }>;
}

export function crearApiSoporte(llamar: LlamarCallable): ApiSoporte {
  const C = CALLABLES_SOPORTE;
  return {
    crear: (datos) => llamar(C.crear, datos),
    misTickets: async (app) => {
      const r = (await llamar(C.misTickets, { app })) ?? {};
      const tickets: TicketResumen[] = Array.isArray(r.tickets) ? r.tickets : [];
      const sinLeer = typeof r.sinLeer === 'number' ? r.sinLeer : tickets.filter((t) => t.sinLeerUsuario).length;
      return { tickets, sinLeer };
    },
    ver: (ticketId) => llamar(C.ver, { ticketId }),
    responder: (ticketId, mensaje, adjuntos) => llamar(C.responder, { ticketId, mensaje, adjuntos }),
    cerrar: (ticketId) => llamar(C.cerrar, { ticketId }),
    salu: (app, resuelto) => llamar(C.salu, { app, resuelto }),
    firmarSubida: (datos) => llamar(C.firmarSubida, datos),
    adjunto: (ticketId, mensajeId, indice) => llamar(C.adjunto, { ticketId, mensajeId, indice }),
  };
}

// ─── Adjuntos ────────────────────────────────────────────────────────────────

/** Tipos admitidos (el servidor los vuelve a comprobar por sus primeros bytes). */
export const TIPOS_ADJUNTO_SOPORTE = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf'] as const;
export const MAX_BYTES_ADJUNTO_SOPORTE = 8 * 1024 * 1024;
export const MAX_ADJUNTOS_SOPORTE = 5;

const TIPO_POR_EXTENSION: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
  pdf: 'application/pdf',
};

/** Lo mínimo de un `File` que hace falta para validarlo. */
export interface ArchivoAValidar {
  name?: string;
  type?: string;
  size: number;
}

/**
 * Tipo MIME admitido del archivo, o `null`. Si el navegador no da tipo (pasa
 * con algunos PDF en Windows), decide la extensión.
 */
export function tipoDeAdjunto(nombre: string | undefined, tipo: string | undefined): string | null {
  const t = (tipo || '').toLowerCase().trim();
  if (t === 'image/jpg' || t === 'image/pjpeg') return 'image/jpeg';
  if ((TIPOS_ADJUNTO_SOPORTE as readonly string[]).includes(t)) return t;
  if (t) return null;
  const ext = (nombre || '').toLowerCase().split('.').pop() || '';
  return TIPO_POR_EXTENSION[ext] ?? null;
}

export type MotivoAdjuntoNoValido = 'tipo' | 'tamano' | 'vacio' | 'demasiados';

/** Motivo por el que un archivo no se puede adjuntar, o `null` si vale. */
export function validarAdjunto(archivo: ArchivoAValidar): MotivoAdjuntoNoValido | null {
  if (!tipoDeAdjunto(archivo.name, archivo.type)) return 'tipo';
  if (!archivo.size || archivo.size <= 0) return 'vacio';
  if (archivo.size > MAX_BYTES_ADJUNTO_SOPORTE) return 'tamano';
  return null;
}

/**
 * Reparte una selección entre los que valen y los que no, teniendo en cuenta
 * los que ya hay en el mensaje (tope de 5).
 */
export function validarAdjuntos<T extends ArchivoAValidar>(
  archivos: readonly T[],
  yaHay = 0,
): { validos: T[]; rechazados: Array<{ archivo: T; motivo: MotivoAdjuntoNoValido }> } {
  const validos: T[] = [];
  const rechazados: Array<{ archivo: T; motivo: MotivoAdjuntoNoValido }> = [];
  for (const archivo of archivos) {
    const motivo = validarAdjunto(archivo);
    if (motivo) rechazados.push({ archivo, motivo });
    else if (yaHay + validos.length >= MAX_ADJUNTOS_SOPORTE) rechazados.push({ archivo, motivo: 'demasiados' });
    else validos.push(archivo);
  }
  return { validos, rechazados };
}

/** Un adjunto que no se puede subir. `motivo` dice por qué. */
export class AdjuntoNoValido extends Error {
  readonly motivo: MotivoAdjuntoNoValido;
  constructor(motivo: MotivoAdjuntoNoValido, nombre: string) {
    super(`Adjunto no válido (${motivo}): ${nombre}`);
    this.name = 'AdjuntoNoValido';
    this.motivo = motivo;
  }
}

/** El PUT a la URL firmada no ha salido. */
export class ErrorSubidaSoporte extends Error {
  readonly estado: number | null;
  constructor(estado: number | null, detalle: string) {
    super(detalle);
    this.name = 'ErrorSubidaSoporte';
    this.estado = estado;
  }
}

/** Sube un archivo a una URL firmada. `onProgreso` recibe una fracción de 0 a 1. */
export type SubirArchivo = (
  url: string,
  cabeceras: Record<string, string>,
  archivo: Blob,
  onProgreso?: (fraccion: number) => void,
) => Promise<void>;

/** Cabeceras que el navegador pone él y no deja poner (las firmadas se reenvían todas las demás). */
const CABECERAS_DEL_NAVEGADOR = new Set(['host', 'content-length', 'connection']);

/**
 * PUT por defecto: con XMLHttpRequest (para tener progreso) y, si no existe,
 * con `fetch`. Reenvía TODAS las cabeceras de la firma: si falta una de las
 * firmadas, Cloud Storage responde 400.
 */
export const subirConPut: SubirArchivo = (url, cabeceras, archivo, onProgreso) => {
  const XHR = (globalThis as any).XMLHttpRequest as (new () => XMLHttpRequest) | undefined;
  if (!XHR) {
    return fetch(url, { method: 'PUT', headers: cabeceras, body: archivo }).then((r) => {
      if (!r.ok) throw new ErrorSubidaSoporte(r.status, `La subida respondió ${r.status}`);
      onProgreso?.(1);
    });
  }
  return new Promise<void>((resolve, reject) => {
    const xhr = new XHR();
    xhr.open('PUT', url);
    for (const [k, v] of Object.entries(cabeceras || {})) {
      if (CABECERAS_DEL_NAVEGADOR.has(k.toLowerCase())) continue;
      xhr.setRequestHeader(k, v);
    }
    if (onProgreso && xhr.upload) {
      xhr.upload.onprogress = (e: ProgressEvent) => {
        if (e.lengthComputable && e.total > 0) onProgreso(Math.min(1, e.loaded / e.total));
      };
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgreso?.(1);
        resolve();
      } else {
        reject(new ErrorSubidaSoporte(xhr.status, `La subida respondió ${xhr.status}`));
      }
    };
    xhr.onerror = () => reject(new ErrorSubidaSoporte(null, 'Fallo de red al subir el archivo'));
    xhr.onabort = () => reject(new ErrorSubidaSoporte(null, 'Subida cancelada'));
    xhr.send(archivo);
  });
};

export interface OpcionesSubida {
  /** Nombre con que se guarda (por defecto, el del archivo). */
  nombre?: string;
  /** Otra forma de hacer el PUT (la app nativa, p. ej.). */
  subir?: SubirArchivo;
  onProgreso?: (fraccion: number) => void;
}

/**
 * Valida, pide la firma (`soporteFirmarSubida`) y sube el archivo. Devuelve lo
 * que hay que mandar en `adjuntos` al crear o responder.
 */
export async function subirAdjunto(
  api: Pick<ApiSoporte, 'firmarSubida'>,
  archivo: Blob & { name?: string },
  opciones: OpcionesSubida = {},
): Promise<AdjuntoSubido> {
  const nombre = (opciones.nombre || archivo.name || 'adjunto').trim() || 'adjunto';
  const motivo = validarAdjunto({ name: nombre, type: archivo.type, size: archivo.size });
  if (motivo) throw new AdjuntoNoValido(motivo, nombre);
  const tipo = tipoDeAdjunto(nombre, archivo.type) as string;
  const firma = await api.firmarSubida({ nombre, tipo, bytes: archivo.size });
  if (!firma || !firma.url || !firma.ruta) throw new ErrorSubidaSoporte(null, 'La firma de la subida llegó incompleta');
  const subir = opciones.subir ?? subirConPut;
  await subir(firma.url, firma.cabeceras || {}, archivo, opciones.onProgreso);
  return { ruta: firma.ruta, nombre };
}
