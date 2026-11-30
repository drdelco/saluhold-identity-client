/**
 * Historia clínica en el Portal del Paciente (fase 7). Decisiones de Diego,
 * 2026-11-30:
 *   - El paciente ve, de la línea de tiempo de SaluFile, los EVOLUTIVOS
 *     (episodios de consulta), los INFORMES ya firmados y las SOLICITUDES
 *     (analíticas y peticiones). Recetas y consentimientos, en sus áreas.
 *     Notas, constantes, quirúrgicos y lo demás, de momento no.
 *   - Un episodio se imprime SIN firma (firmado solo si el médico se lo envía:
 *     entonces queda como documento enviado). Informes y solicitudes, firmados.
 *   - No se enseña nada que no esté guardado (un episodio recién creado que aún
 *     se está escribiendo no sale) ni borradores ni lo pendiente de revisión.
 *   - El campo Confidencial no sale nunca (lista prohibida del contrato).
 *   - Interruptor general de la plataforma (Identity, `system_config/portal`)
 *     y, por clínica, `tenants/{id}.portalPaciente.historia`.
 *
 * Aquí, solo el VOCABULARIO común entre el puente de SaluFile (que proyecta) y
 * el portal (que traduce los rótulos a los 12 idiomas): qué tipos hay y qué
 * apartados puede tener un elemento. El texto lo escribe el médico y va tal cual.
 */

/** Tipos de elemento de la sección `historia`. */
export type TipoHistoria = 'episodio' | 'informe' | 'solicitud';
export const TIPOS_HISTORIA: readonly TipoHistoria[] = ['episodio', 'informe', 'solicitud'];

/**
 * Apartados de un elemento, en el orden en que se pintan. Cada uno es un texto
 * del profesional (o una lista, en `pruebas_pedidas`). El portal pone el rótulo.
 */
export type ApartadoHistoria =
  | 'motivo'
  | 'antecedentes'
  | 'gineco_obstetricos'
  | 'enfermedad_actual'
  | 'exploracion'
  | 'pruebas'
  | 'diagnostico'
  | 'tratamiento'
  | 'embarazo'
  | 'informe'
  | 'pruebas_pedidas'
  | 'indicacion'
  | 'solicitud'
  | 'observaciones';

export const APARTADOS_HISTORIA: readonly ApartadoHistoria[] = [
  'motivo', 'antecedentes', 'gineco_obstetricos', 'enfermedad_actual', 'exploracion', 'pruebas',
  'diagnostico', 'tratamiento', 'embarazo', 'informe', 'pruebas_pedidas', 'indicacion', 'solicitud', 'observaciones',
];

/** Un apartado tal como lo devuelve el puente (`ver`). */
export interface ApartadoDeHistoria {
  clave: ApartadoHistoria;
  /** Texto plano del profesional (saltos de línea conservados). */
  texto?: string | null;
  /** Para `pruebas_pedidas`: los nombres. */
  lista?: string[] | null;
}

/** Lo que devuelve `accion: 'ver'` de un elemento de la historia. */
export interface DetalleHistoria {
  tipo: TipoHistoria;
  titulo: string;
  fecha: string | null;
  profesional: string | null;
  especialidad: string | null;
  apartados: ApartadoDeHistoria[];
  /** El PDF: un episodio, sin firma; un informe o una solicitud, firmados. */
  pdfFirmado: boolean;
  /**
   * Se puede pedir el PDF traducido (`descargar` con `traducirA`): consultas e
   * informes, por traducción automática. El original sigue siendo el válido.
   * Las solicitudes no: sus rótulos ya van en el idioma del paciente.
   */
  traducible?: boolean;
}
