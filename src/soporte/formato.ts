// formato.ts — formato MÍNIMO para pintar la respuesta de Salu y las del equipo
// sin `innerHTML`: párrafos, saltos de línea, **negrita**, listas con «- » o
// «1. » y títulos «# » (que se pintan en negrita). Todo lo demás sale como
// texto. El componente construye los elementos de React a partir de esto.

export interface Segmento {
  texto: string;
  negrita: boolean;
}

export type BloqueTexto =
  | { tipo: 'parrafo'; lineas: Segmento[][] }
  | { tipo: 'lista'; ordenada: boolean; elementos: Segmento[][] };

/** Parte una línea en trozos normales y en negrita (`**así**`). */
export function segmentosDeLinea(linea: string): Segmento[] {
  const salida: Segmento[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let ultimo = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(linea))) {
    if (m.index > ultimo) salida.push({ texto: linea.slice(ultimo, m.index), negrita: false });
    salida.push({ texto: m[1], negrita: true });
    ultimo = m.index + m[0].length;
  }
  if (ultimo < linea.length) salida.push({ texto: linea.slice(ultimo), negrita: false });
  return salida.length ? salida : [{ texto: '', negrita: false }];
}

const RE_VINETA = /^\s*[-*•]\s+(.*)$/;
const RE_NUMERO = /^\s*\d{1,3}[.)]\s+(.*)$/;
const RE_TITULO = /^\s*#{1,6}\s+(.*)$/;

export function bloquesDeTexto(texto: string | null | undefined): BloqueTexto[] {
  const bloques: BloqueTexto[] = [];
  let actual: BloqueTexto | null = null;
  const cerrar = () => {
    if (actual) bloques.push(actual);
    actual = null;
  };
  for (const cruda of String(texto ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    if (!cruda.trim()) {
      cerrar();
      continue;
    }
    const vineta = cruda.match(RE_VINETA);
    const numero = vineta ? null : cruda.match(RE_NUMERO);
    if (vineta || numero) {
      const ordenada = !!numero;
      const contenido = (vineta ?? numero)![1];
      const b = actual as BloqueTexto | null;
      if (!b || b.tipo !== 'lista' || b.ordenada !== ordenada) {
        cerrar();
        actual = { tipo: 'lista', ordenada, elementos: [] };
      }
      (actual as unknown as { elementos: Segmento[][] }).elementos.push(segmentosDeLinea(contenido));
      continue;
    }
    const titulo = cruda.match(RE_TITULO);
    const linea = titulo ? [{ texto: titulo[1].replace(/\*\*/g, ''), negrita: true }] : segmentosDeLinea(cruda.trim());
    const b = actual as BloqueTexto | null;
    if (!b || b.tipo !== 'parrafo') {
      cerrar();
      actual = { tipo: 'parrafo', lineas: [] };
    }
    (actual as unknown as { lineas: Segmento[][] }).lineas.push(linea);
  }
  cerrar();
  return bloques;
}
