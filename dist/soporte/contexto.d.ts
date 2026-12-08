import { type ContextoTecnico } from './tipos';
export interface BaseContexto {
    appVersion?: string | null;
    build?: string | number | null;
    roles?: readonly string[] | null;
    plan?: string | null;
}
/** De dónde se lee el entorno. Por defecto, el del navegador; las pruebas pasan uno de mentira. */
export interface EntornoContexto {
    location?: {
        pathname?: string;
        hash?: string;
    } | null;
    navigator?: {
        userAgent?: string;
        language?: string;
        platform?: string;
        userAgentData?: {
            platform?: string;
        } | null;
    } | null;
    screen?: {
        width?: number;
        height?: number;
    } | null;
    innerWidth?: number;
    innerHeight?: number;
    devicePixelRatio?: number;
    zona?: string | null;
    ahora?: Date;
}
/** Ruta + hash, sin parámetros de consulta en ninguno de los dos. */
export declare function rutaSinConsulta(pathname: string | undefined | null, hash: string | undefined | null): string | null;
/** Navegador y versión principal a partir del user-agent («Chrome 131», «Safari 18»…). */
export declare function navegadorDeUserAgent(ua: string | undefined | null): string | null;
/** Sistema a partir de user-agent / userAgentData. */
export declare function plataformaDe(nav: EntornoContexto['navigator']): string | null;
/**
 * Completa el contexto técnico con lo que se sabe del navegador. Lo que no se
 * sabe va como `null` (nunca `undefined`).
 */
export declare function contextoTecnico(base?: BaseContexto, entorno?: EntornoContexto): ContextoTecnico;
/** Mensaje de un error, sin traza y sin los parámetros de las URLs que lleve. */
export declare function textoDeError(e: unknown): string;
/** Apunta un error (también se puede llamar a mano desde un `catch`). Guarda los 5 últimos. */
export declare function anotarError(e: unknown): void;
/** Copia de los últimos errores apuntados, del más antiguo al más reciente. */
export declare function erroresRecientes(): string[];
export declare function limpiarErroresRecientes(): void;
interface ObjetivoEventos {
    addEventListener(tipo: string, f: (ev: any) => void): void;
    removeEventListener(tipo: string, f: (ev: any) => void): void;
}
/**
 * Escucha `error` y `unhandledrejection` de la ventana y guarda en memoria los
 * 5 últimos. Llamarla dos veces no duplica. Devuelve la función que deja de
 * escuchar.
 */
export declare function registrarErroresRecientes(objetivo?: ObjetivoEventos): () => void;
export {};
//# sourceMappingURL=contexto.d.ts.map