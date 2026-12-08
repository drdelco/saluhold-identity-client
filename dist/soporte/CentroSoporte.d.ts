/// <reference types="react" />
import { type LlamarCallable, type SubirArchivo } from './api';
import { type AppSoporte, type ContextoTecnico, type RespuestaSalu } from './tipos';
export interface CentroSoporteProps {
    app: AppSoporte;
    /** Clínica de la sesión (la comprueba Identity). `null` si la app no tiene. */
    clinicaId: string | null;
    /** es, en, fr, de o it (cualquier otro, castellano). */
    idioma?: string;
    /** Llama a una callable de Identity y devuelve `data`. */
    llamar: LlamarCallable;
    /** El helperbot de la app, con su manual. */
    preguntarASalu: (texto: string) => Promise<RespuestaSalu>;
    /** Contexto técnico en el momento de enviar (`contextoTecnico({...})`). */
    contexto: () => ContextoTecnico;
    /** PUT a la URL firmada. Por defecto, XMLHttpRequest con progreso. */
    subirArchivo?: SubirArchivo;
    /** Abre directamente esta consulta (enlace del correo, aviso). */
    ticketInicial?: string | null;
    /** Cuántas consultas tienen respuesta sin leer, para el número del menú. */
    alCambiarSinLeer?: (n: number) => void;
    /** Nombre para los textos (por defecto el comercial de `app`). */
    nombreApp?: string;
}
/** Lo que espera la pantalla a Salu antes de ofrecer enviar directamente. */
export declare const TOPE_SALU_MS = 25000;
export default function CentroSoporte(props: CentroSoporteProps): import("react").JSX.Element;
//# sourceMappingURL=CentroSoporte.d.ts.map