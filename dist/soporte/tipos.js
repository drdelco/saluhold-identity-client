// tipos.ts — el contrato de datos del soporte unificado de la suite.
//
// Especificación: `identity/docs/soporte-unificado.md`. Los tickets viven en
// Identity (`soporte_tickets`) y se leen y escriben SOLO por callables; las
// fechas viajan como texto ISO (las callables no devuelven Timestamp).
export const APPS_SOPORTE = ['saluFile', 'saluFirst', 'saluFact', 'factronia'];
/** Nombre comercial de cada app, para los textos. */
export const NOMBRE_APP_SOPORTE = {
    saluFile: 'SaluFile',
    saluFirst: 'SaluFirst',
    saluFact: 'SaluFact',
    factronia: 'Factronia',
};
export const ESTADOS_TICKET = ['abierto', 'en_curso', 'esperando_usuario', 'resuelto', 'cerrado'];
/** Estados en los que el usuario puede darlo por resuelto. */
export const ESTADOS_ACTIVOS = ['abierto', 'en_curso', 'esperando_usuario'];
export const PRIORIDADES_TICKET = ['baja', 'normal', 'alta', 'urgente'];
export const CATEGORIAS_TICKET = ['error', 'duda', 'sugerencia', 'cuenta', 'facturacion', 'otro'];
export const IDIOMAS_SOPORTE = ['es', 'en', 'fr', 'de', 'it'];
/** Límites del asunto y del texto de un mensaje (los mismos que el servidor). */
export const LIMITES_SOPORTE = {
    asuntoMin: 3,
    asuntoMax: 140,
    mensajeMax: 8000,
    errores: 5,
    errorCaracteres: 500,
};
//# sourceMappingURL=tipos.js.map