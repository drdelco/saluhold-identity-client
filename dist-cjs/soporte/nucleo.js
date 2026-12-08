"use strict";
// nucleo.ts — todo lo del soporte que NO es React: tipos, callables, subida de
// adjuntos, contexto técnico, textos y formato. Es lo que se compila también a
// CommonJS (`require('@saluhold/identity-client/soporte')`), para Cloud
// Functions o pruebas; el componente `CentroSoporte` solo sale por `import`.
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
__exportStar(require("./tipos"), exports);
__exportStar(require("./api"), exports);
__exportStar(require("./contexto"), exports);
__exportStar(require("./textos"), exports);
__exportStar(require("./formato"), exports);
//# sourceMappingURL=nucleo.js.map