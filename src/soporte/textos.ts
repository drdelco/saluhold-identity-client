// textos.ts — todos los textos del centro de soporte, en los 5 idiomas de la
// suite para profesionales (es, en, fr, de, it).
//
// Una tabla por idioma con las MISMAS claves (la prueba lo vigila, y también
// que cada clave lleve los mismos marcadores `{{…}}` en todos). `{{app}}` es el
// nombre comercial de la app (SaluFile, SaluFirst, SaluFact, Factronia).
//
// Se leen con `textosSoporte(idioma)` al pintar; nunca al importar.

import type { CategoriaTicket, EstadoTicket, IdiomaSoporte } from './tipos';
import type { MotivoAdjuntoNoValido } from './api';

export interface TextosSoporte {
  // Cabecera y lista
  titulo: string;
  intro: string;
  nuevaConsulta: string;
  misConsultas: string;
  listaEtiqueta: string;
  actualizar: string;
  cargando: string;
  listaVacia: string;
  errorLista: string;
  nuevaRespuesta: string;
  abiertaEl: string;
  actualizadaEl: string;
  volver: string;
  cancelar: string;
  reintentar: string;

  // Formulario
  asunto: string;
  asuntoAyuda: string;
  categoria: string;
  mensaje: string;
  mensajeAyuda: string;
  catError: string;
  catDuda: string;
  catSugerencia: string;
  catCuenta: string;
  catFacturacion: string;
  catOtro: string;
  validacionAsunto: string;
  validacionMensaje: string;
  validacionRespuesta: string;
  textoLargo: string;

  // Estados
  estadoAbierto: string;
  estadoEnCurso: string;
  estadoEsperandoUsuario: string;
  estadoResuelto: string;
  estadoCerrado: string;

  // Adjuntos
  adjuntar: string;
  adjuntosEtiqueta: string;
  adjuntosAyuda: string;
  quitarAdjunto: string;
  adjuntoTipo: string;
  adjuntoTamano: string;
  adjuntoVacio: string;
  adjuntoDemasiados: string;
  subiendo: string;
  errorSubida: string;
  abrirAdjunto: string;
  errorAdjunto: string;
  ventanaBloqueada: string;

  // Salu
  consultar: string;
  saluPensando: string;
  saluTitulo: string;
  saluPregunta: string;
  meHaResuelto: string;
  noEnviarSoporte: string;
  saluEscalar: string;
  saluTarde: string;
  saluFallo: string;
  enviarSoporte: string;
  volverAConsulta: string;
  resueltoTitulo: string;
  resueltoTexto: string;
  volverALista: string;

  // Envío
  enviadoTitulo: string;
  enviadoTexto: string;
  verConsulta: string;
  errorEnviar: string;

  // Hilo
  conversacion: string;
  deTi: string;
  equipoSoporte: string;
  responder: string;
  respuestaPlaceholder: string;
  enviarRespuesta: string;
  errorResponder: string;
  yaResuelto: string;
  errorCerrar: string;
  avisoResuelto: string;
  avisoEsperando: string;
  errorTicket: string;

  // Errores de las callables
  errorSesion: string;
  errorLimite: string;
  errorPermiso: string;
  errorConexion: string;
}

const ES: TextosSoporte = {
  titulo: 'Soporte de {{app}}',
  intro:
    'Aquí puedes consultar una duda o avisarnos de un error de {{app}}. Primero te contestará {{asistente}}, el asistente de {{app}}; si no te lo resuelve, la consulta pasa al equipo de soporte.',
  nuevaConsulta: 'Nueva consulta',
  misConsultas: 'Mis consultas',
  listaEtiqueta: 'Lista de tus consultas de soporte',
  actualizar: 'Actualizar',
  cargando: 'Cargando…',
  listaVacia: 'Todavía no has enviado ninguna consulta al equipo de soporte.',
  errorLista: 'No se han podido cargar tus consultas. Comprueba la conexión y pulsa «Actualizar».',
  nuevaRespuesta: 'Nueva respuesta',
  abiertaEl: 'Abierta el {{fecha}}',
  actualizadaEl: 'Última actividad: {{fecha}}',
  volver: 'Volver',
  cancelar: 'Cancelar',
  reintentar: 'Reintentar',

  asunto: 'Asunto',
  asuntoAyuda: 'Resume en una línea lo que ocurre (entre 3 y 140 caracteres).',
  categoria: 'Tipo de consulta',
  mensaje: 'Tu consulta',
  mensajeAyuda:
    'Cuéntanos qué intentabas hacer, qué ha pasado y, si ha salido un mensaje de error, qué decía. No incluyas datos de pacientes.',
  catError: 'Error de la aplicación',
  catDuda: 'Duda sobre cómo se usa',
  catSugerencia: 'Sugerencia',
  catCuenta: 'Mi cuenta o el acceso',
  catFacturacion: 'Facturación o suscripción',
  catOtro: 'Otro',
  validacionAsunto: 'Escribe un asunto de entre 3 y 140 caracteres.',
  validacionMensaje: 'Escribe tu consulta antes de continuar.',
  validacionRespuesta: 'Escribe tu respuesta antes de enviarla.',
  textoLargo: 'El texto tiene {{longitud}} caracteres y el máximo es {{max}}. Acórtalo o divídelo en dos mensajes.',

  estadoAbierto: 'Abierta',
  estadoEnCurso: 'En curso',
  estadoEsperandoUsuario: 'Esperando tu respuesta',
  estadoResuelto: 'Resuelta',
  estadoCerrado: 'Cerrada',

  adjuntar: 'Adjuntar capturas',
  adjuntosEtiqueta: 'Archivos adjuntos',
  adjuntosAyuda:
    'Imágenes PNG, JPEG, WEBP o GIF, o documentos PDF; hasta 8 MB cada uno y 5 por mensaje. También puedes pegar una captura con Ctrl+V.',
  quitarAdjunto: 'Quitar {{nombre}}',
  adjuntoTipo: '«{{nombre}}» no se puede adjuntar: solo se admiten imágenes PNG, JPEG, WEBP o GIF y documentos PDF.',
  adjuntoTamano: '«{{nombre}}» ocupa {{tamano}} y el máximo es 8 MB. Recorta la captura o redúcela antes de adjuntarla.',
  adjuntoVacio: '«{{nombre}}» está vacío y no se puede adjuntar.',
  adjuntoDemasiados: 'Solo se pueden adjuntar 5 archivos por mensaje: «{{nombre}}» no se ha añadido.',
  subiendo: 'Subiendo {{nombre}}: {{porcentaje}} %',
  errorSubida: 'No se ha podido subir «{{nombre}}». Comprueba la conexión y vuelve a pulsar el botón de enviar.',
  abrirAdjunto: 'Abrir {{nombre}}',
  errorAdjunto: 'No se ha podido abrir «{{nombre}}». Vuelve a intentarlo en unos segundos.',
  ventanaBloqueada: 'El navegador ha bloqueado la ventana nueva. Abre el adjunto desde este enlace:',

  consultar: 'Consultar',
  saluPensando: '{{asistente}} está buscando la respuesta en el manual de {{app}}…',
  saluTitulo: 'Respuesta de {{asistente}}',
  saluPregunta: '¿Te ha resuelto la duda?',
  meHaResuelto: 'Me ha resuelto',
  noEnviarSoporte: 'No, enviar a soporte',
  saluEscalar: '{{asistente}} considera que esto tiene que revisarlo el equipo de soporte.',
  saluTarde: '{{asistente}} está tardando demasiado en contestar. Puedes enviar la consulta directamente al equipo de soporte.',
  saluFallo: '{{asistente}} no ha podido contestar en este momento. Puedes enviar la consulta directamente al equipo de soporte.',
  enviarSoporte: 'Enviar a soporte',
  volverAConsulta: 'Corregir la consulta',
  resueltoTitulo: 'Nos alegra que se haya resuelto',
  resueltoTexto: 'No se ha abierto ninguna consulta. Si vuelve a pasar, aquí nos tienes.',
  volverALista: 'Volver a mis consultas',

  enviadoTitulo: 'Consulta enviada: T-{{numero}}',
  enviadoTexto:
    'El equipo de soporte la revisará y te contestará aquí, en Soporte de {{app}}; la respuesta te llegará también por correo.',
  verConsulta: 'Ver la consulta',
  errorEnviar: 'No se ha podido enviar la consulta. Tu texto sigue aquí: vuelve a pulsar «Enviar a soporte».',

  conversacion: 'Conversación con el equipo de soporte',
  deTi: 'Tú',
  equipoSoporte: 'Equipo de soporte',
  responder: 'Responder',
  respuestaPlaceholder: 'Escribe tu respuesta al equipo de soporte…',
  enviarRespuesta: 'Enviar respuesta',
  errorResponder: 'No se ha podido enviar tu respuesta. Tu texto sigue aquí: vuelve a intentarlo.',
  yaResuelto: 'Ya está resuelto',
  errorCerrar: 'No se ha podido marcar la consulta como resuelta. Vuelve a intentarlo.',
  avisoResuelto: 'Esta consulta está cerrada. Si vuelves a escribir, se abrirá de nuevo.',
  avisoEsperando: 'El equipo de soporte está esperando tu respuesta.',
  errorTicket: 'No se ha podido abrir la consulta. Comprueba la conexión y pulsa «Reintentar».',

  errorSesion: 'Tu sesión ha caducado. Vuelve a entrar en {{app}} y repite la operación.',
  errorLimite: 'Has enviado muchas consultas en poco tiempo. Espera un rato y vuelve a intentarlo.',
  errorPermiso: 'Tu cuenta no tiene acceso al soporte de {{app}} desde esta clínica.',
  errorConexion: 'No hay conexión con el servidor. Comprueba Internet y vuelve a intentarlo.',
};

const EN: TextosSoporte = {
  titulo: '{{app}} Support',
  intro:
    'Ask a question or report a problem with {{app}} here. {{asistente}}, the {{app}} assistant, will answer first; if that does not solve it, your request goes to the support team.',
  nuevaConsulta: 'New request',
  misConsultas: 'My requests',
  listaEtiqueta: 'List of your support requests',
  actualizar: 'Refresh',
  cargando: 'Loading…',
  listaVacia: 'You have not sent any request to the support team yet.',
  errorLista: 'Your requests could not be loaded. Check your connection and press "Refresh".',
  nuevaRespuesta: 'New reply',
  abiertaEl: 'Opened on {{fecha}}',
  actualizadaEl: 'Last activity: {{fecha}}',
  volver: 'Back',
  cancelar: 'Cancel',
  reintentar: 'Try again',

  asunto: 'Subject',
  asuntoAyuda: 'Sum up the problem in one line (3 to 140 characters).',
  categoria: 'Type of request',
  mensaje: 'Your request',
  mensajeAyuda:
    'Tell us what you were trying to do, what happened and, if an error message appeared, what it said. Do not include patient data.',
  catError: 'Application error',
  catDuda: 'How to use it',
  catSugerencia: 'Suggestion',
  catCuenta: 'My account or access',
  catFacturacion: 'Billing or subscription',
  catOtro: 'Other',
  validacionAsunto: 'Write a subject between 3 and 140 characters long.',
  validacionMensaje: 'Write your request before continuing.',
  validacionRespuesta: 'Write your reply before sending it.',
  textoLargo: 'The text has {{longitud}} characters and the limit is {{max}}. Shorten it or split it into two messages.',

  estadoAbierto: 'Open',
  estadoEnCurso: 'In progress',
  estadoEsperandoUsuario: 'Waiting for your reply',
  estadoResuelto: 'Resolved',
  estadoCerrado: 'Closed',

  adjuntar: 'Attach screenshots',
  adjuntosEtiqueta: 'Attached files',
  adjuntosAyuda:
    'PNG, JPEG, WEBP or GIF images, or PDF documents; up to 8 MB each and 5 per message. You can also paste a screenshot with Ctrl+V.',
  quitarAdjunto: 'Remove {{nombre}}',
  adjuntoTipo: '"{{nombre}}" cannot be attached: only PNG, JPEG, WEBP or GIF images and PDF documents are allowed.',
  adjuntoTamano: '"{{nombre}}" is {{tamano}} and the limit is 8 MB. Crop or reduce the screenshot before attaching it.',
  adjuntoVacio: '"{{nombre}}" is empty and cannot be attached.',
  adjuntoDemasiados: 'Only 5 files can be attached per message: "{{nombre}}" was not added.',
  subiendo: 'Uploading {{nombre}}: {{porcentaje}} %',
  errorSubida: '"{{nombre}}" could not be uploaded. Check your connection and press the send button again.',
  abrirAdjunto: 'Open {{nombre}}',
  errorAdjunto: '"{{nombre}}" could not be opened. Try again in a few seconds.',
  ventanaBloqueada: 'Your browser blocked the new window. Open the attachment from this link:',

  consultar: 'Ask',
  saluPensando: '{{asistente}} is looking for the answer in the {{app}} manual…',
  saluTitulo: "{{asistente}}'s answer",
  saluPregunta: 'Did this solve your question?',
  meHaResuelto: 'Yes, it is solved',
  noEnviarSoporte: 'No, send to support',
  saluEscalar: '{{asistente}} thinks this needs to be reviewed by the support team.',
  saluTarde: '{{asistente}} is taking too long to answer. You can send your request straight to the support team.',
  saluFallo: '{{asistente}} could not answer right now. You can send your request straight to the support team.',
  enviarSoporte: 'Send to support',
  volverAConsulta: 'Edit my request',
  resueltoTitulo: 'We are glad it is solved',
  resueltoTexto: 'No request has been opened. If it happens again, we are here.',
  volverALista: 'Back to my requests',

  enviadoTitulo: 'Request sent: T-{{numero}}',
  enviadoTexto:
    'The support team will review it and reply here, in {{app}} Support; you will also receive the reply by email.',
  verConsulta: 'View request',
  errorEnviar: 'Your request could not be sent. Your text is still here: press "Send to support" again.',

  conversacion: 'Conversation with the support team',
  deTi: 'You',
  equipoSoporte: 'Support team',
  responder: 'Reply',
  respuestaPlaceholder: 'Write your reply to the support team…',
  enviarRespuesta: 'Send reply',
  errorResponder: 'Your reply could not be sent. Your text is still here: try again.',
  yaResuelto: 'It is solved',
  errorCerrar: 'The request could not be marked as resolved. Try again.',
  avisoResuelto: 'This request is closed. If you write again, it will be reopened.',
  avisoEsperando: 'The support team is waiting for your reply.',
  errorTicket: 'The request could not be opened. Check your connection and press "Try again".',

  errorSesion: 'Your session has expired. Sign in to {{app}} again and repeat the action.',
  errorLimite: 'You have sent many requests in a short time. Wait a while and try again.',
  errorPermiso: 'Your account does not have access to {{app}} support from this clinic.',
  errorConexion: 'There is no connection to the server. Check your Internet connection and try again.',
};

const FR: TextosSoporte = {
  titulo: 'Assistance {{app}}',
  intro:
    "Posez ici une question ou signalez une erreur de {{app}}. {{asistente}}, l'assistant de {{app}}, vous répondra d'abord ; si cela ne suffit pas, votre demande sera transmise à l'équipe d'assistance.",
  nuevaConsulta: 'Nouvelle demande',
  misConsultas: 'Mes demandes',
  listaEtiqueta: "Liste de vos demandes d'assistance",
  actualizar: 'Actualiser',
  cargando: 'Chargement…',
  listaVacia: "Vous n'avez encore envoyé aucune demande à l'équipe d'assistance.",
  errorLista: "Vos demandes n'ont pas pu être chargées. Vérifiez la connexion et cliquez sur « Actualiser ».",
  nuevaRespuesta: 'Nouvelle réponse',
  abiertaEl: 'Ouverte le {{fecha}}',
  actualizadaEl: 'Dernière activité : {{fecha}}',
  volver: 'Retour',
  cancelar: 'Annuler',
  reintentar: 'Réessayer',

  asunto: 'Objet',
  asuntoAyuda: 'Résumez le problème en une ligne (de 3 à 140 caractères).',
  categoria: 'Type de demande',
  mensaje: 'Votre demande',
  mensajeAyuda:
    "Expliquez-nous ce que vous essayiez de faire, ce qui s'est passé et, si un message d'erreur est apparu, ce qu'il indiquait. N'incluez aucune donnée de patient.",
  catError: "Erreur de l'application",
  catDuda: 'Question sur son utilisation',
  catSugerencia: 'Suggestion',
  catCuenta: 'Mon compte ou mon accès',
  catFacturacion: 'Facturation ou abonnement',
  catOtro: 'Autre',
  validacionAsunto: 'Saisissez un objet de 3 à 140 caractères.',
  validacionMensaje: 'Rédigez votre demande avant de continuer.',
  validacionRespuesta: 'Rédigez votre réponse avant de l’envoyer.',
  textoLargo: 'Le texte compte {{longitud}} caractères et le maximum est de {{max}}. Raccourcissez-le ou divisez-le en deux messages.',

  estadoAbierto: 'Ouverte',
  estadoEnCurso: 'En cours',
  estadoEsperandoUsuario: 'En attente de votre réponse',
  estadoResuelto: 'Résolue',
  estadoCerrado: 'Fermée',

  adjuntar: 'Joindre des captures',
  adjuntosEtiqueta: 'Fichiers joints',
  adjuntosAyuda:
    "Images PNG, JPEG, WEBP ou GIF, ou documents PDF ; jusqu'à 8 Mo chacun et 5 par message. Vous pouvez aussi coller une capture avec Ctrl+V.",
  quitarAdjunto: 'Retirer {{nombre}}',
  adjuntoTipo: '« {{nombre}} » ne peut pas être joint : seules les images PNG, JPEG, WEBP ou GIF et les documents PDF sont acceptés.',
  adjuntoTamano: '« {{nombre}} » pèse {{tamano}} et le maximum est de 8 Mo. Recadrez ou réduisez la capture avant de la joindre.',
  adjuntoVacio: '« {{nombre}} » est vide et ne peut pas être joint.',
  adjuntoDemasiados: "On ne peut joindre que 5 fichiers par message : « {{nombre}} » n'a pas été ajouté.",
  subiendo: 'Envoi de {{nombre}} : {{porcentaje}} %',
  errorSubida: "« {{nombre}} » n'a pas pu être envoyé. Vérifiez la connexion et cliquez de nouveau sur le bouton d'envoi.",
  abrirAdjunto: 'Ouvrir {{nombre}}',
  errorAdjunto: "« {{nombre}} » n'a pas pu être ouvert. Réessayez dans quelques secondes.",
  ventanaBloqueada: 'Le navigateur a bloqué la nouvelle fenêtre. Ouvrez la pièce jointe avec ce lien :',

  consultar: 'Demander',
  saluPensando: '{{asistente}} cherche la réponse dans le manuel de {{app}}…',
  saluTitulo: 'Réponse de {{asistente}}',
  saluPregunta: 'Cela a-t-il résolu votre question ?',
  meHaResuelto: "Oui, c'est résolu",
  noEnviarSoporte: "Non, envoyer à l'assistance",
  saluEscalar: "{{asistente}} estime que cela doit être examiné par l'équipe d'assistance.",
  saluTarde: "{{asistente}} met trop de temps à répondre. Vous pouvez envoyer votre demande directement à l'équipe d'assistance.",
  saluFallo: "{{asistente}} n'a pas pu répondre pour le moment. Vous pouvez envoyer votre demande directement à l'équipe d'assistance.",
  enviarSoporte: "Envoyer à l'assistance",
  volverAConsulta: 'Modifier ma demande',
  resueltoTitulo: "Nous sommes heureux que ce soit résolu",
  resueltoTexto: "Aucune demande n'a été ouverte. Si cela se reproduit, nous sommes là.",
  volverALista: 'Retour à mes demandes',

  enviadoTitulo: 'Demande envoyée : T-{{numero}}',
  enviadoTexto:
    "L'équipe d'assistance l'examinera et vous répondra ici, dans Assistance {{app}} ; vous recevrez aussi la réponse par e-mail.",
  verConsulta: 'Voir la demande',
  errorEnviar: "Votre demande n'a pas pu être envoyée. Votre texte est toujours là : cliquez de nouveau sur « Envoyer à l'assistance ».",

  conversacion: "Conversation avec l'équipe d'assistance",
  deTi: 'Vous',
  equipoSoporte: "Équipe d'assistance",
  responder: 'Répondre',
  respuestaPlaceholder: "Écrivez votre réponse à l'équipe d'assistance…",
  enviarRespuesta: 'Envoyer la réponse',
  errorResponder: "Votre réponse n'a pas pu être envoyée. Votre texte est toujours là : réessayez.",
  yaResuelto: "C'est résolu",
  errorCerrar: "La demande n'a pas pu être marquée comme résolue. Réessayez.",
  avisoResuelto: 'Cette demande est close. Si vous écrivez de nouveau, elle sera rouverte.',
  avisoEsperando: "L'équipe d'assistance attend votre réponse.",
  errorTicket: "La demande n'a pas pu être ouverte. Vérifiez la connexion et cliquez sur « Réessayer ».",

  errorSesion: 'Votre session a expiré. Reconnectez-vous à {{app}} et recommencez.',
  errorLimite: 'Vous avez envoyé beaucoup de demandes en peu de temps. Patientez un moment et réessayez.',
  errorPermiso: "Votre compte n'a pas accès à l'assistance de {{app}} depuis cette clinique.",
  errorConexion: "Pas de connexion avec le serveur. Vérifiez votre connexion Internet et réessayez.",
};

const DE: TextosSoporte = {
  titulo: '{{app}}-Support',
  intro:
    'Hier können Sie eine Frage stellen oder einen Fehler in {{app}} melden. Zuerst antwortet {{asistente}}, der Assistent von {{app}}; wenn das nicht hilft, geht Ihre Anfrage an das Support-Team.',
  nuevaConsulta: 'Neue Anfrage',
  misConsultas: 'Meine Anfragen',
  listaEtiqueta: 'Liste Ihrer Support-Anfragen',
  actualizar: 'Aktualisieren',
  cargando: 'Wird geladen…',
  listaVacia: 'Sie haben noch keine Anfrage an das Support-Team gesendet.',
  errorLista: 'Ihre Anfragen konnten nicht geladen werden. Prüfen Sie die Verbindung und klicken Sie auf „Aktualisieren“.',
  nuevaRespuesta: 'Neue Antwort',
  abiertaEl: 'Eröffnet am {{fecha}}',
  actualizadaEl: 'Letzte Aktivität: {{fecha}}',
  volver: 'Zurück',
  cancelar: 'Abbrechen',
  reintentar: 'Erneut versuchen',

  asunto: 'Betreff',
  asuntoAyuda: 'Fassen Sie das Problem in einer Zeile zusammen (3 bis 140 Zeichen).',
  categoria: 'Art der Anfrage',
  mensaje: 'Ihre Anfrage',
  mensajeAyuda:
    'Beschreiben Sie, was Sie tun wollten, was passiert ist und – falls eine Fehlermeldung erschien – was sie besagte. Geben Sie keine Patientendaten an.',
  catError: 'Fehler in der Anwendung',
  catDuda: 'Frage zur Bedienung',
  catSugerencia: 'Vorschlag',
  catCuenta: 'Mein Konto oder Zugang',
  catFacturacion: 'Abrechnung oder Abonnement',
  catOtro: 'Sonstiges',
  validacionAsunto: 'Geben Sie einen Betreff mit 3 bis 140 Zeichen ein.',
  validacionMensaje: 'Schreiben Sie Ihre Anfrage, bevor Sie fortfahren.',
  validacionRespuesta: 'Schreiben Sie Ihre Antwort, bevor Sie sie senden.',
  textoLargo: 'Der Text hat {{longitud}} Zeichen, erlaubt sind höchstens {{max}}. Kürzen Sie ihn oder teilen Sie ihn auf zwei Nachrichten auf.',

  estadoAbierto: 'Offen',
  estadoEnCurso: 'In Bearbeitung',
  estadoEsperandoUsuario: 'Wartet auf Ihre Antwort',
  estadoResuelto: 'Gelöst',
  estadoCerrado: 'Geschlossen',

  adjuntar: 'Screenshots anhängen',
  adjuntosEtiqueta: 'Angehängte Dateien',
  adjuntosAyuda:
    'PNG-, JPEG-, WEBP- oder GIF-Bilder oder PDF-Dokumente; bis zu 8 MB pro Datei und 5 pro Nachricht. Sie können einen Screenshot auch mit Strg+V einfügen.',
  quitarAdjunto: '{{nombre}} entfernen',
  adjuntoTipo: '„{{nombre}}“ kann nicht angehängt werden: Erlaubt sind nur PNG-, JPEG-, WEBP- oder GIF-Bilder und PDF-Dokumente.',
  adjuntoTamano: '„{{nombre}}“ ist {{tamano}} groß, erlaubt sind höchstens 8 MB. Schneiden Sie den Screenshot zu oder verkleinern Sie ihn.',
  adjuntoVacio: '„{{nombre}}“ ist leer und kann nicht angehängt werden.',
  adjuntoDemasiados: 'Pro Nachricht können nur 5 Dateien angehängt werden: „{{nombre}}“ wurde nicht hinzugefügt.',
  subiendo: '{{nombre}} wird hochgeladen: {{porcentaje}} %',
  errorSubida: '„{{nombre}}“ konnte nicht hochgeladen werden. Prüfen Sie die Verbindung und klicken Sie erneut auf Senden.',
  abrirAdjunto: '{{nombre}} öffnen',
  errorAdjunto: '„{{nombre}}“ konnte nicht geöffnet werden. Versuchen Sie es in einigen Sekunden erneut.',
  ventanaBloqueada: 'Der Browser hat das neue Fenster blockiert. Öffnen Sie den Anhang über diesen Link:',

  consultar: 'Fragen',
  saluPensando: '{{asistente}} sucht die Antwort im Handbuch von {{app}}…',
  saluTitulo: 'Antwort von {{asistente}}',
  saluPregunta: 'Hat das Ihre Frage gelöst?',
  meHaResuelto: 'Ja, das hat geholfen',
  noEnviarSoporte: 'Nein, an den Support senden',
  saluEscalar: '{{asistente}} ist der Meinung, dass sich das Support-Team das ansehen sollte.',
  saluTarde: '{{asistente}} braucht zu lange für die Antwort. Sie können Ihre Anfrage direkt an das Support-Team senden.',
  saluFallo: '{{asistente}} konnte gerade nicht antworten. Sie können Ihre Anfrage direkt an das Support-Team senden.',
  enviarSoporte: 'An den Support senden',
  volverAConsulta: 'Anfrage bearbeiten',
  resueltoTitulo: 'Schön, dass es gelöst ist',
  resueltoTexto: 'Es wurde keine Anfrage eröffnet. Wenn es wieder passiert, sind wir hier.',
  volverALista: 'Zurück zu meinen Anfragen',

  enviadoTitulo: 'Anfrage gesendet: T-{{numero}}',
  enviadoTexto:
    'Das Support-Team prüft sie und antwortet Ihnen hier im {{app}}-Support; die Antwort erhalten Sie auch per E-Mail.',
  verConsulta: 'Anfrage ansehen',
  errorEnviar: 'Ihre Anfrage konnte nicht gesendet werden. Ihr Text ist noch da: Klicken Sie erneut auf „An den Support senden“.',

  conversacion: 'Unterhaltung mit dem Support-Team',
  deTi: 'Sie',
  equipoSoporte: 'Support-Team',
  responder: 'Antworten',
  respuestaPlaceholder: 'Schreiben Sie Ihre Antwort an das Support-Team…',
  enviarRespuesta: 'Antwort senden',
  errorResponder: 'Ihre Antwort konnte nicht gesendet werden. Ihr Text ist noch da: Versuchen Sie es erneut.',
  yaResuelto: 'Ist gelöst',
  errorCerrar: 'Die Anfrage konnte nicht als gelöst markiert werden. Versuchen Sie es erneut.',
  avisoResuelto: 'Diese Anfrage ist abgeschlossen. Wenn Sie erneut schreiben, wird sie wieder geöffnet.',
  avisoEsperando: 'Das Support-Team wartet auf Ihre Antwort.',
  errorTicket: 'Die Anfrage konnte nicht geöffnet werden. Prüfen Sie die Verbindung und klicken Sie auf „Erneut versuchen“.',

  errorSesion: 'Ihre Sitzung ist abgelaufen. Melden Sie sich erneut bei {{app}} an und wiederholen Sie den Vorgang.',
  errorLimite: 'Sie haben in kurzer Zeit viele Anfragen gesendet. Warten Sie eine Weile und versuchen Sie es erneut.',
  errorPermiso: 'Ihr Konto hat von dieser Klinik aus keinen Zugang zum {{app}}-Support.',
  errorConexion: 'Keine Verbindung zum Server. Prüfen Sie Ihre Internetverbindung und versuchen Sie es erneut.',
};

const IT: TextosSoporte = {
  titulo: 'Assistenza {{app}}',
  intro:
    "Qui puoi fare una domanda o segnalare un errore di {{app}}. Prima ti risponderà {{asistente}}, l'assistente di {{app}}; se non basta, la richiesta passa al team di assistenza.",
  nuevaConsulta: 'Nuova richiesta',
  misConsultas: 'Le mie richieste',
  listaEtiqueta: 'Elenco delle tue richieste di assistenza',
  actualizar: 'Aggiorna',
  cargando: 'Caricamento…',
  listaVacia: 'Non hai ancora inviato nessuna richiesta al team di assistenza.',
  errorLista: 'Non è stato possibile caricare le tue richieste. Controlla la connessione e premi «Aggiorna».',
  nuevaRespuesta: 'Nuova risposta',
  abiertaEl: 'Aperta il {{fecha}}',
  actualizadaEl: 'Ultima attività: {{fecha}}',
  volver: 'Indietro',
  cancelar: 'Annulla',
  reintentar: 'Riprova',

  asunto: 'Oggetto',
  asuntoAyuda: 'Riassumi il problema in una riga (da 3 a 140 caratteri).',
  categoria: 'Tipo di richiesta',
  mensaje: 'La tua richiesta',
  mensajeAyuda:
    "Raccontaci cosa stavi cercando di fare, cosa è successo e, se è comparso un messaggio di errore, cosa diceva. Non inserire dati dei pazienti.",
  catError: "Errore dell'applicazione",
  catDuda: "Domanda sull'utilizzo",
  catSugerencia: 'Suggerimento',
  catCuenta: 'Il mio account o accesso',
  catFacturacion: 'Fatturazione o abbonamento',
  catOtro: 'Altro',
  validacionAsunto: "Scrivi un oggetto tra 3 e 140 caratteri.",
  validacionMensaje: 'Scrivi la tua richiesta prima di continuare.',
  validacionRespuesta: 'Scrivi la tua risposta prima di inviarla.',
  textoLargo: 'Il testo ha {{longitud}} caratteri e il massimo è {{max}}. Accorcialo o dividilo in due messaggi.',

  estadoAbierto: 'Aperta',
  estadoEnCurso: 'In lavorazione',
  estadoEsperandoUsuario: 'In attesa della tua risposta',
  estadoResuelto: 'Risolta',
  estadoCerrado: 'Chiusa',

  adjuntar: 'Allega schermate',
  adjuntosEtiqueta: 'File allegati',
  adjuntosAyuda:
    'Immagini PNG, JPEG, WEBP o GIF, oppure documenti PDF; fino a 8 MB ciascuno e 5 per messaggio. Puoi anche incollare una schermata con Ctrl+V.',
  quitarAdjunto: 'Rimuovi {{nombre}}',
  adjuntoTipo: '«{{nombre}}» non può essere allegato: sono ammesse solo immagini PNG, JPEG, WEBP o GIF e documenti PDF.',
  adjuntoTamano: '«{{nombre}}» pesa {{tamano}} e il massimo è 8 MB. Ritaglia o riduci la schermata prima di allegarla.',
  adjuntoVacio: '«{{nombre}}» è vuoto e non può essere allegato.',
  adjuntoDemasiados: 'Si possono allegare solo 5 file per messaggio: «{{nombre}}» non è stato aggiunto.',
  subiendo: 'Caricamento di {{nombre}}: {{porcentaje}} %',
  errorSubida: 'Non è stato possibile caricare «{{nombre}}». Controlla la connessione e premi di nuovo il pulsante di invio.',
  abrirAdjunto: 'Apri {{nombre}}',
  errorAdjunto: 'Non è stato possibile aprire «{{nombre}}». Riprova tra qualche secondo.',
  ventanaBloqueada: 'Il browser ha bloccato la nuova finestra. Apri l’allegato da questo link:',

  consultar: 'Chiedi',
  saluPensando: '{{asistente}} sta cercando la risposta nel manuale di {{app}}…',
  saluTitulo: 'Risposta di {{asistente}}',
  saluPregunta: 'Ha risolto il tuo dubbio?',
  meHaResuelto: 'Sì, è risolto',
  noEnviarSoporte: "No, invia all'assistenza",
  saluEscalar: '{{asistente}} ritiene che questo debba essere esaminato dal team di assistenza.',
  saluTarde: '{{asistente}} sta impiegando troppo tempo a rispondere. Puoi inviare la richiesta direttamente al team di assistenza.',
  saluFallo: '{{asistente}} non è riuscito a rispondere in questo momento. Puoi inviare la richiesta direttamente al team di assistenza.',
  enviarSoporte: "Invia all'assistenza",
  volverAConsulta: 'Modifica la richiesta',
  resueltoTitulo: 'Siamo contenti che sia risolto',
  resueltoTexto: 'Non è stata aperta nessuna richiesta. Se dovesse succedere di nuovo, siamo qui.',
  volverALista: 'Torna alle mie richieste',

  enviadoTitulo: 'Richiesta inviata: T-{{numero}}',
  enviadoTexto:
    "Il team di assistenza la esaminerà e ti risponderà qui, in Assistenza {{app}}; riceverai la risposta anche per e-mail.",
  verConsulta: 'Vedi la richiesta',
  errorEnviar: "Non è stato possibile inviare la richiesta. Il tuo testo è ancora qui: premi di nuovo «Invia all'assistenza».",

  conversacion: 'Conversazione con il team di assistenza',
  deTi: 'Tu',
  equipoSoporte: 'Team di assistenza',
  responder: 'Rispondi',
  respuestaPlaceholder: 'Scrivi la tua risposta al team di assistenza…',
  enviarRespuesta: 'Invia risposta',
  errorResponder: 'Non è stato possibile inviare la tua risposta. Il tuo testo è ancora qui: riprova.',
  yaResuelto: 'È risolto',
  errorCerrar: 'Non è stato possibile segnare la richiesta come risolta. Riprova.',
  avisoResuelto: 'Questa richiesta è chiusa. Se scrivi di nuovo, verrà riaperta.',
  avisoEsperando: 'Il team di assistenza è in attesa della tua risposta.',
  errorTicket: 'Non è stato possibile aprire la richiesta. Controlla la connessione e premi «Riprova».',

  errorSesion: 'La tua sessione è scaduta. Accedi di nuovo a {{app}} e ripeti l’operazione.',
  errorLimite: 'Hai inviato molte richieste in poco tempo. Attendi un po’ e riprova.',
  errorPermiso: "Il tuo account non ha accesso all'assistenza di {{app}} da questa clinica.",
  errorConexion: 'Nessuna connessione con il server. Controlla Internet e riprova.',
};

export const TEXTOS_SOPORTE: Record<IdiomaSoporte, TextosSoporte> = { es: ES, en: EN, fr: FR, de: DE, it: IT };

/** Idioma admitido a partir de un código cualquiera (`en-GB` → `en`); por defecto, castellano. */
export function idiomaSoporte(idioma: string | null | undefined): IdiomaSoporte {
  const base = String(idioma || '').toLowerCase().split(/[-_]/)[0];
  return (base in TEXTOS_SOPORTE ? base : 'es') as IdiomaSoporte;
}

export function textosSoporte(idioma: string | null | undefined): TextosSoporte {
  return TEXTOS_SOPORTE[idiomaSoporte(idioma)];
}

/** Sustituye `{{clave}}`. Un marcador sin valor se queda tal cual (se ve en pruebas). */
export function formatearTexto(plantilla: string, valores: Record<string, string | number> = {}): string {
  return plantilla.replace(/\{\{(\w+)\}\}/g, (todo, k: string) => (k in valores ? String(valores[k]) : todo));
}

const CLAVE_ESTADO: Record<EstadoTicket, keyof TextosSoporte> = {
  abierto: 'estadoAbierto',
  en_curso: 'estadoEnCurso',
  esperando_usuario: 'estadoEsperandoUsuario',
  resuelto: 'estadoResuelto',
  cerrado: 'estadoCerrado',
};

const CLAVE_CATEGORIA: Record<CategoriaTicket, keyof TextosSoporte> = {
  error: 'catError',
  duda: 'catDuda',
  sugerencia: 'catSugerencia',
  cuenta: 'catCuenta',
  facturacion: 'catFacturacion',
  otro: 'catOtro',
};

export function etiquetaEstado(t: TextosSoporte, estado: EstadoTicket): string {
  const k = CLAVE_ESTADO[estado];
  return k ? t[k] : String(estado);
}

export function etiquetaCategoria(t: TextosSoporte, categoria: CategoriaTicket): string {
  const k = CLAVE_CATEGORIA[categoria];
  return k ? t[k] : String(categoria);
}

/** Color de Mantine de cada estado (el mismo en las tres apps). */
export const COLOR_ESTADO: Record<EstadoTicket, string> = {
  abierto: 'blue',
  en_curso: 'indigo',
  esperando_usuario: 'orange',
  resuelto: 'green',
  cerrado: 'gray',
};

/** «8,3 MB», «512 KB» en el formato del idioma. */
export function formatearBytes(bytes: number, idioma: string | null | undefined): string {
  const loc = idiomaSoporte(idioma);
  const nf = (n: number) => new Intl.NumberFormat(loc, { maximumFractionDigits: 1 }).format(n);
  if (bytes >= 1024 * 1024) return `${nf(bytes / (1024 * 1024))} MB`;
  if (bytes >= 1024) return `${nf(bytes / 1024)} KB`;
  return `${bytes} B`;
}

/** Mensaje para un adjunto rechazado. */
export function mensajeAdjuntoNoValido(
  t: TextosSoporte,
  motivo: MotivoAdjuntoNoValido,
  archivo: { name?: string; size: number },
  idioma?: string | null,
): string {
  const nombre = archivo.name || 'adjunto';
  const plantilla =
    motivo === 'tipo' ? t.adjuntoTipo : motivo === 'tamano' ? t.adjuntoTamano : motivo === 'vacio' ? t.adjuntoVacio : t.adjuntoDemasiados;
  return formatearTexto(plantilla, { nombre, tamano: formatearBytes(archivo.size, idioma) });
}

/**
 * Mensaje para el usuario a partir del error de una callable. Los códigos de
 * Firebase (`functions/unauthenticated`…) tienen su texto; lo demás, el texto
 * por defecto de la acción (que dice qué hacer).
 */
export function mensajeDeErrorSoporte(t: TextosSoporte, error: unknown, porDefecto: string, app: string): string {
  const codigo = String((error as { code?: unknown })?.code ?? '').replace(/^functions\//, '');
  const plantilla =
    codigo === 'unauthenticated'
      ? t.errorSesion
      : codigo === 'resource-exhausted'
        ? t.errorLimite
        : codigo === 'permission-denied'
          ? t.errorPermiso
          : codigo === 'unavailable'
            ? t.errorConexion
            : porDefecto;
  return formatearTexto(plantilla, { app });
}
