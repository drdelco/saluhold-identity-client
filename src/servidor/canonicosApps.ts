// canonicosApps.ts — clientes de los endpoints de servidor de Identity para
// SaluFile y SaluFirst (0.14.0, 16-10-2026: «todo canónico» también en las dos
// apps clínicas).
//
// El censo de sus escrituras en Identity encontró a mano, con la cuenta de
// servicio de cada una: el personal (alta, vínculo, edición, baja), las cuentas
// de Auth de las invitaciones, las fotos de carnet, el acelerador, los
// complementos de la suscripción y la edición de un paciente sin sesión (el
// chatbot). Cada cliente es una puerta de Identity que comprueba quién llama
// (la cuenta de las functions de la app, por IAM) y, cuando lo decide una
// persona, quién lo hace (`actuaPor`, su id de Identity): la app ha comprobado
// su ROL (vive en la app); Identity comprueba que su ficha esté activa y
// trabaje en esa clínica con esa app, o que sea superadmin.
//
// Misma puerta que las altas de servidor: ID token del servidor de metadatos,
// sin claves. Fuera de Google Cloud la llamada falla, a propósito. Un rechazo
// es un `ErrorDeIdentity` (estado, código y detalles).

import { llamar, type AppServidorPersonal } from './canonicosServidor';

// ── Acelerador local (SaluFile) ──────────────────────────────────────────────

export interface DatosAceleradorServidor {
  /** Secreto del acelerador: solo al activarlo. */
  token?: string;
  ips?: string[];
  ipsExternas?: string[];
  version?: string | null;
}

export interface ResultadoAceleradorServidor {
  tenantId: string;
  publicado: true;
  campos: string[];
}

/**
 * Publica en `tenants/{id}.acelerador` lo que las demás apps necesitan para
 * hablar con el acelerador de la clínica. Parche: lo que no se manda no se
 * toca. Identity resuelve el tenant (por id o por `idsLocales.salufile`).
 */
export function publicarAceleradorDesdeServidor(
  app: 'salufile',
  clinicaId: string,
  acelerador: DatosAceleradorServidor,
): Promise<ResultadoAceleradorServidor> {
  return llamar('publicarAceleradorServidor', { app, clinicaId, acelerador }, 'publicar el acelerador');
}

// ── Complementos de la suscripción (SaluFile) ────────────────────────────────

/** Apps que SaluFile vende como complemento de su suscripción. */
export type AppComplemento = 'saluFact' | 'saluFirst';

export interface CambioDeComplemento {
  accion: 'conceder' | 'marcar' | 'respetar' | 'desmarcar' | 'retirar';
  app: AppComplemento;
  profesionalId: string;
  motivo: string;
}

/**
 * Refleja en `appsActivas` los complementos que valen AHORA en la clínica
 * (`activos`), con la regla «concede, no revoca a quien la tenía por su
 * cuenta» (`cambiosDeComplementos`). `revisar` acota a esos complementos (la
 * prueba de SaluFirst no tiene por qué tocar SaluFact); sin él, todos.
 */
export function sincronizarComplementosDesdeServidor(
  app: 'salufile',
  clinicaId: string,
  opciones: { activos: AppComplemento[]; revisar?: AppComplemento[] | null },
): Promise<{ clinicaId: string; cambios: CambioDeComplemento[] }> {
  return llamar('complementosServidor', {
    app, clinicaId, activos: opciones.activos, revisar: opciones.revisar ?? null,
  }, 'reflejar los complementos');
}

// ── Personal ─────────────────────────────────────────────────────────────────

/** La persona. El ROL no va: vive en la app. Se normaliza en Identity. */
export interface DatosProfesionalServidor {
  nif?: string;
  nombre?: string;
  apellidos?: string;
  email?: string;
  tratamiento?: string | null;
  especialidad?: string | null;
  colegiado?: string | null;
  telefono?: string | null;
  prefijoTelefono?: string | null;
  idiomaInformes?: string | null;
  /** Cuenta activa en TODA la suite: solo si no trabaja en otra clínica, o un superadmin. */
  activo?: boolean;
  /** Colegiado comprobado por la plataforma: solo un superadmin. */
  colegiadoVerificado?: boolean;
}

/**
 * Alta de una persona en la clínica. Si su documento (o su email) ya es de una
 * ficha, Identity responde 409 con `detalles {profesionalId, enLaClinica}`
 * (`ErrorDeIdentity`): quien llama decide si la vincula.
 */
export function altaProfesionalDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  datos: DatosProfesionalServidor & { nif: string; nombre: string; apellidos: string; email: string },
  opciones: { actuaPor: string; idLocal?: string | null },
): Promise<{ profesionalId: string; creado: true }> {
  return llamar('altaProfesionalServidor', {
    app, clinicaId, actuaPor: opciones.actuaPor, idLocal: opciones.idLocal ?? null, datos,
  }, 'dar de alta al profesional');
}

/** Añade la clínica a las de la persona (y su id local si no lo tenía). Idempotente. */
export function vincularProfesionalDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  profesionalId: string,
  opciones: { actuaPor: string; idLocal?: string | null },
): Promise<{ profesionalId: string; yaVinculado: boolean; idLocal: string | null }> {
  return llamar('vincularProfesionalServidor', {
    app, clinicaId, profesionalId, actuaPor: opciones.actuaPor, idLocal: opciones.idLocal ?? null,
  }, 'vincular al profesional');
}

/** Quita la clínica de las de la persona. Sin ninguna clínica, la ficha queda inactiva. */
export function desvincularProfesionalDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  profesionalId: string,
  opciones: { actuaPor: string },
): Promise<{ profesionalId: string; yaDesvinculado: boolean; desactivado: boolean }> {
  return llamar('desvincularProfesionalServidor', {
    app, clinicaId, profesionalId, actuaPor: opciones.actuaPor,
  }, 'desvincular al profesional');
}

/** Parche de la ficha (lo que no se manda no se toca). La persona tiene que ser de la clínica. */
export function actualizarProfesionalDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  profesionalId: string,
  datos: DatosProfesionalServidor,
  opciones: { actuaPor: string },
): Promise<{ profesionalId: string; actualizado: boolean; campos: string[]; profesional: Record<string, unknown> }> {
  return llamar('actualizarProfesionalServidor', {
    app, clinicaId, profesionalId, actuaPor: opciones.actuaPor, datos,
  }, 'actualizar al profesional');
}

/** Borra la ficha por completo (y deshabilita su cuenta). Solo un superadmin (`actuaPor`). */
export function eliminarProfesionalDesdeServidor(
  app: AppServidorPersonal,
  profesionalId: string,
  opciones: { actuaPor: string },
): Promise<{ profesionalId: string; eliminado: true }> {
  return llamar('eliminarProfesionalServidor', {
    app, profesionalId, actuaPor: opciones.actuaPor,
  }, 'eliminar al profesional');
}

// ── Cuentas de Identity Auth ─────────────────────────────────────────────────

/**
 * La cuenta de Identity Auth de una persona a la que la clínica invita: la
 * misma si ya existe (puede usar otra app de la suite), o una nueva sin
 * contraseña usable y con el correo sin confirmar. Si su ficha no tenía la
 * cuenta enlazada (`authUid`), se enlaza y queda con la invitación pendiente.
 */
export function cuentaDeInvitacionDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  persona: { email: string; nombre?: string | null },
  opciones: { actuaPor: string },
): Promise<{ uid: string; creada: boolean }> {
  return llamar('cuentaInvitacionServidor', {
    app, clinicaId, actuaPor: opciones.actuaPor, email: persona.email, nombre: persona.nombre ?? null,
  }, 'preparar la cuenta del invitado');
}

/**
 * Código (`oobCode`, 1 h) para que la persona fije su contraseña en Identity
 * Auth. Solo de una ficha de esa clínica. La app lo pide al canjear SU enlace
 * de invitación, que es la credencial.
 */
export function enlaceDeContrasenaDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  email: string,
): Promise<{ oobCode: string }> {
  return llamar('enlaceContrasenaServidor', { app, clinicaId, email }, 'preparar el cambio de contraseña');
}

/**
 * Activa la cuenta de una persona de la clínica al canjear la invitación de la
 * app: correo confirmado y, si se da, la contraseña (≥ 8). La invitación queda
 * aceptada en su ficha.
 */
export function activarCuentaDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  uid: string,
  opciones: { password?: string | null } = {},
): Promise<{ uid: string; emailVerificado: true; contrasena: boolean }> {
  return llamar('activarCuentaServidor', {
    app, clinicaId, uid, password: opciones.password ?? null,
  }, 'activar la cuenta');
}

/** Suspende (o reactiva) una cuenta en TODA la suite. Solo un superadmin (`actuaPor`). */
export function suspenderCuentaDesdeServidor(
  app: AppServidorPersonal,
  uid: string,
  suspendida: boolean,
  opciones: { actuaPor: string },
): Promise<{ uid: string; suspendida: boolean }> {
  return llamar('suspenderCuentaServidor', {
    app, uid, suspendida, actuaPor: opciones.actuaPor,
  }, suspendida ? 'suspender la cuenta' : 'reactivar la cuenta');
}

// ── Fotos de carnet ──────────────────────────────────────────────────────────

/**
 * Sube (o quita, con `null`) la foto de carnet de un paciente o de un
 * profesional en el Storage de Identity: objeto nuevo con token de descarga,
 * `fotoUrl` + `updatedAt`. Identity mira el tipo por los bytes (JPEG, PNG o
 * WEBP) y el tamaño (≤ 2 MB). La propia foto de un profesional: `actuaPor` = él
 * y sin clínica; la de otro, la clínica donde trabajan los dos.
 */
export function subirFotoDesdeServidor(
  app: AppServidorPersonal,
  entidad: 'paciente' | 'profesional',
  id: string,
  imagenBase64: string | null,
  opciones: { actuaPor: string; clinicaId?: string | null },
): Promise<{ url: string | null }> {
  return llamar('subirFotoServidor', {
    app, entidad, id, imagenBase64, actuaPor: opciones.actuaPor, clinicaId: opciones.clinicaId ?? null,
  }, imagenBase64 ? 'subir la foto' : 'quitar la foto');
}

// ── Pacientes ────────────────────────────────────────────────────────────────

/**
 * Edita la ficha de un paciente de la clínica SIN sesión de usuario (el
 * chatbot de citas): el mismo parche que `actualizarPacienteCanonico` (lo que
 * no se manda no se toca; vaciar un dato exige `borrar`).
 */
export function actualizarPacienteDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  pacienteId: string,
  datos: Record<string, unknown>,
  opciones: { borrar?: string[] } = {},
): Promise<{ pacienteId: string; actualizado: boolean; campos?: string[] }> {
  return llamar('actualizarPacienteServidor', {
    app, clinicaId, pacienteId, datos, borrar: opciones.borrar ?? [],
  }, 'actualizar el paciente');
}

// ── Portal del Paciente (0.16.1, 2026-11-27) ─────────────────────────────────

/** Por qué un paciente no puede usar el portal desde esta clínica. */
export type MotivoPortalNoDisponible =
  | 'clinica_sin_portal'
  | 'no_es_de_la_clinica'
  | 'menor'
  | 'fallecido'
  | 'sin_documento';

export interface EstadoPortalPaciente {
  /** La clínica tiene el portal activo. */
  clinicaActiva: boolean;
  /** Sin Mensatek, el código a distancia va por email o solo en persona. */
  codigoSinSms: 'email' | 'presencial';
  /** El paciente ya tiene cuenta en el portal. */
  tieneCuenta: boolean;
  /** Desde cuándo (ISO), si la tiene. */
  cuentaDesde: string | null;
  /** null = puede usarlo. */
  motivoNoDisponible: MotivoPortalNoDisponible | null;
  /** Con `menor`: por qué no tiene cuenta propia (`motivoSinCuentaPropia` de `/portal`). */
  motivoMenor?: 'sin_fecha' | 'menor_de_14' | 'menor_sin_clinica' | 'perfil_activo' | 'apoyo_activo' | null;
}

export interface ResultadoInvitacionPortal {
  estado: EstadoPortalPaciente;
  /** El código EN CLARO, una sola vez (Identity solo guarda su huella). */
  codigo: string;
  /** ISO. */
  caducaAt: string;
  /** `alta` si no tiene cuenta; `recuperar` si ya la tiene (pone contraseña nueva). */
  motivo: 'alta' | 'recuperar';
}

/** Estado del portal de un paciente de la clínica (para la ficha: ¿tiene cuenta?, ¿se le puede invitar?). */
export function estadoPortalDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  pacienteId: string,
  opciones: { actuaPor: string },
): Promise<EstadoPortalPaciente> {
  return llamar('portalInvitacionServidor', {
    app, clinicaId, pacienteId, operacion: 'estado', actuaPor: opciones.actuaPor,
  }, 'consultar el portal del paciente');
}

/**
 * Código de un solo uso para que el paciente abra (o recupere) su cuenta del
 * portal. La app lo enseña en recepción o lo envía por SMS o email; Identity
 * lo apunta con quién lo pidió y por qué vía (`entrega`).
 */
export function invitacionPortalDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  pacienteId: string,
  opciones: { actuaPor: string; entrega: 'presencial' | 'sms' | 'email' },
): Promise<ResultadoInvitacionPortal> {
  return llamar('portalInvitacionServidor', {
    app, clinicaId, pacienteId, operacion: 'invitar', actuaPor: opciones.actuaPor, entrega: opciones.entrega,
  }, 'crear el código del portal');
}

// ── Perfiles a cargo del Portal del Paciente (0.21.0, fase 5b) ──────────────

/** Un vínculo responsable ↔ perfil (menor o adulto con apoyos), tal como lo ve la clínica. */
export interface VinculoPerfilPortal {
  id: string;
  perfilId: string;
  perfilNombre: string;
  responsableId: string;
  responsableNombre: string;
  tipo: 'menor' | 'apoyo';
  vinculo: 'padre' | 'madre' | 'tutor' | 'curador' | 'apoderado' | 'guardador' | 'autorizado';
  alcance: 'completo' | 'limitado' | null;
  /** Documento que examinó la clínica (libro de familia, resolución…). */
  documento: string;
  estado: 'activo' | 'retirado' | 'cerrado';
  /** pleno · protegido (14-15, o alcance limitado) · cerrado (16 años). */
  etapa: 'pleno' | 'protegido' | 'cerrado';
  separacionEl: string | null;
  clinicaId: string;
  clinicaNombre: string;
  /** El responsable tiene cuenta en el portal (si no, verá el perfil cuando la abra). */
  responsableConCuenta: boolean;
  creadoAt: string | null;
  creadoPor: string | null;
  retiradoAt: string | null;
  motivoRetirada: string | null;
}

/** Los vínculos de un paciente: quién le gestiona (`responsables`) y a quién gestiona (`perfiles`). */
export function perfilesPortalDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  pacienteId: string,
  opciones: { actuaPor: string },
): Promise<{ responsables: VinculoPerfilPortal[]; perfiles: VinculoPerfilPortal[] }> {
  return llamar('portalPerfilesServidor', { app, clinicaId, pacienteId, operacion: 'listar', actuaPor: opciones.actuaPor }, 'consultar los responsables del portal');
}

/**
 * La clínica, tras comprobar la documentación, hace que `responsableId` vea y
 * gestione en su cuenta del portal la ficha `perfilId` (D5). Identity valida
 * las edades y el vínculo (`motivoVinculoNoValido` de `/portal`).
 */
export function vincularPerfilPortalDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  datos: {
    perfilId: string; responsableId: string; tipo: 'menor' | 'apoyo';
    vinculo: string; alcance?: 'completo' | 'limitado' | null; documento: string;
  },
  opciones: { actuaPor: string },
): Promise<{ vinculo: VinculoPerfilPortal; nuevo: boolean }> {
  return llamar('portalPerfilesServidor', { app, clinicaId, operacion: 'vincular', ...datos, actuaPor: opciones.actuaPor }, 'dar el vínculo del portal');
}

/** Retirar un vínculo (cesa la medida, lo pide la persona, o el menor pide su propia cuenta). */
export function retirarPerfilPortalDesdeServidor(
  app: AppServidorPersonal,
  clinicaId: string,
  datos: { vinculoId: string; motivo: 'cesado' | 'peticion_persona' | 'cuenta_propia' | 'error' },
  opciones: { actuaPor: string },
): Promise<{ vinculo: VinculoPerfilPortal }> {
  return llamar('portalPerfilesServidor', { app, clinicaId, operacion: 'retirar', ...datos, actuaPor: opciones.actuaPor }, 'retirar el vínculo del portal');
}
