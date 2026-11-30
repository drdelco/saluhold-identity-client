"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.APARTADOS_HISTORIA = exports.TIPOS_HISTORIA = void 0;
exports.TIPOS_HISTORIA = ['episodio', 'informe', 'solicitud'];
exports.APARTADOS_HISTORIA = [
    'motivo', 'antecedentes', 'gineco_obstetricos', 'enfermedad_actual', 'exploracion', 'pruebas',
    'diagnostico', 'tratamiento', 'embarazo', 'informe', 'pruebas_pedidas', 'indicacion', 'solicitud', 'observaciones',
];
//# sourceMappingURL=historia.js.map