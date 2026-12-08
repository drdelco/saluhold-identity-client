// CentroSoporte.tsx — la pantalla «Soporte» de SaluFile, SaluFirst, SaluFact y
// Factronia. La misma en las cuatro: lo que cambia (la app, cómo se llama a
// Identity, el helperbot) entra por props.
//
// Vistas:
//   - Lista de mis consultas (T-n, asunto, estado, «Nueva respuesta»).
//   - Nueva consulta: asunto, tipo, texto y capturas → «Consultar» → contesta
//     Salu (tope 25 s) → «Me ha resuelto» (solo suma al contador) o «No,
//     enviar a soporte» (abre el ticket con lo que contestó Salu). Si Salu
//     falla, tarda o pide escalar, se dice y se ofrece enviar directamente.
//   - Hilo de una consulta: mensajes, adjuntos, responder, «Ya está resuelto».
//
// Ningún texto entra como HTML: la respuesta de Salu y las del equipo se
// pintan con el formato mínimo de `formato.ts` (negrita y listas).

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ClipboardEvent as EventoPegar } from 'react';
import {
  ActionIcon,
  Alert,
  Anchor,
  Badge,
  Box,
  Button,
  Group,
  Image,
  Loader,
  NativeSelect,
  Paper,
  Progress,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Textarea,
  Title,
  UnstyledButton,
} from '@mantine/core';
import {
  ArrowLeft,
  Bot,
  CircleCheck,
  FileText,
  LifeBuoy,
  MessageSquare,
  Paperclip,
  Plus,
  RefreshCw,
  Send,
  TriangleAlert,
  X,
} from 'lucide-react';
import {
  crearApiSoporte,
  subirAdjunto,
  validarAdjuntos,
  MAX_ADJUNTOS_SOPORTE,
  TIPOS_ADJUNTO_SOPORTE,
  tipoDeAdjunto,
  type ApiSoporte,
  type LlamarCallable,
  type SubirArchivo,
} from './api';
import {
  CATEGORIAS_TICKET,
  ESTADOS_ACTIVOS,
  LIMITES_SOPORTE,
  NOMBRE_APP_SOPORTE,
  type AdjuntoSubido,
  type AdjuntoVista,
  type AppSoporte,
  type CategoriaTicket,
  type ContextoTecnico,
  type MensajeVista,
  type RespuestaSalu,
  type TicketResumen,
  type TicketVista,
} from './tipos';
import {
  COLOR_ESTADO,
  etiquetaCategoria,
  etiquetaEstado,
  formatearTexto,
  idiomaSoporte,
  mensajeAdjuntoNoValido,
  mensajeDeErrorSoporte,
  textosSoporte,
  type TextosSoporte,
} from './textos';
import { bloquesDeTexto, type Segmento } from './formato';

export interface CentroSoporteProps {
  app: AppSoporte;
  /** Clínica de la sesión (la comprueba Identity). `null` si la app no tiene. */
  clinicaId: string | null;
  /** es, en, fr, de o it (cualquier otro, castellano). */
  idioma?: string;
  /** Llama a una callable de Identity y devuelve `data`. */
  llamar: LlamarCallable;
  /** El helperbot de la app, con su manual. */
  preguntarASalu: (texto: string) => Promise<RespuestaSalu>;
  /** Contexto técnico en el momento de enviar (`contextoTecnico({...})`). */
  contexto: () => ContextoTecnico;
  /** PUT a la URL firmada. Por defecto, XMLHttpRequest con progreso. */
  subirArchivo?: SubirArchivo;
  /** Abre directamente esta consulta (enlace del correo, aviso). */
  ticketInicial?: string | null;
  /**
   * Abre «Nueva consulta» con esto ya escrito (p. ej. lo que no supo contestar
   * Salu en el chat). Cambiar el objeto vuelve a abrirla.
   */
  borradorInicial?: BorradorSoporte | null;
  /** Cuántas consultas tienen respuesta sin leer, para el número del menú. */
  alCambiarSinLeer?: (n: number) => void;
  /** Nombre para los textos (por defecto el comercial de `app`). */
  nombreApp?: string;
  /** Nombre del asistente que contesta antes (por defecto «Salu»; en SaluFirst, «Primi»). */
  nombreAsistente?: string;
}

/** Lo que espera la pantalla a Salu antes de ofrecer enviar directamente. */
export const TOPE_SALU_MS = 25_000;

/** Lo que llega escrito a «Nueva consulta». */
export interface BorradorSoporte {
  asunto?: string;
  mensaje?: string;
}

type Vista = { tipo: 'lista' } | { tipo: 'nueva'; borrador?: BorradorSoporte | null } | { tipo: 'ticket'; id: string };

function vistaInicial(ticket: string | null | undefined, borrador: BorradorSoporte | null | undefined): Vista {
  if (ticket) return { tipo: 'ticket', id: ticket };
  if (borrador && (borrador.asunto || borrador.mensaje)) return { tipo: 'nueva', borrador };
  return { tipo: 'lista' };
}

type Formatear = (plantilla: string, valores?: Record<string, string | number>) => string;

function nuevoId(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  return c?.randomUUID ? c.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function fechaLegible(iso: string | null | undefined, idioma: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(idioma, { dateStyle: 'short', timeStyle: 'short' }).format(d);
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

/** Guarda siempre la última versión de una prop sin que cambie la identidad de los callbacks. */
function useUltimo<T>(valor: T) {
  const ref = useRef(valor);
  ref.current = valor;
  return ref;
}

// ─── Texto con formato mínimo ──────────────────────────────────────────────

function Linea({ segmentos }: { segmentos: Segmento[] }) {
  return (
    <>
      {segmentos.map((s, i) => (s.negrita ? <strong key={i}>{s.texto}</strong> : <span key={i}>{s.texto}</span>))}
    </>
  );
}

function TextoConFormato({ texto }: { texto: string }) {
  const bloques = useMemo(() => bloquesDeTexto(texto), [texto]);
  return (
    <Stack gap={6}>
      {bloques.map((b, i) =>
        b.tipo === 'parrafo' ? (
          <Text key={i} size="sm" style={{ overflowWrap: 'anywhere' }}>
            {b.lineas.map((l, j) => (
              <span key={j}>
                {j > 0 && <br />}
                <Linea segmentos={l} />
              </span>
            ))}
          </Text>
        ) : (
          <Box
            key={i}
            component={b.ordenada ? 'ol' : 'ul'}
            style={{ margin: 0, paddingInlineStart: 22, fontSize: 'var(--mantine-font-size-sm)', overflowWrap: 'anywhere' }}
          >
            {b.elementos.map((el, j) => (
              <li key={j}>
                <Linea segmentos={el} />
              </li>
            ))}
          </Box>
        ),
      )}
    </Stack>
  );
}

// ─── Adjuntos locales (antes de subir) ────────────────────────────────────────

interface ArchivoLocal {
  id: string;
  archivo: File;
  vista: string | null;
  progreso: number | null;
  subido: AdjuntoSubido | null;
}

function useAdjuntosLocales(t: TextosSoporte, idioma: string) {
  const [archivos, setArchivos] = useState<ArchivoLocal[]>([]);
  const [avisos, setAvisos] = useState<string[]>([]);
  const ref = useRef<ArchivoLocal[]>([]);

  const poner = useCallback((n: ArchivoLocal[]) => {
    ref.current = n;
    setArchivos(n);
  }, []);

  const anadir = useCallback(
    (lista: File[]) => {
      if (!lista.length) return;
      const { validos, rechazados } = validarAdjuntos(lista, ref.current.length);
      setAvisos(rechazados.map((r) => mensajeAdjuntoNoValido(t, r.motivo, r.archivo, idioma)));
      if (!validos.length) return;
      const nuevos = validos.map((archivo) => ({
        id: nuevoId(),
        archivo,
        vista:
          tipoDeAdjunto(archivo.name, archivo.type)?.startsWith('image/') && typeof URL.createObjectURL === 'function'
            ? URL.createObjectURL(archivo)
            : null,
        progreso: null,
        subido: null,
      }));
      poner([...ref.current, ...nuevos]);
    },
    [poner, t, idioma],
  );

  const quitar = useCallback(
    (id: string) => {
      const a = ref.current.find((x) => x.id === id);
      if (a?.vista) URL.revokeObjectURL(a.vista);
      poner(ref.current.filter((x) => x.id !== id));
      setAvisos([]);
    },
    [poner],
  );

  const vaciar = useCallback(() => {
    for (const a of ref.current) if (a.vista) URL.revokeObjectURL(a.vista);
    poner([]);
    setAvisos([]);
  }, [poner]);

  const cambiar = useCallback(
    (id: string, cambio: Partial<ArchivoLocal>) => poner(ref.current.map((x) => (x.id === id ? { ...x, ...cambio } : x))),
    [poner],
  );

  /** Sube los que falten (los ya subidos no se repiten al reintentar). Lanza `{nombre}` si uno falla. */
  const subirTodos = useCallback(
    async (api: ApiSoporte, subir: SubirArchivo | undefined): Promise<AdjuntoSubido[]> => {
      const salida: AdjuntoSubido[] = [];
      for (const a of ref.current) {
        if (a.subido) {
          salida.push(a.subido);
          continue;
        }
        try {
          cambiar(a.id, { progreso: 0 });
          const s = await subirAdjunto(api, a.archivo, { subir, onProgreso: (p) => cambiar(a.id, { progreso: p }) });
          cambiar(a.id, { subido: s, progreso: 1 });
          salida.push(s);
        } catch (e) {
          cambiar(a.id, { progreso: null });
          throw Object.assign(new Error('subida'), { nombre: a.archivo.name, causa: e });
        }
      }
      return salida;
    },
    [cambiar],
  );

  /** Ctrl+V con una captura: se añade como adjunto (si lo pegado es texto, no se toca). */
  const alPegar = useCallback(
    (e: EventoPegar<HTMLElement>) => {
      const items = Array.from(e.clipboardData?.items ?? []);
      if (items.some((i) => i.kind === 'string' && i.type === 'text/plain')) return;
      const imagenes = items
        .filter((i) => i.kind === 'file' && i.type.startsWith('image/'))
        .map((i) => i.getAsFile())
        .filter((f): f is File => !!f);
      if (!imagenes.length) return;
      e.preventDefault();
      const marca = new Date().toISOString().slice(11, 19).replace(/:/g, '');
      anadir(
        imagenes.map((f, i) => {
          const ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
          return new File([f], `captura-${marca}${imagenes.length > 1 ? `-${i + 1}` : ''}.${ext}`, { type: f.type });
        }),
      );
    },
    [anadir],
  );

  useEffect(
    () => () => {
      for (const a of ref.current) if (a.vista) URL.revokeObjectURL(a.vista);
    },
    [],
  );

  return { archivos, avisos, anadir, quitar, vaciar, subirTodos, alPegar };
}

type AdjuntosLocales = ReturnType<typeof useAdjuntosLocales>;

function SelectorAdjuntos({
  adjuntos,
  t,
  f,
  deshabilitado,
}: {
  adjuntos: AdjuntosLocales;
  t: TextosSoporte;
  f: Formatear;
  deshabilitado: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const lleno = adjuntos.archivos.length >= MAX_ADJUNTOS_SOPORTE;
  const alElegir = (e: ChangeEvent<HTMLInputElement>) => {
    adjuntos.anadir(Array.from(e.currentTarget.files ?? []));
    e.currentTarget.value = '';
  };
  return (
    <Stack gap="xs">
      <Group gap="sm" wrap="wrap" align="center">
        <Button
          variant="default"
          size="xs"
          leftSection={<Paperclip size={14} aria-hidden />}
          onClick={() => input.current?.click()}
          disabled={deshabilitado || lleno}
        >
          {t.adjuntar}
        </Button>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          accept={[...TIPOS_ADJUNTO_SOPORTE, '.png', '.jpg', '.jpeg', '.webp', '.gif', '.pdf'].join(',')}
          onChange={alElegir}
          aria-label={t.adjuntar}
        />
        <Text size="xs" c="dimmed" style={{ flex: '1 1 240px' }}>
          {t.adjuntosAyuda}
        </Text>
      </Group>
      {adjuntos.avisos.map((a, i) => (
        <Alert key={i} color="orange" variant="light" icon={<TriangleAlert size={16} aria-hidden />} py={6}>
          <Text size="xs">{a}</Text>
        </Alert>
      ))}
      {adjuntos.archivos.length > 0 && (
        <SimpleGrid cols={{ base: 2, xs: 3, sm: 5 }} spacing="xs" aria-label={t.adjuntosEtiqueta} role="list">
          {adjuntos.archivos.map((a) => (
            <Paper key={a.id} withBorder p={4} radius="sm" pos="relative" role="listitem">
              {a.vista ? (
                <Image src={a.vista} alt={a.archivo.name} h={72} fit="contain" radius="xs" />
              ) : (
                <Stack h={72} align="center" justify="center" gap={2}>
                  <FileText size={28} aria-hidden />
                </Stack>
              )}
              <Text size="xs" truncate title={a.archivo.name} mt={2}>
                {a.archivo.name}
              </Text>
              {a.progreso !== null && a.progreso < 1 && (
                <Progress
                  value={Math.round(a.progreso * 100)}
                  size="xs"
                  mt={2}
                  aria-label={f(t.subiendo, { nombre: a.archivo.name, porcentaje: Math.round(a.progreso * 100) })}
                />
              )}
              <ActionIcon
                size="sm"
                variant="filled"
                color="gray"
                radius="xl"
                pos="absolute"
                top={2}
                right={2}
                onClick={() => adjuntos.quitar(a.id)}
                disabled={deshabilitado}
                aria-label={f(t.quitarAdjunto, { nombre: a.archivo.name })}
              >
                <X size={12} aria-hidden />
              </ActionIcon>
            </Paper>
          ))}
        </SimpleGrid>
      )}
    </Stack>
  );
}

// ─── Lista de mis consultas ──────────────────────────────────────────────────

function ListaTickets({
  tickets,
  cargando,
  error,
  t,
  f,
  idioma,
  onAbrir,
}: {
  tickets: TicketResumen[] | null;
  cargando: boolean;
  error: string | null;
  t: TextosSoporte;
  f: Formatear;
  idioma: string;
  onAbrir: (id: string) => void;
}) {
  if (error) {
    return (
      <Alert color="red" variant="light" icon={<TriangleAlert size={16} aria-hidden />}>
        {error}
      </Alert>
    );
  }
  if (!tickets) {
    return (
      <Group gap="xs" c="dimmed" aria-live="polite">
        <Loader size="xs" />
        <Text size="sm">{t.cargando}</Text>
      </Group>
    );
  }
  if (!tickets.length) {
    return (
      <Text size="sm" c="dimmed">
        {t.listaVacia}
      </Text>
    );
  }
  return (
    <Stack gap="xs" role="list" aria-label={t.listaEtiqueta} aria-busy={cargando}>
      {tickets.map((tk) => (
        <Box key={tk.id} role="listitem">
          <UnstyledButton onClick={() => onAbrir(tk.id)} w="100%" aria-label={`T-${tk.numero} ${tk.asunto}`}>
            <Paper withBorder p="sm" radius="md" style={tk.sinLeerUsuario ? { borderColor: 'var(--mantine-color-red-5)' } : undefined}>
              <Group justify="space-between" align="flex-start" gap="xs" wrap="wrap">
                <Text fw={600} size="sm" style={{ flex: '1 1 220px', overflowWrap: 'anywhere' }}>
                  <Text span c="dimmed" fw={600} size="sm">
                    T-{tk.numero}
                  </Text>{' '}
                  {tk.asunto}
                </Text>
                <Group gap={6} wrap="wrap">
                  {tk.sinLeerUsuario && (
                    <Badge color="red" variant="filled" size="sm">
                      {t.nuevaRespuesta}
                    </Badge>
                  )}
                  <Badge color={COLOR_ESTADO[tk.estado] ?? 'gray'} variant="light" size="sm">
                    {etiquetaEstado(t, tk.estado)}
                  </Badge>
                </Group>
              </Group>
              {tk.ultimoMensaje?.texto && (
                <Text size="xs" c="dimmed" lineClamp={2} mt={4}>
                  {tk.ultimoMensaje.texto}
                </Text>
              )}
              <Text size="xs" c="dimmed" mt={4}>
                {etiquetaCategoria(t, tk.categoria)}
                {tk.actualizadoAt ? ` · ${f(t.actualizadaEl, { fecha: fechaLegible(tk.actualizadoAt, idioma) })}` : ''}
              </Text>
            </Paper>
          </UnstyledButton>
        </Box>
      ))}
    </Stack>
  );
}

// ─── Nueva consulta (con el paso de Salu) ─────────────────────────────────────

type PasoNueva = 'formulario' | 'salu' | 'resuelto' | 'enviado';
type EstadoSalu = 'pensando' | 'respuesta' | 'tarde' | 'fallo';

function NuevaConsulta({
  api,
  app,
  clinicaId,
  t,
  f,
  idioma,
  nombre,
  preguntar,
  contexto,
  subir,
  onVolver,
  onVerTicket,
  onCreado,
  borrador,
}: {
  borrador?: BorradorSoporte | null;
  api: ApiSoporte;
  app: AppSoporte;
  clinicaId: string | null;
  t: TextosSoporte;
  f: Formatear;
  idioma: string;
  nombre: string;
  preguntar: { current: (texto: string) => Promise<RespuestaSalu> };
  contexto: { current: () => ContextoTecnico };
  subir: { current: SubirArchivo | undefined };
  onVolver: () => void;
  onVerTicket: (id: string) => void;
  onCreado: () => void;
}) {
  const [asunto, setAsunto] = useState(() => (borrador?.asunto || '').slice(0, 140));
  const [categoria, setCategoria] = useState<CategoriaTicket>('duda');
  const [mensaje, setMensaje] = useState(() => borrador?.mensaje || '');
  const [errorAsunto, setErrorAsunto] = useState<string | null>(null);
  const [errorMensaje, setErrorMensaje] = useState<string | null>(null);
  const [paso, setPaso] = useState<PasoNueva>('formulario');
  const [estadoSalu, setEstadoSalu] = useState<EstadoSalu>('pensando');
  const [respuesta, setRespuesta] = useState<RespuestaSalu | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [marcandoResuelto, setMarcandoResuelto] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [creado, setCreado] = useState<{ ticketId: string; numero: number } | null>(null);
  const adjuntos = useAdjuntosLocales(t, idioma);
  const turno = useRef(0);
  const pregunta = useRef<{ texto: string; at: string }>({ texto: '', at: '' });
  const contado = useRef(false);

  useEffect(() => () => {
    turno.current++;
  }, []);

  const consultar = async () => {
    const a = asunto.trim();
    const m = mensaje.trim();
    const eA = a.length < LIMITES_SOPORTE.asuntoMin || a.length > LIMITES_SOPORTE.asuntoMax ? t.validacionAsunto : null;
    const eM = !m
      ? t.validacionMensaje
      : m.length > LIMITES_SOPORTE.mensajeMax
        ? f(t.textoLargo, { longitud: m.length, max: LIMITES_SOPORTE.mensajeMax })
        : null;
    setErrorAsunto(eA);
    setErrorMensaje(eM);
    if (eA || eM) return;

    const mio = ++turno.current;
    contado.current = false;
    pregunta.current = { texto: `${a}\n\n${m}`, at: new Date().toISOString() };
    setRespuesta(null);
    setErrorEnvio(null);
    setEstadoSalu('pensando');
    setPaso('salu');
    const reloj = setTimeout(() => {
      if (turno.current === mio) setEstadoSalu((e) => (e === 'pensando' ? 'tarde' : e));
    }, TOPE_SALU_MS);
    try {
      const r = await preguntar.current(pregunta.current.texto);
      if (turno.current !== mio) return;
      if (r && typeof r.texto === 'string' && r.texto.trim()) {
        setRespuesta({ texto: r.texto.trim(), escalar: !!r.escalar });
        setEstadoSalu('respuesta');
      } else {
        setEstadoSalu('fallo');
      }
    } catch {
      if (turno.current === mio) setEstadoSalu('fallo');
    } finally {
      clearTimeout(reloj);
    }
  };

  const volverAlFormulario = () => {
    turno.current++;
    setPaso('formulario');
    setErrorEnvio(null);
  };

  const meHaResuelto = async () => {
    setMarcandoResuelto(true);
    try {
      await api.salu(app, true);
    } catch {
      // El contador no debe impedir cerrar: lo importante es que está resuelto.
    } finally {
      setMarcandoResuelto(false);
    }
    turno.current++;
    adjuntos.vaciar();
    setPaso('resuelto');
  };

  const enviarASoporte = async () => {
    setEnviando(true);
    setErrorEnvio(null);
    if (respuesta && !contado.current) {
      contado.current = true;
      api.salu(app, false).catch(() => {
        contado.current = false;
      });
    }
    let subidos: AdjuntoSubido[];
    try {
      subidos = await adjuntos.subirTodos(api, subir.current);
    } catch (e) {
      setErrorEnvio(f(t.errorSubida, { nombre: String((e as { nombre?: string }).nombre ?? '') }));
      setEnviando(false);
      return;
    }
    let ctx: ContextoTecnico | null = null;
    try {
      ctx = contexto.current();
    } catch {
      ctx = null;
    }
    try {
      const r = await api.crear({
        app,
        clinicaId: clinicaId ?? null,
        asunto: asunto.trim(),
        categoria,
        mensaje: mensaje.trim(),
        adjuntos: subidos,
        contexto: ctx,
        salu: respuesta ? { pregunta: pregunta.current.texto, respuesta: respuesta.texto, at: pregunta.current.at } : null,
      });
      turno.current++;
      setCreado({ ticketId: r.ticketId, numero: r.numero });
      adjuntos.vaciar();
      setPaso('enviado');
      onCreado();
    } catch (e) {
      setErrorEnvio(mensajeDeErrorSoporte(t, e, t.errorEnviar, nombre));
    } finally {
      setEnviando(false);
    }
  };

  const cabecera = (
    <Group gap="xs">
      <Button variant="subtle" size="xs" leftSection={<ArrowLeft size={14} aria-hidden />} onClick={onVolver} disabled={enviando}>
        {t.volverALista}
      </Button>
    </Group>
  );

  if (paso === 'resuelto') {
    return (
      <Stack gap="md">
        <Alert color="green" variant="light" icon={<CircleCheck size={18} aria-hidden />} title={t.resueltoTitulo}>
          {t.resueltoTexto}
        </Alert>
        <Group>
          <Button variant="default" leftSection={<ArrowLeft size={14} aria-hidden />} onClick={onVolver}>
            {t.volverALista}
          </Button>
        </Group>
      </Stack>
    );
  }

  if (paso === 'enviado' && creado) {
    return (
      <Stack gap="md">
        <Alert
          color="green"
          variant="light"
          icon={<CircleCheck size={18} aria-hidden />}
          title={f(t.enviadoTitulo, { numero: creado.numero })}
          role="status"
        >
          {f(t.enviadoTexto)}
        </Alert>
        <Group gap="sm" wrap="wrap">
          <Button leftSection={<MessageSquare size={14} aria-hidden />} onClick={() => onVerTicket(creado.ticketId)}>
            {t.verConsulta}
          </Button>
          <Button variant="default" leftSection={<ArrowLeft size={14} aria-hidden />} onClick={onVolver}>
            {t.volverALista}
          </Button>
        </Group>
      </Stack>
    );
  }

  if (paso === 'salu') {
    const puedeEnviar = estadoSalu !== 'pensando';
    return (
      <Stack gap="md">
        {cabecera}
        <Paper withBorder p="md" radius="md">
          <Stack gap="sm">
            <Group gap="xs">
              <Bot size={18} aria-hidden />
              <Text fw={600}>{t.saluTitulo}</Text>
            </Group>
            <Box aria-live="polite">
              {(estadoSalu === 'pensando' || (estadoSalu === 'tarde' && !respuesta)) && (
                <Group gap="xs" c="dimmed">
                  <Loader size="xs" />
                  <Text size="sm">{f(t.saluPensando)}</Text>
                </Group>
              )}
              {estadoSalu === 'respuesta' && respuesta && <TextoConFormato texto={respuesta.texto} />}
            </Box>
            {estadoSalu === 'tarde' && (
              <Alert color="orange" variant="light" icon={<TriangleAlert size={16} aria-hidden />}>
                {t.saluTarde}
              </Alert>
            )}
            {estadoSalu === 'fallo' && (
              <Alert color="orange" variant="light" icon={<TriangleAlert size={16} aria-hidden />}>
                {t.saluFallo}
              </Alert>
            )}
            {estadoSalu === 'respuesta' && respuesta?.escalar && (
              <Alert color="blue" variant="light" icon={<LifeBuoy size={16} aria-hidden />}>
                {t.saluEscalar}
              </Alert>
            )}
          </Stack>
        </Paper>
        {errorEnvio && (
          <Alert color="red" variant="light" icon={<TriangleAlert size={16} aria-hidden />} role="alert">
            {errorEnvio}
          </Alert>
        )}
        {estadoSalu === 'respuesta' && respuesta && !respuesta.escalar && <Text fw={500}>{t.saluPregunta}</Text>}
        <Group gap="sm" wrap="wrap">
          {estadoSalu === 'respuesta' && respuesta && !respuesta.escalar && (
            <Button
              color="green"
              leftSection={<CircleCheck size={14} aria-hidden />}
              onClick={meHaResuelto}
              loading={marcandoResuelto}
              disabled={enviando}
            >
              {t.meHaResuelto}
            </Button>
          )}
          {puedeEnviar && (
            <Button
              variant={estadoSalu === 'respuesta' && respuesta && !respuesta.escalar ? 'default' : 'filled'}
              leftSection={<Send size={14} aria-hidden />}
              onClick={enviarASoporte}
              loading={enviando}
              disabled={marcandoResuelto}
            >
              {estadoSalu === 'respuesta' && respuesta && !respuesta.escalar ? t.noEnviarSoporte : t.enviarSoporte}
            </Button>
          )}
          <Button variant="subtle" onClick={volverAlFormulario} disabled={enviando || marcandoResuelto}>
            {t.volverAConsulta}
          </Button>
        </Group>
      </Stack>
    );
  }

  return (
    <Stack gap="md">
      {cabecera}
      <Title order={4}>{t.nuevaConsulta}</Title>
      <Stack gap="sm" onPaste={adjuntos.alPegar}>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
          <TextInput
            label={t.asunto}
            description={t.asuntoAyuda}
            value={asunto}
            onChange={(e) => setAsunto(e.currentTarget.value)}
            maxLength={LIMITES_SOPORTE.asuntoMax}
            error={errorAsunto}
            required
          />
          <NativeSelect
            label={t.categoria}
            value={categoria}
            onChange={(e) => setCategoria(e.currentTarget.value as CategoriaTicket)}
            data={CATEGORIAS_TICKET.map((c) => ({ value: c, label: etiquetaCategoria(t, c) }))}
          />
        </SimpleGrid>
        <Textarea
          label={t.mensaje}
          description={t.mensajeAyuda}
          value={mensaje}
          onChange={(e) => setMensaje(e.currentTarget.value)}
          autosize
          minRows={5}
          maxRows={16}
          error={errorMensaje}
          required
        />
        <SelectorAdjuntos adjuntos={adjuntos} t={t} f={f} deshabilitado={false} />
      </Stack>
      <Group gap="sm" wrap="wrap">
        <Button leftSection={<Bot size={14} aria-hidden />} onClick={consultar}>
          {t.consultar}
        </Button>
        <Button variant="subtle" onClick={onVolver}>
          {t.cancelar}
        </Button>
      </Group>
    </Stack>
  );
}

// ─── Hilo de una consulta ────────────────────────────────────────────────────

function Burbuja({
  m,
  t,
  idioma,
  abriendo,
  onAbrirAdjunto,
}: {
  m: MensajeVista;
  t: TextosSoporte;
  idioma: string;
  abriendo: string | null;
  onAbrirAdjunto: (m: MensajeVista, a: AdjuntoVista) => void;
}) {
  const fecha = fechaLegible(m.creadoAt, idioma);
  if (m.de === 'sistema') {
    return (
      <Text size="xs" c="dimmed" ta="center" role="listitem" py={2}>
        {m.texto}
        {fecha ? ` · ${fecha}` : ''}
      </Text>
    );
  }
  const mio = m.de === 'usuario';
  const autor = mio ? t.deTi : m.autorNombre || t.equipoSoporte;
  return (
    <Group justify={mio ? 'flex-end' : 'flex-start'} role="listitem">
      <Paper
        p="sm"
        radius="md"
        withBorder={!mio}
        maw="85%"
        style={mio ? { background: 'var(--mantine-color-blue-light)' } : undefined}
      >
        <Text size="xs" c="dimmed" mb={4}>
          <Text span fw={600} size="xs">
            {autor}
          </Text>
          {fecha ? ` · ${fecha}` : ''}
        </Text>
        {mio ? (
          <Text size="sm" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {m.texto}
          </Text>
        ) : (
          <TextoConFormato texto={m.texto} />
        )}
        {m.adjuntos.length > 0 && (
          <Group gap={6} mt="xs" wrap="wrap">
            {m.adjuntos.map((a) => (
              <Button
                key={a.indice}
                size="compact-xs"
                variant="light"
                leftSection={<FileText size={12} aria-hidden />}
                onClick={() => onAbrirAdjunto(m, a)}
                loading={abriendo === `${m.id}:${a.indice}`}
                aria-label={formatearTexto(t.abrirAdjunto, { nombre: a.nombre })}
                maw={220}
              >
                <Text span size="xs" truncate>
                  {a.nombre}
                </Text>
              </Button>
            ))}
          </Group>
        )}
      </Paper>
    </Group>
  );
}

function HiloTicket({
  api,
  id,
  t,
  f,
  idioma,
  nombre,
  subir,
  onVolver,
  onCambio,
}: {
  api: ApiSoporte;
  id: string;
  t: TextosSoporte;
  f: Formatear;
  idioma: string;
  nombre: string;
  subir: { current: SubirArchivo | undefined };
  onVolver: () => void;
  onCambio: () => void;
}) {
  const [datos, setDatos] = useState<{ ticket: TicketVista; mensajes: MensajeVista[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [respuesta, setRespuesta] = useState('');
  const [errorRespuesta, setErrorRespuesta] = useState<string | null>(null);
  const [respondiendo, setRespondiendo] = useState(false);
  const [cerrando, setCerrando] = useState(false);
  const [errorCerrar, setErrorCerrar] = useState<string | null>(null);
  const [abriendo, setAbriendo] = useState<string | null>(null);
  const [errorAdjunto, setErrorAdjunto] = useState<string | null>(null);
  const [enlace, setEnlace] = useState<{ url: string; nombre: string } | null>(null);
  const adjuntos = useAdjuntosLocales(t, idioma);
  const vivo = useRef(true);
  const avisado = useRef(false);
  const onCambioRef = useUltimo(onCambio);

  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const r = await api.ver(id);
      if (!vivo.current) return;
      setDatos({ ticket: r.ticket, mensajes: Array.isArray(r.mensajes) ? r.mensajes : [] });
      setError(null);
      // `soporteVer` marca la consulta como leída: la primera vez, la lista
      // (y el número del menú) tiene que enterarse.
      if (!avisado.current) {
        avisado.current = true;
        onCambioRef.current();
      }
    } catch (e) {
      if (vivo.current) setError(mensajeDeErrorSoporte(t, e, t.errorTicket, nombre));
    } finally {
      if (vivo.current) setCargando(false);
    }
  }, [api, id, t, nombre, onCambioRef]);

  useEffect(() => {
    setDatos(null);
    setError(null);
    cargar();
  }, [cargar]);

  const responder = async () => {
    const texto = respuesta.trim();
    if (!texto) {
      setErrorRespuesta(t.validacionRespuesta);
      return;
    }
    if (texto.length > LIMITES_SOPORTE.mensajeMax) {
      setErrorRespuesta(f(t.textoLargo, { longitud: texto.length, max: LIMITES_SOPORTE.mensajeMax }));
      return;
    }
    setRespondiendo(true);
    setErrorRespuesta(null);
    try {
      let subidos: AdjuntoSubido[];
      try {
        subidos = await adjuntos.subirTodos(api, subir.current);
      } catch (e) {
        setErrorRespuesta(f(t.errorSubida, { nombre: String((e as { nombre?: string }).nombre ?? '') }));
        return;
      }
      await api.responder(id, texto, subidos);
      if (!vivo.current) return;
      setRespuesta('');
      adjuntos.vaciar();
      await cargar();
      onCambioRef.current();
    } catch (e) {
      if (vivo.current) setErrorRespuesta(mensajeDeErrorSoporte(t, e, t.errorResponder, nombre));
    } finally {
      if (vivo.current) setRespondiendo(false);
    }
  };

  const cerrar = async () => {
    setCerrando(true);
    setErrorCerrar(null);
    try {
      await api.cerrar(id);
      await cargar();
      onCambioRef.current();
    } catch (e) {
      if (vivo.current) setErrorCerrar(mensajeDeErrorSoporte(t, e, t.errorCerrar, nombre));
    } finally {
      if (vivo.current) setCerrando(false);
    }
  };

  const abrirAdjunto = async (m: MensajeVista, a: AdjuntoVista) => {
    setErrorAdjunto(null);
    setEnlace(null);
    // La ventana se abre en el mismo gesto: tras un `await`, el navegador la bloquearía.
    const ventana = typeof window !== 'undefined' ? window.open('', '_blank') : null;
    setAbriendo(`${m.id}:${a.indice}`);
    try {
      const { url } = await api.adjunto(id, m.id, a.indice);
      if (ventana && !ventana.closed) {
        ventana.opener = null;
        ventana.location.href = url;
      } else if (vivo.current) {
        setEnlace({ url, nombre: a.nombre });
      }
    } catch (e) {
      ventana?.close();
      if (vivo.current) setErrorAdjunto(mensajeDeErrorSoporte(t, e, f(t.errorAdjunto, { nombre: a.nombre }), nombre));
    } finally {
      if (vivo.current) setAbriendo(null);
    }
  };

  const volver = (
    <Button variant="subtle" size="xs" leftSection={<ArrowLeft size={14} aria-hidden />} onClick={onVolver}>
      {t.volverALista}
    </Button>
  );

  if (!datos) {
    return (
      <Stack gap="md">
        <Group>{volver}</Group>
        {error ? (
          <Alert color="red" variant="light" icon={<TriangleAlert size={16} aria-hidden />} role="alert">
            <Stack gap="xs" align="flex-start">
              <Text size="sm">{error}</Text>
              <Button size="xs" variant="default" onClick={cargar} loading={cargando} leftSection={<RefreshCw size={14} aria-hidden />}>
                {t.reintentar}
              </Button>
            </Stack>
          </Alert>
        ) : (
          <Group gap="xs" c="dimmed" aria-live="polite">
            <Loader size="xs" />
            <Text size="sm">{t.cargando}</Text>
          </Group>
        )}
      </Stack>
    );
  }

  const { ticket, mensajes } = datos;
  const activo = ESTADOS_ACTIVOS.includes(ticket.estado);
  return (
    <Stack gap="md">
      <Group justify="space-between" wrap="wrap" gap="xs">
        {volver}
        <Group gap="xs" wrap="wrap">
          <Button
            variant="default"
            size="xs"
            leftSection={<RefreshCw size={14} aria-hidden />}
            onClick={cargar}
            loading={cargando && !respondiendo && !cerrando}
          >
            {t.actualizar}
          </Button>
          {activo && (
            <Button
              color="green"
              variant="light"
              size="xs"
              leftSection={<CircleCheck size={14} aria-hidden />}
              onClick={cerrar}
              loading={cerrando}
              disabled={respondiendo}
            >
              {t.yaResuelto}
            </Button>
          )}
        </Group>
      </Group>

      <Stack gap={4}>
        <Title order={4} style={{ overflowWrap: 'anywhere' }}>
          <Text span c="dimmed" inherit>
            T-{ticket.numero}
          </Text>{' '}
          {ticket.asunto}
        </Title>
        <Group gap="xs" wrap="wrap">
          <Badge color={COLOR_ESTADO[ticket.estado] ?? 'gray'} variant="light">
            {etiquetaEstado(t, ticket.estado)}
          </Badge>
          <Text size="xs" c="dimmed">
            {etiquetaCategoria(t, ticket.categoria)}
            {ticket.creadoAt ? ` · ${f(t.abiertaEl, { fecha: fechaLegible(ticket.creadoAt, idioma) })}` : ''}
          </Text>
        </Group>
      </Stack>

      {errorCerrar && (
        <Alert color="red" variant="light" icon={<TriangleAlert size={16} aria-hidden />} role="alert">
          {errorCerrar}
        </Alert>
      )}
      {ticket.estado === 'esperando_usuario' && (
        <Alert color="orange" variant="light" icon={<MessageSquare size={16} aria-hidden />}>
          {t.avisoEsperando}
        </Alert>
      )}
      {!activo && (
        <Alert color="gray" variant="light" icon={<CircleCheck size={16} aria-hidden />}>
          {t.avisoResuelto}
        </Alert>
      )}

      <Stack gap="sm" role="list" aria-label={t.conversacion}>
        {mensajes.map((m) => (
          <Burbuja key={m.id} m={m} t={t} idioma={idioma} abriendo={abriendo} onAbrirAdjunto={abrirAdjunto} />
        ))}
      </Stack>

      {errorAdjunto && (
        <Alert color="red" variant="light" icon={<TriangleAlert size={16} aria-hidden />} role="alert">
          {errorAdjunto}
        </Alert>
      )}
      {enlace && (
        <Alert color="blue" variant="light">
          <Text size="sm">{t.ventanaBloqueada}</Text>
          <Anchor href={enlace.url} target="_blank" rel="noopener noreferrer" size="sm">
            {enlace.nombre}
          </Anchor>
        </Alert>
      )}

      <Paper withBorder p="sm" radius="md">
        <Stack gap="sm" onPaste={adjuntos.alPegar}>
          <Textarea
            label={t.responder}
            placeholder={t.respuestaPlaceholder}
            value={respuesta}
            onChange={(e) => setRespuesta(e.currentTarget.value)}
            autosize
            minRows={3}
            maxRows={12}
            error={errorRespuesta}
            disabled={respondiendo}
          />
          <SelectorAdjuntos adjuntos={adjuntos} t={t} f={f} deshabilitado={respondiendo} />
          <Group>
            <Button leftSection={<Send size={14} aria-hidden />} onClick={responder} loading={respondiendo} disabled={cerrando}>
              {t.enviarRespuesta}
            </Button>
          </Group>
        </Stack>
      </Paper>
    </Stack>
  );
}

// ─── Componente principal ────────────────────────────────────────────────────

export default function CentroSoporte(props: CentroSoporteProps) {
  const { app, clinicaId, ticketInicial, borradorInicial } = props;
  const idioma = idiomaSoporte(props.idioma);
  const asistente = props.nombreAsistente || 'Salu';
  // El nombre del asistente se pone en TODOS los textos (los que pasan por `f`
  // y los que se pintan tal cual); `{{app}}` y lo demás siguen para `f`.
  const t = useMemo(() => {
    const base = textosSoporte(idioma) as unknown as Record<string, unknown>;
    return Object.fromEntries(
      Object.entries(base).map(([k, v]) => [k, typeof v === 'string' ? v.replace(/\{\{asistente\}\}/g, asistente) : v]),
    ) as unknown as ReturnType<typeof textosSoporte>;
  }, [idioma, asistente]);
  const nombre = props.nombreApp || NOMBRE_APP_SOPORTE[app] || String(app);
  const f = useCallback<Formatear>((plantilla, valores = {}) => formatearTexto(plantilla, { app: nombre, ...valores }), [nombre]);

  const llamar = useUltimo(props.llamar);
  const preguntar = useUltimo(props.preguntarASalu);
  const contexto = useUltimo(props.contexto);
  const subir = useUltimo(props.subirArchivo);
  const alCambiarSinLeer = useUltimo(props.alCambiarSinLeer);

  const api = useMemo(() => crearApiSoporte((n, d) => llamar.current(n, d)), [llamar]);

  const [vista, setVista] = useState<Vista>(() => vistaInicial(ticketInicial, borradorInicial));
  const [tickets, setTickets] = useState<TicketResumen[] | null>(null);
  const [cargandoLista, setCargandoLista] = useState(false);
  const [errorLista, setErrorLista] = useState<string | null>(null);
  const vivo = useRef(true);

  useEffect(() => {
    vivo.current = true;
    return () => {
      vivo.current = false;
    };
  }, []);

  const cargarLista = useCallback(async () => {
    setCargandoLista(true);
    try {
      const r = await api.misTickets(app);
      if (!vivo.current) return;
      setTickets(r.tickets);
      setErrorLista(null);
      alCambiarSinLeer.current?.(r.sinLeer);
    } catch (e) {
      if (vivo.current) setErrorLista(mensajeDeErrorSoporte(t, e, t.errorLista, nombre));
    } finally {
      if (vivo.current) setCargandoLista(false);
    }
  }, [api, app, t, nombre, alCambiarSinLeer]);

  useEffect(() => {
    cargarLista();
  }, [cargarLista]);

  useEffect(() => {
    if (ticketInicial) setVista({ tipo: 'ticket', id: ticketInicial });
  }, [ticketInicial]);

  useEffect(() => {
    if (borradorInicial && (borradorInicial.asunto || borradorInicial.mensaje)) setVista({ tipo: 'nueva', borrador: borradorInicial });
  }, [borradorInicial]);

  const aLista = useCallback(() => {
    setVista({ tipo: 'lista' });
    cargarLista();
  }, [cargarLista]);

  return (
    <Stack gap="md" w="100%">
      {vista.tipo === 'lista' && (
        <>
          <Stack gap={4}>
            <Group gap="xs">
              <LifeBuoy size={22} aria-hidden />
              <Title order={3}>{f(t.titulo)}</Title>
            </Group>
            <Text size="sm" c="dimmed">
              {f(t.intro)}
            </Text>
          </Stack>
          <Group justify="space-between" wrap="wrap" gap="xs">
            <Title order={4}>{t.misConsultas}</Title>
            <Group gap="xs" wrap="wrap">
              <Button
                variant="default"
                size="sm"
                leftSection={<RefreshCw size={14} aria-hidden />}
                onClick={cargarLista}
                loading={cargandoLista}
              >
                {t.actualizar}
              </Button>
              <Button size="sm" leftSection={<Plus size={14} aria-hidden />} onClick={() => setVista({ tipo: 'nueva' })}>
                {t.nuevaConsulta}
              </Button>
            </Group>
          </Group>
          <ListaTickets
            tickets={tickets}
            cargando={cargandoLista}
            error={errorLista}
            t={t}
            f={f}
            idioma={idioma}
            onAbrir={(id) => setVista({ tipo: 'ticket', id })}
          />
        </>
      )}
      {vista.tipo === 'nueva' && (
        <NuevaConsulta
          key={vista.borrador ? JSON.stringify(vista.borrador) : 'nueva'}
          borrador={vista.borrador}
          api={api}
          app={app}
          clinicaId={clinicaId}
          t={t}
          f={f}
          idioma={idioma}
          nombre={nombre}
          preguntar={preguntar}
          contexto={contexto}
          subir={subir}
          onVolver={aLista}
          onVerTicket={(id) => setVista({ tipo: 'ticket', id })}
          onCreado={cargarLista}
        />
      )}
      {vista.tipo === 'ticket' && (
        <HiloTicket
          key={vista.id}
          api={api}
          id={vista.id}
          t={t}
          f={f}
          idioma={idioma}
          nombre={nombre}
          subir={subir}
          onVolver={aLista}
          onCambio={cargarLista}
        />
      )}
    </Stack>
  );
}
