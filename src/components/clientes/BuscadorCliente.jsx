// src/components/clientes/BuscadorCliente.jsx
// Buscador de cliente ÚNICO del sistema: lo usan el Presupuestador y «Facturar por monto».
// Extraído del Presupuestador (mismo campo, misma lista, mismo debounce) y ampliado con lo que
// faltaba para que sea el mismo en todas partes.
//
//  · Búsqueda insensible a tildes y mayúsculas, en cualquier orden de palabras (services/clientesService).
//  · Debounce, estado de carga, «Sin resultados», error con reintento y limpieza con «×».
//  · Teclado: ↑ ↓ recorren, Enter elige, Esc cierra. El foco no sale del campo (combobox ARIA).
//  · Un toque elige (filas ≥ 44 px; en mobile/tablet la lista se ancla al campo con portal).
//  · El nombre se muestra tal como está registrado: «Nombre Apellido», sin transformar (lib/clientes).
//
// Props:
//   value        cliente elegido ({ idCliente, nombre, apellido, mail?, telefono? }) o null
//   onChange     (cliente | null) => void
//   obligatorio  agrega « *» a la etiqueta (convención del sistema para campos requeridos)
//   error        texto de error del campo (se anuncia con aria-live)
//   disabled     bloquea el campo (p. ej. mientras se procesa)
//   permitirCrear / onToast   habilita «Crear cliente nuevo» (alta rápida) en la lista
//   compacto     fuerza el modo mobile/tablet; por defecto se deduce de useBreakpoint

import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Search, UserPlus, X } from 'lucide-react'
import { buscarClientes } from '../../services/clientesService'
import { useDebounce } from '../../hooks/useDebounce'
import { useBreakpoint } from '../../hooks/useBreakpoint'
import { useDropdownAnclado } from '../../hooks/useDropdownAnclado'
import { logger } from '../../lib/logger'
import { consultaBuscable, depurarBusquedaCliente, formatearNombreCliente } from '../../lib/clientes'
import { CLASE_ETIQUETA } from '../ui/controles'
import ListaOpciones, { idOpcion, useNavegacionLista } from '../encargos/ListaOpciones'
import NuevoClienteModal from './NuevoClienteModal'

const RETARDO_BUSQUEDA_MS = 300
const MAX_RESULTADOS = 8
const PANEL_MENSAJE = 'mt-1 rounded-xl border border-surface-600 bg-surface-800 px-4 py-3 shadow-xl text-surface-300 text-sm font-body'

/** @param {{ value: any, onChange: (c: any) => void, obligatorio?: boolean, error?: string, disabled?: boolean,
 *            permitirCrear?: boolean, onToast?: (t: string) => void, compacto?: boolean }} props */
export default function BuscadorCliente({
  value, onChange, obligatorio = false, error = '', disabled = false, permitirCrear = false, onToast, compacto,
}) {
  const { isCompact } = useBreakpoint()
  const esCompacto = compacto ?? isCompact

  const uid = useId()
  const idCampo = `${uid}-campo`
  const idLista = `${uid}-lista`
  const idError = `${uid}-error`

  const [texto, setTexto] = useState('')
  const [resultados, setResultados] = useState(/** @type {any[]} */ ([]))
  const [estado, setEstado] = useState(/** @type {'inactivo'|'buscando'|'listo'|'error'} */ ('inactivo'))
  const [abierto, setAbierto] = useState(false)
  const [reintento, setReintento] = useState(0)
  const [mostrarAlta, setMostrarAlta] = useState(false)

  const envoltorioRef = useRef(/** @type {HTMLDivElement|null} */ (null))
  const anclaRef = useRef(/** @type {HTMLDivElement|null} */ (null))
  const inputRef = useRef(/** @type {HTMLInputElement|null} */ (null))

  const consulta = depurarBusquedaCliente(useDebounce(texto, RETARDO_BUSQUEDA_MS))

  // Búsqueda: el valor «debounceado» dispara la consulta; el input responde sin demora.
  useEffect(() => {
    if (!consultaBuscable(consulta)) { setResultados([]); setEstado('inactivo'); setAbierto(false); return undefined }
    let cancelada = false
    setEstado('buscando')
    buscarClientes(consulta)
      .then(({ porId, porNombre }) => {
        if (cancelada) return
        const vistos = new Set(porId.map((c) => c.idCliente))
        setResultados([...porId, ...porNombre.filter((c) => !vistos.has(c.idCliente))].slice(0, MAX_RESULTADOS))
        setEstado('listo')
        setAbierto(true)
      })
      .catch((e) => {
        if (cancelada) return
        logger.error('buscador_cliente.error', { error: e })
        setResultados([])
        setEstado('error')
        setAbierto(true)
      })
    return () => { cancelada = true }
  }, [consulta, reintento])

  // Cierra al hacer clic fuera (la lista en portal también cuenta como «dentro»).
  useEffect(() => {
    const alPresionar = (e) => {
      if (envoltorioRef.current?.contains(e.target) || e.target.closest?.('[data-cliente-drop]')) return
      setAbierto(false)
    }
    document.addEventListener('mousedown', alPresionar)
    return () => document.removeEventListener('mousedown', alPresionar)
  }, [])

  const elegir = (cliente) => {
    onChange(cliente)
    setTexto(''); setResultados([]); setEstado('inactivo'); setAbierto(false)
  }

  const quitar = () => {
    onChange(null)
    setTexto(''); setResultados([]); setEstado('inactivo'); setAbierto(false)
    // El campo vuelve a montarse: se le devuelve el foco para no dejarlo en <body>.
    requestAnimationFrame(() => inputRef.current?.focus())
  }

  const limpiarTexto = () => {
    setTexto(''); setResultados([]); setEstado('inactivo'); setAbierto(false)
    inputRef.current?.focus()
  }

  const abrirAlta = () => { setAbierto(false); setTimeout(() => setMostrarAlta(true), 50) }
  const alCrear = (cliente) => { elegir(cliente); onToast?.('Cliente creado correctamente ✓') }

  const hayLista = abierto && estado === 'listo' && resultados.length > 0
  const hayPanel = abierto && !value && (estado === 'error' || (estado === 'listo' && (resultados.length === 0 || hayLista)))

  const { indiceActivo, onKeyDown } = useNavegacionLista({
    cantidad: resultados.length,
    abierto: hayLista,
    onElegirIndice: (i) => elegir(resultados[i]),
    onCerrar: () => setAbierto(false),
  })

  const estiloPortal = useDropdownAnclado({
    abierto: esCompacto && hayPanel, anclaRef, compacto: esCompacto, alturaMaxima: 320,
  })

  const anuncio = estado === 'buscando' ? 'Buscando clientes'
    : estado === 'error' ? 'No se pudo buscar clientes'
      : estado === 'listo' ? (resultados.length === 0 ? 'Sin resultados' : `${resultados.length} resultados`) : ''

  const contenidoPanel = estado === 'error' ? (
    <div className={PANEL_MENSAJE}>
      No se pudo buscar clientes.{' '}
      <button type="button" onClick={() => setReintento((n) => n + 1)}
        className="min-h-[44px] px-2 text-brand-400 underline hover:text-brand-300 rounded-lg
                   focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60">
        Reintentar
      </button>
    </div>
  ) : resultados.length === 0 ? (
    <div className={PANEL_MENSAJE}>
      Sin resultados.
      {permitirCrear && (
        <>
          {' '}
          <button type="button" onClick={abrirAlta}
            className="min-h-[44px] px-2 text-brand-400 underline hover:text-brand-300 rounded-lg
                       focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60">
            Crear cliente nuevo
          </button>
        </>
      )}
    </div>
  ) : (
    <ListaOpciones
      idBase={idLista} etiqueta="Clientes encontrados" opciones={resultados}
      claveDe={(c) => c.idCliente} indiceActivo={indiceActivo} onElegir={elegir}
      renderOpcion={(c) => (
        <>
          <p className="text-white text-sm font-body break-words">{formatearNombreCliente(c)}</p>
          <p className="text-surface-400 text-xs font-mono break-words">ID #{c.idCliente}{c.telefono ? ` · ${c.telefono}` : ''}</p>
        </>
      )}
    />
  )

  return (
    <div ref={envoltorioRef} className="relative">
      {/* ── Cliente elegido ───────────────────────────────────────────────── */}
      {value ? (
        <>
          <p className={`${CLASE_ETIQUETA} mb-1`}>Cliente{obligatorio ? ' *' : ''}</p>
          <div className="flex items-center gap-3 bg-surface-700 border border-brand-500/40 rounded-xl pl-4 min-h-[44px]">
            <div className="flex-1 min-w-0 py-2">
              <p className="text-white text-sm font-body break-words">{formatearNombreCliente(value)}</p>
              <p className="text-surface-400 text-xs font-mono break-words">ID #{value.idCliente} · {value.mail || 'Sin mail'}</p>
            </div>
            <button type="button" onClick={quitar} disabled={disabled} aria-label="Quitar cliente seleccionado"
              className="flex items-center justify-center min-h-[44px] min-w-[44px] rounded-r-xl text-surface-300
                         hover:text-red-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed
                         focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        </>
      ) : (
        /* ── Búsqueda ─────────────────────────────────────────────────────── */
        <>
          <label htmlFor={idCampo} className={`${CLASE_ETIQUETA} mb-1`}>Cliente{obligatorio ? ' *' : ''}</label>
          <div ref={anclaRef} className="relative">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-surface-400 pointer-events-none" aria-hidden="true" />
            <input
              id={idCampo} ref={inputRef} type="text" value={texto} disabled={disabled}
              role="combobox" aria-expanded={hayLista} aria-controls={idLista} aria-autocomplete="list"
              aria-activedescendant={hayLista && indiceActivo >= 0 ? idOpcion(idLista, indiceActivo) : undefined}
              aria-invalid={error ? true : undefined} aria-describedby={error ? idError : undefined}
              autoComplete="off" enterKeyHint="search" maxLength={60} placeholder="Buscar por nombre o ID"
              onChange={(e) => setTexto(e.target.value)}
              onFocus={() => { if (resultados.length > 0 || estado === 'error') setAbierto(true) }}
              onKeyDown={onKeyDown}
              // 16 px en ≤ 1024 px: con menos, iOS hace zoom al enfocar el campo.
              className={`w-full min-h-[44px] bg-surface-700 border rounded-xl pl-9 pr-11 text-white text-base min-[1025px]:text-sm
                          font-body placeholder-surface-500 focus:outline-none focus:ring-1 transition-all
                          disabled:opacity-50 disabled:cursor-not-allowed
                          ${error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/30' : 'border-surface-600 focus:border-brand-500 focus:ring-brand-500/30'}`}
            />
            {estado === 'buscando' && (
              <span aria-hidden="true"
                className="absolute right-11 top-1/2 -translate-y-1/2 w-3.5 h-3.5 border-2 border-brand-500/30 border-t-brand-400 rounded-full animate-spin motion-reduce:animate-none" />
            )}
            {texto !== '' && !disabled && (
              <button type="button" onClick={limpiarTexto} aria-label="Limpiar búsqueda"
                className="absolute right-0 top-0 h-full min-w-[44px] flex items-center justify-center rounded-r-xl text-surface-300
                           hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60">
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          {hayPanel && (esCompacto
            ? (estiloPortal && createPortal(<div data-cliente-drop style={estiloPortal} className="overflow-y-auto overscroll-contain">{contenidoPanel}</div>, document.body))
            : <div className="absolute z-[9999] top-full w-full">{contenidoPanel}</div>)}

          {permitirCrear && (
            <button type="button" onClick={abrirAlta} disabled={disabled}
              className="mt-1.5 flex items-center gap-1.5 min-h-[44px] min-[1025px]:min-h-0 text-sm min-[1025px]:text-xs
                         text-surface-300 hover:text-brand-400 transition-colors font-body disabled:opacity-40
                         focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 rounded-lg">
              <UserPlus size={12} aria-hidden="true" /> Crear cliente nuevo
            </button>
          )}
        </>
      )}

      {/* Región viva SIEMPRE montada: anuncia estado de la búsqueda y errores del campo. */}
      <div aria-live="polite" className="sr-only">{anuncio}</div>
      <div aria-live="polite">
        {error && <p id={idError} className="mt-1 text-red-400 text-sm min-[1025px]:text-xs font-body break-words">{error}</p>}
      </div>

      {permitirCrear && <NuevoClienteModal open={mostrarAlta} onClose={() => setMostrarAlta(false)} onCreated={alCrear} />}
    </div>
  )
}
