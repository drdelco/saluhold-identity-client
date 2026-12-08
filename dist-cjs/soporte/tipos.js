"use strict";
// tipos.ts — el contrato de datos del soporte unificado de la suite.
//
// Especificación: `identity/docs/soporte-unificado.md`. Los tickets viven en
// Identity (`soporte_tickets`) y se leen y escriben SOLO por callables; las
// fechas viajan como texto ISO (las callables no devuelven Timestamp).
Object.defineProperty(exports, "__esModule", { value: true });
exports.LIMITES_SOPORTE = exports.IDIOMAS_SOPORTE = exports.CATEGORIAS_TICKET = exports.PRIORIDADES_TICKET = exports.ESTADOS_ACTIVOS = exports.ESTADOS_TICKET = exports.NOMBRE_APP_SOPORTE = exports.APPS_SOPORTE = void 0;
exports.APPS_SOPORTE = ['saluFile', 'saluFirst', 'saluFact', 'factronia'];
/** Nombre comercial de cada app, para los textos. */
exports.NOMBRE_APP_SOPORTE = {
    saluFile: 'SaluFile',
    saluFirst: 'SaluFirst',
    saluFact: 'SaluFact',
    factronia: 'Factronia',
};
exports.ESTADOS_TICKET = ['abierto', 'en_curso', 'esperando_usuario', 'resuelto', 'cerrado'];
/** Estados en los que el usuario puede darlo por resuelto. */
exports.ESTADOS_ACTIVOS = ['abierto', 'en_curso', 'esperando_usuario'];
exports.PRIORIDADES_TICKET = ['baja', 'normal', 'alta', 'urgente'];
exports.CATEGORIAS_TICKET = ['error', 'duda', 'sugerencia', 'cuenta', 'facturacion', 'otro'];
exports.IDIOMAS_SOPORTE = ['es', 'en', 'fr', 'de', 'it'];
/** Límites del asunto y del texto de un mensaje (los mismos que el servidor). */
exports.LIMITES_SOPORTE = {
    asuntoMin: 3,
    asuntoMax: 140,
    mensajeMax: 8000,
    errores: 5,
    errorCaracteres: 500,
};
//# sourceMappingURL=tipos.js.map