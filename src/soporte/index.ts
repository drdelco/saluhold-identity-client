// @saluhold/identity-client/soporte — soporte unificado de la suite
// (SaluFile, SaluFirst, SaluFact y Factronia). Especificación:
// `identity/docs/soporte-unificado.md`.
//
// En la app:
//
//   import { CentroSoporte, contextoTecnico, registrarErroresRecientes } from '@saluhold/identity-client/soporte';
//
//   registrarErroresRecientes();            // una vez, al arrancar
//
//   <CentroSoporte
//     app="saluFile" clinicaId={CLINIC_ID} idioma="es"
//     llamar={(nombre, datos) => httpsCallable(identityFunctions, nombre)(datos).then((r) => r.data)}
//     preguntarASalu={(texto) => preguntarAlHelperbot(texto)}
//     contexto={() => contextoTecnico({ appVersion: VERSION, build: null, roles, plan })}
//     alCambiarSinLeer={(n) => setBadgeSoporte(n)}
//   />
//
// Por `require` (CommonJS) solo sale el núcleo sin React (`nucleo.ts`).

export * from './nucleo';
export { default as CentroSoporte, type CentroSoporteProps, type BorradorSoporte } from './CentroSoporte';
