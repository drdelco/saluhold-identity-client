import type { AdjuntoSubido, AppSoporte, CategoriaTicket, ContextoTecnico, FirmaSubida, MensajeVista, SaluTicket, TicketResumen, TicketVista } from './tipos';
export type LlamarCallable = (nombre: string, datos: unknown) => Promise<any>;
/** Nombre de cada callable del usuario en Identity. */
export declare const CALLABLES_SOPORTE: {
    readonly crear: "soporteCrear";
    readonly misTickets: "soporteMisTickets";
    readonly ver: "soporteVer";
    readonly responder: "soporteResponder";
    readonly cerrar: "soporteCerrar";
    readonly salu: "soporteSalu";
    readonly firmarSubida: "soporteFirmarSubida";
    readonly adjunto: "soporteAdjunto";
};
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
    crear(datos: DatosCrearTicket): Promise<{
        ticketId: string;
        numero: number;
    }>;
    misTickets(app: AppSoporte): Promise<{
        tickets: TicketResumen[];
        sinLeer: number;
    }>;
    ver(ticketId: string): Promise<{
        ticket: TicketVista;
        mensajes: MensajeVista[];
    }>;
    responder(ticketId: string, mensaje: string, adjuntos: AdjuntoSubido[]): Promise<{
        ok: boolean;
    }>;
    cerrar(ticketId: string): Promise<{
        ok: boolean;
    }>;
    salu(app: AppSoporte, resuelto: boolean): Promise<{
        ok: boolean;
    }>;
    firmarSubida(datos: {
        nombre: string;
        tipo: string;
        bytes: number;
    }): Promise<FirmaSubida>;
    adjunto(ticketId: string, mensajeId: string, indice: number): Promise<{
        url: string;
    }>;
}
export declare function crearApiSoporte(llamar: LlamarCallable): ApiSoporte;
/** Tipos admitidos (el servidor los vuelve a comprobar por sus primeros bytes). */
export declare const TIPOS_ADJUNTO_SOPORTE: readonly ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"];
export declare const MAX_BYTES_ADJUNTO_SOPORTE: number;
export declare const MAX_ADJUNTOS_SOPORTE = 5;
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
export declare function tipoDeAdjunto(nombre: string | undefined, tipo: string | undefined): string | null;
export type MotivoAdjuntoNoValido = 'tipo' | 'tamano' | 'vacio' | 'demasiados';
/** Motivo por el que un archivo no se puede adjuntar, o `null` si vale. */
export declare function validarAdjunto(archivo: ArchivoAValidar): MotivoAdjuntoNoValido | null;
/**
 * Reparte una selección entre los que valen y los que no, teniendo en cuenta
 * los que ya hay en el mensaje (tope de 5).
 */
export declare function validarAdjuntos<T extends ArchivoAValidar>(archivos: readonly T[], yaHay?: number): {
    validos: T[];
    rechazados: Array<{
        archivo: T;
        motivo: MotivoAdjuntoNoValido;
    }>;
};
/** Un adjunto que no se puede subir. `motivo` dice por qué. */
export declare class AdjuntoNoValido extends Error {
    readonly motivo: MotivoAdjuntoNoValido;
    constructor(motivo: MotivoAdjuntoNoValido, nombre: string);
}
/** El PUT a la URL firmada no ha salido. */
export declare class ErrorSubidaSoporte extends Error {
    readonly estado: number | null;
    constructor(estado: number | null, detalle: string);
}
/** Sube un archivo a una URL firmada. `onProgreso` recibe una fracción de 0 a 1. */
export type SubirArchivo = (url: string, cabeceras: Record<string, string>, archivo: Blob, onProgreso?: (fraccion: number) => void) => Promise<void>;
/**
 * PUT por defecto: con XMLHttpRequest (para tener progreso) y, si no existe,
 * con `fetch`. Reenvía TODAS las cabeceras de la firma: si falta una de las
 * firmadas, Cloud Storage responde 400.
 */
export declare const subirConPut: SubirArchivo;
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
export declare function subirAdjunto(api: Pick<ApiSoporte, 'firmarSubida'>, archivo: Blob & {
    name?: string;
}, opciones?: OpcionesSubida): Promise<AdjuntoSubido>;
//# sourceMappingURL=api.d.ts.map