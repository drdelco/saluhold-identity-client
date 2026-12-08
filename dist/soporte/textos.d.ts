import type { CategoriaTicket, EstadoTicket, IdiomaSoporte } from './tipos';
import type { MotivoAdjuntoNoValido } from './api';
export interface TextosSoporte {
    titulo: string;
    intro: string;
    nuevaConsulta: string;
    misConsultas: string;
    listaEtiqueta: string;
    actualizar: string;
    cargando: string;
    listaVacia: string;
    errorLista: string;
    nuevaRespuesta: string;
    abiertaEl: string;
    actualizadaEl: string;
    volver: string;
    cancelar: string;
    reintentar: string;
    asunto: string;
    asuntoAyuda: string;
    categoria: string;
    mensaje: string;
    mensajeAyuda: string;
    catError: string;
    catDuda: string;
    catSugerencia: string;
    catCuenta: string;
    catFacturacion: string;
    catOtro: string;
    validacionAsunto: string;
    validacionMensaje: string;
    validacionRespuesta: string;
    textoLargo: string;
    estadoAbierto: string;
    estadoEnCurso: string;
    estadoEsperandoUsuario: string;
    estadoResuelto: string;
    estadoCerrado: string;
    adjuntar: string;
    adjuntosEtiqueta: string;
    adjuntosAyuda: string;
    quitarAdjunto: string;
    adjuntoTipo: string;
    adjuntoTamano: string;
    adjuntoVacio: string;
    adjuntoDemasiados: string;
    subiendo: string;
    errorSubida: string;
    abrirAdjunto: string;
    errorAdjunto: string;
    ventanaBloqueada: string;
    consultar: string;
    saluPensando: string;
    saluTitulo: string;
    saluPregunta: string;
    meHaResuelto: string;
    noEnviarSoporte: string;
    saluEscalar: string;
    saluTarde: string;
    saluFallo: string;
    enviarSoporte: string;
    volverAConsulta: string;
    resueltoTitulo: string;
    resueltoTexto: string;
    volverALista: string;
    enviadoTitulo: string;
    enviadoTexto: string;
    verConsulta: string;
    errorEnviar: string;
    conversacion: string;
    deTi: string;
    equipoSoporte: string;
    responder: string;
    respuestaPlaceholder: string;
    enviarRespuesta: string;
    errorResponder: string;
    yaResuelto: string;
    errorCerrar: string;
    avisoResuelto: string;
    avisoEsperando: string;
    errorTicket: string;
    errorSesion: string;
    errorLimite: string;
    errorPermiso: string;
    errorConexion: string;
}
export declare const TEXTOS_SOPORTE: Record<IdiomaSoporte, TextosSoporte>;
/** Idioma admitido a partir de un código cualquiera (`en-GB` → `en`); por defecto, castellano. */
export declare function idiomaSoporte(idioma: string | null | undefined): IdiomaSoporte;
export declare function textosSoporte(idioma: string | null | undefined): TextosSoporte;
/** Sustituye `{{clave}}`. Un marcador sin valor se queda tal cual (se ve en pruebas). */
export declare function formatearTexto(plantilla: string, valores?: Record<string, string | number>): string;
export declare function etiquetaEstado(t: TextosSoporte, estado: EstadoTicket): string;
export declare function etiquetaCategoria(t: TextosSoporte, categoria: CategoriaTicket): string;
/** Color de Mantine de cada estado (el mismo en las tres apps). */
export declare const COLOR_ESTADO: Record<EstadoTicket, string>;
/** «8,3 MB», «512 KB» en el formato del idioma. */
export declare function formatearBytes(bytes: number, idioma: string | null | undefined): string;
/** Mensaje para un adjunto rechazado. */
export declare function mensajeAdjuntoNoValido(t: TextosSoporte, motivo: MotivoAdjuntoNoValido, archivo: {
    name?: string;
    size: number;
}, idioma?: string | null): string;
/**
 * Mensaje para el usuario a partir del error de una callable. Los códigos de
 * Firebase (`functions/unauthenticated`…) tienen su texto; lo demás, el texto
 * por defecto de la acción (que dice qué hacer).
 */
export declare function mensajeDeErrorSoporte(t: TextosSoporte, error: unknown, porDefecto: string, app: string): string;
//# sourceMappingURL=textos.d.ts.map