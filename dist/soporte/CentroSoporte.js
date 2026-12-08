import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActionIcon, Alert, Anchor, Badge, Box, Button, Group, Image, Loader, NativeSelect, Paper, Progress, SimpleGrid, Stack, Text, TextInput, Textarea, Title, UnstyledButton, } from '@mantine/core';
import { ArrowLeft, Bot, CircleCheck, FileText, LifeBuoy, MessageSquare, Paperclip, Plus, RefreshCw, Send, TriangleAlert, X, } from 'lucide-react';
import { crearApiSoporte, subirAdjunto, validarAdjuntos, MAX_ADJUNTOS_SOPORTE, TIPOS_ADJUNTO_SOPORTE, tipoDeAdjunto, } from './api';
import { CATEGORIAS_TICKET, ESTADOS_ACTIVOS, LIMITES_SOPORTE, NOMBRE_APP_SOPORTE, } from './tipos';
import { COLOR_ESTADO, etiquetaCategoria, etiquetaEstado, formatearTexto, idiomaSoporte, mensajeAdjuntoNoValido, mensajeDeErrorSoporte, textosSoporte, } from './textos';
import { bloquesDeTexto } from './formato';
/** Lo que espera la pantalla a Salu antes de ofrecer enviar directamente. */
export const TOPE_SALU_MS = 25000;
function vistaInicial(ticket, borrador) {
    if (ticket)
        return { tipo: 'ticket', id: ticket };
    if (borrador && (borrador.asunto || borrador.mensaje))
        return { tipo: 'nueva', borrador };
    return { tipo: 'lista' };
}
function nuevoId() {
    const c = globalThis.crypto;
    return c?.randomUUID ? c.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
function fechaLegible(iso, idioma) {
    if (!iso)
        return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime()))
        return '';
    try {
        return new Intl.DateTimeFormat(idioma, { dateStyle: 'short', timeStyle: 'short' }).format(d);
    }
    catch {
        return d.toISOString().slice(0, 16).replace('T', ' ');
    }
}
/** Guarda siempre la última versión de una prop sin que cambie la identidad de los callbacks. */
function useUltimo(valor) {
    const ref = useRef(valor);
    ref.current = valor;
    return ref;
}
// ─── Texto con formato mínimo ──────────────────────────────────────────────
function Linea({ segmentos }) {
    return (_jsx(_Fragment, { children: segmentos.map((s, i) => (s.negrita ? _jsx("strong", { children: s.texto }, i) : _jsx("span", { children: s.texto }, i))) }));
}
function TextoConFormato({ texto }) {
    const bloques = useMemo(() => bloquesDeTexto(texto), [texto]);
    return (_jsx(Stack, { gap: 6, children: bloques.map((b, i) => b.tipo === 'parrafo' ? (_jsx(Text, { size: "sm", style: { overflowWrap: 'anywhere' }, children: b.lineas.map((l, j) => (_jsxs("span", { children: [j > 0 && _jsx("br", {}), _jsx(Linea, { segmentos: l })] }, j))) }, i)) : (_jsx(Box, { component: b.ordenada ? 'ol' : 'ul', style: { margin: 0, paddingInlineStart: 22, fontSize: 'var(--mantine-font-size-sm)', overflowWrap: 'anywhere' }, children: b.elementos.map((el, j) => (_jsx("li", { children: _jsx(Linea, { segmentos: el }) }, j))) }, i))) }));
}
function useAdjuntosLocales(t, idioma) {
    const [archivos, setArchivos] = useState([]);
    const [avisos, setAvisos] = useState([]);
    const ref = useRef([]);
    const poner = useCallback((n) => {
        ref.current = n;
        setArchivos(n);
    }, []);
    const anadir = useCallback((lista) => {
        if (!lista.length)
            return;
        const { validos, rechazados } = validarAdjuntos(lista, ref.current.length);
        setAvisos(rechazados.map((r) => mensajeAdjuntoNoValido(t, r.motivo, r.archivo, idioma)));
        if (!validos.length)
            return;
        const nuevos = validos.map((archivo) => ({
            id: nuevoId(),
            archivo,
            vista: tipoDeAdjunto(archivo.name, archivo.type)?.startsWith('image/') && typeof URL.createObjectURL === 'function'
                ? URL.createObjectURL(archivo)
                : null,
            progreso: null,
            subido: null,
        }));
        poner([...ref.current, ...nuevos]);
    }, [poner, t, idioma]);
    const quitar = useCallback((id) => {
        const a = ref.current.find((x) => x.id === id);
        if (a?.vista)
            URL.revokeObjectURL(a.vista);
        poner(ref.current.filter((x) => x.id !== id));
        setAvisos([]);
    }, [poner]);
    const vaciar = useCallback(() => {
        for (const a of ref.current)
            if (a.vista)
                URL.revokeObjectURL(a.vista);
        poner([]);
        setAvisos([]);
    }, [poner]);
    const cambiar = useCallback((id, cambio) => poner(ref.current.map((x) => (x.id === id ? { ...x, ...cambio } : x))), [poner]);
    /** Sube los que falten (los ya subidos no se repiten al reintentar). Lanza `{nombre}` si uno falla. */
    const subirTodos = useCallback(async (api, subir) => {
        const salida = [];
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
            }
            catch (e) {
                cambiar(a.id, { progreso: null });
                throw Object.assign(new Error('subida'), { nombre: a.archivo.name, causa: e });
            }
        }
        return salida;
    }, [cambiar]);
    /** Ctrl+V con una captura: se añade como adjunto (si lo pegado es texto, no se toca). */
    const alPegar = useCallback((e) => {
        const items = Array.from(e.clipboardData?.items ?? []);
        if (items.some((i) => i.kind === 'string' && i.type === 'text/plain'))
            return;
        const imagenes = items
            .filter((i) => i.kind === 'file' && i.type.startsWith('image/'))
            .map((i) => i.getAsFile())
            .filter((f) => !!f);
        if (!imagenes.length)
            return;
        e.preventDefault();
        const marca = new Date().toISOString().slice(11, 19).replace(/:/g, '');
        anadir(imagenes.map((f, i) => {
            const ext = (f.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
            return new File([f], `captura-${marca}${imagenes.length > 1 ? `-${i + 1}` : ''}.${ext}`, { type: f.type });
        }));
    }, [anadir]);
    useEffect(() => () => {
        for (const a of ref.current)
            if (a.vista)
                URL.revokeObjectURL(a.vista);
    }, []);
    return { archivos, avisos, anadir, quitar, vaciar, subirTodos, alPegar };
}
function SelectorAdjuntos({ adjuntos, t, f, deshabilitado, }) {
    const input = useRef(null);
    const lleno = adjuntos.archivos.length >= MAX_ADJUNTOS_SOPORTE;
    const alElegir = (e) => {
        adjuntos.anadir(Array.from(e.currentTarget.files ?? []));
        e.currentTarget.value = '';
    };
    return (_jsxs(Stack, { gap: "xs", children: [_jsxs(Group, { gap: "sm", wrap: "wrap", align: "center", children: [_jsx(Button, { variant: "default", size: "xs", leftSection: _jsx(Paperclip, { size: 14, "aria-hidden": true }), onClick: () => input.current?.click(), disabled: deshabilitado || lleno, children: t.adjuntar }), _jsx("input", { ref: input, type: "file", multiple: true, hidden: true, accept: [...TIPOS_ADJUNTO_SOPORTE, '.png', '.jpg', '.jpeg', '.webp', '.gif', '.pdf'].join(','), onChange: alElegir, "aria-label": t.adjuntar }), _jsx(Text, { size: "xs", c: "dimmed", style: { flex: '1 1 240px' }, children: t.adjuntosAyuda })] }), adjuntos.avisos.map((a, i) => (_jsx(Alert, { color: "orange", variant: "light", icon: _jsx(TriangleAlert, { size: 16, "aria-hidden": true }), py: 6, children: _jsx(Text, { size: "xs", children: a }) }, i))), adjuntos.archivos.length > 0 && (_jsx(SimpleGrid, { cols: { base: 2, xs: 3, sm: 5 }, spacing: "xs", "aria-label": t.adjuntosEtiqueta, role: "list", children: adjuntos.archivos.map((a) => (_jsxs(Paper, { withBorder: true, p: 4, radius: "sm", pos: "relative", role: "listitem", children: [a.vista ? (_jsx(Image, { src: a.vista, alt: a.archivo.name, h: 72, fit: "contain", radius: "xs" })) : (_jsx(Stack, { h: 72, align: "center", justify: "center", gap: 2, children: _jsx(FileText, { size: 28, "aria-hidden": true }) })), _jsx(Text, { size: "xs", truncate: true, title: a.archivo.name, mt: 2, children: a.archivo.name }), a.progreso !== null && a.progreso < 1 && (_jsx(Progress, { value: Math.round(a.progreso * 100), size: "xs", mt: 2, "aria-label": f(t.subiendo, { nombre: a.archivo.name, porcentaje: Math.round(a.progreso * 100) }) })), _jsx(ActionIcon, { size: "sm", variant: "filled", color: "gray", radius: "xl", pos: "absolute", top: 2, right: 2, onClick: () => adjuntos.quitar(a.id), disabled: deshabilitado, "aria-label": f(t.quitarAdjunto, { nombre: a.archivo.name }), children: _jsx(X, { size: 12, "aria-hidden": true }) })] }, a.id))) }))] }));
}
// ─── Lista de mis consultas ──────────────────────────────────────────────────
function ListaTickets({ tickets, cargando, error, t, f, idioma, onAbrir, }) {
    if (error) {
        return (_jsx(Alert, { color: "red", variant: "light", icon: _jsx(TriangleAlert, { size: 16, "aria-hidden": true }), children: error }));
    }
    if (!tickets) {
        return (_jsxs(Group, { gap: "xs", c: "dimmed", "aria-live": "polite", children: [_jsx(Loader, { size: "xs" }), _jsx(Text, { size: "sm", children: t.cargando })] }));
    }
    if (!tickets.length) {
        return (_jsx(Text, { size: "sm", c: "dimmed", children: t.listaVacia }));
    }
    return (_jsx(Stack, { gap: "xs", role: "list", "aria-label": t.listaEtiqueta, "aria-busy": cargando, children: tickets.map((tk) => (_jsx(Box, { role: "listitem", children: _jsx(UnstyledButton, { onClick: () => onAbrir(tk.id), w: "100%", "aria-label": `T-${tk.numero} ${tk.asunto}`, children: _jsxs(Paper, { withBorder: true, p: "sm", radius: "md", style: tk.sinLeerUsuario ? { borderColor: 'var(--mantine-color-red-5)' } : undefined, children: [_jsxs(Group, { justify: "space-between", align: "flex-start", gap: "xs", wrap: "wrap", children: [_jsxs(Text, { fw: 600, size: "sm", style: { flex: '1 1 220px', overflowWrap: 'anywhere' }, children: [_jsxs(Text, { span: true, c: "dimmed", fw: 600, size: "sm", children: ["T-", tk.numero] }), ' ', tk.asunto] }), _jsxs(Group, { gap: 6, wrap: "wrap", children: [tk.sinLeerUsuario && (_jsx(Badge, { color: "red", variant: "filled", size: "sm", children: t.nuevaRespuesta })), _jsx(Badge, { color: COLOR_ESTADO[tk.estado] ?? 'gray', variant: "light", size: "sm", children: etiquetaEstado(t, tk.estado) })] })] }), tk.ultimoMensaje?.texto && (_jsx(Text, { size: "xs", c: "dimmed", lineClamp: 2, mt: 4, children: tk.ultimoMensaje.texto })), _jsxs(Text, { size: "xs", c: "dimmed", mt: 4, children: [etiquetaCategoria(t, tk.categoria), tk.actualizadoAt ? ` · ${f(t.actualizadaEl, { fecha: fechaLegible(tk.actualizadoAt, idioma) })}` : ''] })] }) }) }, tk.id))) }));
}
function NuevaConsulta({ api, app, clinicaId, t, f, idioma, nombre, preguntar, contexto, subir, onVolver, onVerTicket, onCreado, borrador, }) {
    const [asunto, setAsunto] = useState(() => (borrador?.asunto || '').slice(0, 140));
    const [categoria, setCategoria] = useState('duda');
    const [mensaje, setMensaje] = useState(() => borrador?.mensaje || '');
    const [errorAsunto, setErrorAsunto] = useState(null);
    const [errorMensaje, setErrorMensaje] = useState(null);
    const [paso, setPaso] = useState('formulario');
    const [estadoSalu, setEstadoSalu] = useState('pensando');
    const [respuesta, setRespuesta] = useState(null);
    const [enviando, setEnviando] = useState(false);
    const [marcandoResuelto, setMarcandoResuelto] = useState(false);
    const [errorEnvio, setErrorEnvio] = useState(null);
    const [creado, setCreado] = useState(null);
    const adjuntos = useAdjuntosLocales(t, idioma);
    const turno = useRef(0);
    const pregunta = useRef({ texto: '', at: '' });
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
        if (eA || eM)
            return;
        const mio = ++turno.current;
        contado.current = false;
        pregunta.current = { texto: `${a}\n\n${m}`, at: new Date().toISOString() };
        setRespuesta(null);
        setErrorEnvio(null);
        setEstadoSalu('pensando');
        setPaso('salu');
        const reloj = setTimeout(() => {
            if (turno.current === mio)
                setEstadoSalu((e) => (e === 'pensando' ? 'tarde' : e));
        }, TOPE_SALU_MS);
        try {
            const r = await preguntar.current(pregunta.current.texto);
            if (turno.current !== mio)
                return;
            if (r && typeof r.texto === 'string' && r.texto.trim()) {
                setRespuesta({ texto: r.texto.trim(), escalar: !!r.escalar });
                setEstadoSalu('respuesta');
            }
            else {
                setEstadoSalu('fallo');
            }
        }
        catch {
            if (turno.current === mio)
                setEstadoSalu('fallo');
        }
        finally {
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
        }
        catch {
            // El contador no debe impedir cerrar: lo importante es que está resuelto.
        }
        finally {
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
        let subidos;
        try {
            subidos = await adjuntos.subirTodos(api, subir.current);
        }
        catch (e) {
            setErrorEnvio(f(t.errorSubida, { nombre: String(e.nombre ?? '') }));
            setEnviando(false);
            return;
        }
        let ctx = null;
        try {
            ctx = contexto.current();
        }
        catch {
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
        }
        catch (e) {
            setErrorEnvio(mensajeDeErrorSoporte(t, e, t.errorEnviar, nombre));
        }
        finally {
            setEnviando(false);
        }
    };
    const cabecera = (_jsx(Group, { gap: "xs", children: _jsx(Button, { variant: "subtle", size: "xs", leftSection: _jsx(ArrowLeft, { size: 14, "aria-hidden": true }), onClick: onVolver, disabled: enviando, children: t.volverALista }) }));
    if (paso === 'resuelto') {
        return (_jsxs(Stack, { gap: "md", children: [_jsx(Alert, { color: "green", variant: "light", icon: _jsx(CircleCheck, { size: 18, "aria-hidden": true }), title: t.resueltoTitulo, children: t.resueltoTexto }), _jsx(Group, { children: _jsx(Button, { variant: "default", leftSection: _jsx(ArrowLeft, { size: 14, "aria-hidden": true }), onClick: onVolver, children: t.volverALista }) })] }));
    }
    if (paso === 'enviado' && creado) {
        return (_jsxs(Stack, { gap: "md", children: [_jsx(Alert, { color: "green", variant: "light", icon: _jsx(CircleCheck, { size: 18, "aria-hidden": true }), title: f(t.enviadoTitulo, { numero: creado.numero }), role: "status", children: f(t.enviadoTexto) }), _jsxs(Group, { gap: "sm", wrap: "wrap", children: [_jsx(Button, { leftSection: _jsx(MessageSquare, { size: 14, "aria-hidden": true }), onClick: () => onVerTicket(creado.ticketId), children: t.verConsulta }), _jsx(Button, { variant: "default", leftSection: _jsx(ArrowLeft, { size: 14, "aria-hidden": true }), onClick: onVolver, children: t.volverALista })] })] }));
    }
    if (paso === 'salu') {
        const puedeEnviar = estadoSalu !== 'pensando';
        return (_jsxs(Stack, { gap: "md", children: [cabecera, _jsx(Paper, { withBorder: true, p: "md", radius: "md", children: _jsxs(Stack, { gap: "sm", children: [_jsxs(Group, { gap: "xs", children: [_jsx(Bot, { size: 18, "aria-hidden": true }), _jsx(Text, { fw: 600, children: t.saluTitulo })] }), _jsxs(Box, { "aria-live": "polite", children: [(estadoSalu === 'pensando' || (estadoSalu === 'tarde' && !respuesta)) && (_jsxs(Group, { gap: "xs", c: "dimmed", children: [_jsx(Loader, { size: "xs" }), _jsx(Text, { size: "sm", children: f(t.saluPensando) })] })), estadoSalu === 'respuesta' && respuesta && _jsx(TextoConFormato, { texto: respuesta.texto })] }), estadoSalu === 'tarde' && (_jsx(Alert, { color: "orange", variant: "light", icon: _jsx(TriangleAlert, { size: 16, "aria-hidden": true }), children: t.saluTarde })), estadoSalu === 'fallo' && (_jsx(Alert, { color: "orange", variant: "light", icon: _jsx(TriangleAlert, { size: 16, "aria-hidden": true }), children: t.saluFallo })), estadoSalu === 'respuesta' && respuesta?.escalar && (_jsx(Alert, { color: "blue", variant: "light", icon: _jsx(LifeBuoy, { size: 16, "aria-hidden": true }), children: t.saluEscalar }))] }) }), errorEnvio && (_jsx(Alert, { color: "red", variant: "light", icon: _jsx(TriangleAlert, { size: 16, "aria-hidden": true }), role: "alert", children: errorEnvio })), estadoSalu === 'respuesta' && respuesta && !respuesta.escalar && _jsx(Text, { fw: 500, children: t.saluPregunta }), _jsxs(Group, { gap: "sm", wrap: "wrap", children: [estadoSalu === 'respuesta' && respuesta && !respuesta.escalar && (_jsx(Button, { color: "green", leftSection: _jsx(CircleCheck, { size: 14, "aria-hidden": true }), onClick: meHaResuelto, loading: marcandoResuelto, disabled: enviando, children: t.meHaResuelto })), puedeEnviar && (_jsx(Button, { variant: estadoSalu === 'respuesta' && respuesta && !respuesta.escalar ? 'default' : 'filled', leftSection: _jsx(Send, { size: 14, "aria-hidden": true }), onClick: enviarASoporte, loading: enviando, disabled: marcandoResuelto, children: estadoSalu === 'respuesta' && respuesta && !respuesta.escalar ? t.noEnviarSoporte : t.enviarSoporte })), _jsx(Button, { variant: "subtle", onClick: volverAlFormulario, disabled: enviando || marcandoResuelto, children: t.volverAConsulta })] })] }));
    }
    return (_jsxs(Stack, { gap: "md", children: [cabecera, _jsx(Title, { order: 4, children: t.nuevaConsulta }), _jsxs(Stack, { gap: "sm", onPaste: adjuntos.alPegar, children: [_jsxs(SimpleGrid, { cols: { base: 1, sm: 2 }, spacing: "sm", children: [_jsx(TextInput, { label: t.asunto, description: t.asuntoAyuda, value: asunto, onChange: (e) => setAsunto(e.currentTarget.value), maxLength: LIMITES_SOPORTE.asuntoMax, error: errorAsunto, required: true }), _jsx(NativeSelect, { label: t.categoria, value: categoria, onChange: (e) => setCategoria(e.currentTarget.value), data: CATEGORIAS_TICKET.map((c) => ({ value: c, label: etiquetaCategoria(t, c) })) })] }), _jsx(Textarea, { label: t.mensaje, description: t.mensajeAyuda, value: mensaje, onChange: (e) => setMensaje(e.currentTarget.value), autosize: true, minRows: 5, maxRows: 16, error: errorMensaje, required: true }), _jsx(SelectorAdjuntos, { adjuntos: adjuntos, t: t, f: f, deshabilitado: false })] }), _jsxs(Group, { gap: "sm", wrap: "wrap", children: [_jsx(Button, { leftSection: _jsx(Bot, { size: 14, "aria-hidden": true }), onClick: consultar, children: t.consultar }), _jsx(Button, { variant: "subtle", onClick: onVolver, children: t.cancelar })] })] }));
}
// ─── Hilo de una consulta ────────────────────────────────────────────────────
function Burbuja({ m, t, idioma, abriendo, onAbrirAdjunto, }) {
    const fecha = fechaLegible(m.creadoAt, idioma);
    if (m.de === 'sistema') {
        return (_jsxs(Text, { size: "xs", c: "dimmed", ta: "center", role: "listitem", py: 2, children: [m.texto, fecha ? ` · ${fecha}` : ''] }));
    }
    const mio = m.de === 'usuario';
    const autor = mio ? t.deTi : m.autorNombre || t.equipoSoporte;
    return (_jsx(Group, { justify: mio ? 'flex-end' : 'flex-start', role: "listitem", children: _jsxs(Paper, { p: "sm", radius: "md", withBorder: !mio, maw: "85%", style: mio ? { background: 'var(--mantine-color-blue-light)' } : undefined, children: [_jsxs(Text, { size: "xs", c: "dimmed", mb: 4, children: [_jsx(Text, { span: true, fw: 600, size: "xs", children: autor }), fecha ? ` · ${fecha}` : ''] }), mio ? (_jsx(Text, { size: "sm", style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }, children: m.texto })) : (_jsx(TextoConFormato, { texto: m.texto })), m.adjuntos.length > 0 && (_jsx(Group, { gap: 6, mt: "xs", wrap: "wrap", children: m.adjuntos.map((a) => (_jsx(Button, { size: "compact-xs", variant: "light", leftSection: _jsx(FileText, { size: 12, "aria-hidden": true }), onClick: () => onAbrirAdjunto(m, a), loading: abriendo === `${m.id}:${a.indice}`, "aria-label": formatearTexto(t.abrirAdjunto, { nombre: a.nombre }), maw: 220, children: _jsx(Text, { span: true, size: "xs", truncate: true, children: a.nombre }) }, a.indice))) }))] }) }));
}
function HiloTicket({ api, id, t, f, idioma, nombre, subir, onVolver, onCambio, }) {
    const [datos, setDatos] = useState(null);
    const [error, setError] = useState(null);
    const [cargando, setCargando] = useState(false);
    const [respuesta, setRespuesta] = useState('');
    const [errorRespuesta, setErrorRespuesta] = useState(null);
    const [respondiendo, setRespondiendo] = useState(false);
    const [cerrando, setCerrando] = useState(false);
    const [errorCerrar, setErrorCerrar] = useState(null);
    const [abriendo, setAbriendo] = useState(null);
    const [errorAdjunto, setErrorAdjunto] = useState(null);
    const [enlace, setEnlace] = useState(null);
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
            if (!vivo.current)
                return;
            setDatos({ ticket: r.ticket, mensajes: Array.isArray(r.mensajes) ? r.mensajes : [] });
            setError(null);
            // `soporteVer` marca la consulta como leída: la primera vez, la lista
            // (y el número del menú) tiene que enterarse.
            if (!avisado.current) {
                avisado.current = true;
                onCambioRef.current();
            }
        }
        catch (e) {
            if (vivo.current)
                setError(mensajeDeErrorSoporte(t, e, t.errorTicket, nombre));
        }
        finally {
            if (vivo.current)
                setCargando(false);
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
            let subidos;
            try {
                subidos = await adjuntos.subirTodos(api, subir.current);
            }
            catch (e) {
                setErrorRespuesta(f(t.errorSubida, { nombre: String(e.nombre ?? '') }));
                return;
            }
            await api.responder(id, texto, subidos);
            if (!vivo.current)
                return;
            setRespuesta('');
            adjuntos.vaciar();
            await cargar();
            onCambioRef.current();
        }
        catch (e) {
            if (vivo.current)
                setErrorRespuesta(mensajeDeErrorSoporte(t, e, t.errorResponder, nombre));
        }
        finally {
            if (vivo.current)
                setRespondiendo(false);
        }
    };
    const cerrar = async () => {
        setCerrando(true);
        setErrorCerrar(null);
        try {
            await api.cerrar(id);
            await cargar();
            onCambioRef.current();
        }
        catch (e) {
            if (vivo.current)
                setErrorCerrar(mensajeDeErrorSoporte(t, e, t.errorCerrar, nombre));
        }
        finally {
            if (vivo.current)
                setCerrando(false);
        }
    };
    const abrirAdjunto = async (m, a) => {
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
            }
            else if (vivo.current) {
                setEnlace({ url, nombre: a.nombre });
            }
        }
        catch (e) {
            ventana?.close();
            if (vivo.current)
                setErrorAdjunto(mensajeDeErrorSoporte(t, e, f(t.errorAdjunto, { nombre: a.nombre }), nombre));
        }
        finally {
            if (vivo.current)
                setAbriendo(null);
        }
    };
    const volver = (_jsx(Button, { variant: "subtle", size: "xs", leftSection: _jsx(ArrowLeft, { size: 14, "aria-hidden": true }), onClick: onVolver, children: t.volverALista }));
    if (!datos) {
        return (_jsxs(Stack, { gap: "md", children: [_jsx(Group, { children: volver }), error ? (_jsx(Alert, { color: "red", variant: "light", icon: _jsx(TriangleAlert, { size: 16, "aria-hidden": true }), role: "alert", children: _jsxs(Stack, { gap: "xs", align: "flex-start", children: [_jsx(Text, { size: "sm", children: error }), _jsx(Button, { size: "xs", variant: "default", onClick: cargar, loading: cargando, leftSection: _jsx(RefreshCw, { size: 14, "aria-hidden": true }), children: t.reintentar })] }) })) : (_jsxs(Group, { gap: "xs", c: "dimmed", "aria-live": "polite", children: [_jsx(Loader, { size: "xs" }), _jsx(Text, { size: "sm", children: t.cargando })] }))] }));
    }
    const { ticket, mensajes } = datos;
    const activo = ESTADOS_ACTIVOS.includes(ticket.estado);
    return (_jsxs(Stack, { gap: "md", children: [_jsxs(Group, { justify: "space-between", wrap: "wrap", gap: "xs", children: [volver, _jsxs(Group, { gap: "xs", wrap: "wrap", children: [_jsx(Button, { variant: "default", size: "xs", leftSection: _jsx(RefreshCw, { size: 14, "aria-hidden": true }), onClick: cargar, loading: cargando && !respondiendo && !cerrando, children: t.actualizar }), activo && (_jsx(Button, { color: "green", variant: "light", size: "xs", leftSection: _jsx(CircleCheck, { size: 14, "aria-hidden": true }), onClick: cerrar, loading: cerrando, disabled: respondiendo, children: t.yaResuelto }))] })] }), _jsxs(Stack, { gap: 4, children: [_jsxs(Title, { order: 4, style: { overflowWrap: 'anywhere' }, children: [_jsxs(Text, { span: true, c: "dimmed", inherit: true, children: ["T-", ticket.numero] }), ' ', ticket.asunto] }), _jsxs(Group, { gap: "xs", wrap: "wrap", children: [_jsx(Badge, { color: COLOR_ESTADO[ticket.estado] ?? 'gray', variant: "light", children: etiquetaEstado(t, ticket.estado) }), _jsxs(Text, { size: "xs", c: "dimmed", children: [etiquetaCategoria(t, ticket.categoria), ticket.creadoAt ? ` · ${f(t.abiertaEl, { fecha: fechaLegible(ticket.creadoAt, idioma) })}` : ''] })] })] }), errorCerrar && (_jsx(Alert, { color: "red", variant: "light", icon: _jsx(TriangleAlert, { size: 16, "aria-hidden": true }), role: "alert", children: errorCerrar })), ticket.estado === 'esperando_usuario' && (_jsx(Alert, { color: "orange", variant: "light", icon: _jsx(MessageSquare, { size: 16, "aria-hidden": true }), children: t.avisoEsperando })), !activo && (_jsx(Alert, { color: "gray", variant: "light", icon: _jsx(CircleCheck, { size: 16, "aria-hidden": true }), children: t.avisoResuelto })), _jsx(Stack, { gap: "sm", role: "list", "aria-label": t.conversacion, children: mensajes.map((m) => (_jsx(Burbuja, { m: m, t: t, idioma: idioma, abriendo: abriendo, onAbrirAdjunto: abrirAdjunto }, m.id))) }), errorAdjunto && (_jsx(Alert, { color: "red", variant: "light", icon: _jsx(TriangleAlert, { size: 16, "aria-hidden": true }), role: "alert", children: errorAdjunto })), enlace && (_jsxs(Alert, { color: "blue", variant: "light", children: [_jsx(Text, { size: "sm", children: t.ventanaBloqueada }), _jsx(Anchor, { href: enlace.url, target: "_blank", rel: "noopener noreferrer", size: "sm", children: enlace.nombre })] })), _jsx(Paper, { withBorder: true, p: "sm", radius: "md", children: _jsxs(Stack, { gap: "sm", onPaste: adjuntos.alPegar, children: [_jsx(Textarea, { label: t.responder, placeholder: t.respuestaPlaceholder, value: respuesta, onChange: (e) => setRespuesta(e.currentTarget.value), autosize: true, minRows: 3, maxRows: 12, error: errorRespuesta, disabled: respondiendo }), _jsx(SelectorAdjuntos, { adjuntos: adjuntos, t: t, f: f, deshabilitado: respondiendo }), _jsx(Group, { children: _jsx(Button, { leftSection: _jsx(Send, { size: 14, "aria-hidden": true }), onClick: responder, loading: respondiendo, disabled: cerrando, children: t.enviarRespuesta }) })] }) })] }));
}
// ─── Componente principal ────────────────────────────────────────────────────
export default function CentroSoporte(props) {
    const { app, clinicaId, ticketInicial, borradorInicial } = props;
    const idioma = idiomaSoporte(props.idioma);
    const asistente = props.nombreAsistente || 'Salu';
    // El nombre del asistente se pone en TODOS los textos (los que pasan por `f`
    // y los que se pintan tal cual); `{{app}}` y lo demás siguen para `f`.
    const t = useMemo(() => {
        const base = textosSoporte(idioma);
        return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, typeof v === 'string' ? v.replace(/\{\{asistente\}\}/g, asistente) : v]));
    }, [idioma, asistente]);
    const nombre = props.nombreApp || NOMBRE_APP_SOPORTE[app] || String(app);
    const f = useCallback((plantilla, valores = {}) => formatearTexto(plantilla, { app: nombre, ...valores }), [nombre]);
    const llamar = useUltimo(props.llamar);
    const preguntar = useUltimo(props.preguntarASalu);
    const contexto = useUltimo(props.contexto);
    const subir = useUltimo(props.subirArchivo);
    const alCambiarSinLeer = useUltimo(props.alCambiarSinLeer);
    const api = useMemo(() => crearApiSoporte((n, d) => llamar.current(n, d)), [llamar]);
    const [vista, setVista] = useState(() => vistaInicial(ticketInicial, borradorInicial));
    const [tickets, setTickets] = useState(null);
    const [cargandoLista, setCargandoLista] = useState(false);
    const [errorLista, setErrorLista] = useState(null);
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
            if (!vivo.current)
                return;
            setTickets(r.tickets);
            setErrorLista(null);
            alCambiarSinLeer.current?.(r.sinLeer);
        }
        catch (e) {
            if (vivo.current)
                setErrorLista(mensajeDeErrorSoporte(t, e, t.errorLista, nombre));
        }
        finally {
            if (vivo.current)
                setCargandoLista(false);
        }
    }, [api, app, t, nombre, alCambiarSinLeer]);
    useEffect(() => {
        cargarLista();
    }, [cargarLista]);
    useEffect(() => {
        if (ticketInicial)
            setVista({ tipo: 'ticket', id: ticketInicial });
    }, [ticketInicial]);
    useEffect(() => {
        if (borradorInicial && (borradorInicial.asunto || borradorInicial.mensaje))
            setVista({ tipo: 'nueva', borrador: borradorInicial });
    }, [borradorInicial]);
    const aLista = useCallback(() => {
        setVista({ tipo: 'lista' });
        cargarLista();
    }, [cargarLista]);
    return (_jsxs(Stack, { gap: "md", w: "100%", children: [vista.tipo === 'lista' && (_jsxs(_Fragment, { children: [_jsxs(Stack, { gap: 4, children: [_jsxs(Group, { gap: "xs", children: [_jsx(LifeBuoy, { size: 22, "aria-hidden": true }), _jsx(Title, { order: 3, children: f(t.titulo) })] }), _jsx(Text, { size: "sm", c: "dimmed", children: f(t.intro) })] }), _jsxs(Group, { justify: "space-between", wrap: "wrap", gap: "xs", children: [_jsx(Title, { order: 4, children: t.misConsultas }), _jsxs(Group, { gap: "xs", wrap: "wrap", children: [_jsx(Button, { variant: "default", size: "sm", leftSection: _jsx(RefreshCw, { size: 14, "aria-hidden": true }), onClick: cargarLista, loading: cargandoLista, children: t.actualizar }), _jsx(Button, { size: "sm", leftSection: _jsx(Plus, { size: 14, "aria-hidden": true }), onClick: () => setVista({ tipo: 'nueva' }), children: t.nuevaConsulta })] })] }), _jsx(ListaTickets, { tickets: tickets, cargando: cargandoLista, error: errorLista, t: t, f: f, idioma: idioma, onAbrir: (id) => setVista({ tipo: 'ticket', id }) })] })), vista.tipo === 'nueva' && (_jsx(NuevaConsulta, { borrador: vista.borrador, api: api, app: app, clinicaId: clinicaId, t: t, f: f, idioma: idioma, nombre: nombre, preguntar: preguntar, contexto: contexto, subir: subir, onVolver: aLista, onVerTicket: (id) => setVista({ tipo: 'ticket', id }), onCreado: cargarLista }, vista.borrador ? JSON.stringify(vista.borrador) : 'nueva')), vista.tipo === 'ticket' && (_jsx(HiloTicket, { api: api, id: vista.id, t: t, f: f, idioma: idioma, nombre: nombre, subir: subir, onVolver: aLista, onCambio: cargarLista }, vista.id))] }));
}
//# sourceMappingURL=CentroSoporte.js.map