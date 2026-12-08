export interface Segmento {
    texto: string;
    negrita: boolean;
}
export type BloqueTexto = {
    tipo: 'parrafo';
    lineas: Segmento[][];
} | {
    tipo: 'lista';
    ordenada: boolean;
    elementos: Segmento[][];
};
/** Parte una línea en trozos normales y en negrita (`**así**`). */
export declare function segmentosDeLinea(linea: string): Segmento[];
export declare function bloquesDeTexto(texto: string | null | undefined): BloqueTexto[];
//# sourceMappingURL=formato.d.ts.map