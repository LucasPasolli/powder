// src/components/facturas/FormularioFacturarPorMonto.jsx
// Formulario de «Facturar por monto»: cliente, período (Desde / Hasta), monto con IVA y «Generar listado».
//
// Componentes compartidos del sistema (nada propio):
//   · BuscadorCliente (el mismo del Presupuestador) · DateField (fechas dd/mm/aaaa) · CampoMonto · Button.
//
// Responsive (mobile-first; mismos umbrales que el resto del proyecto, ver useBreakpoint):
//   · mobile  (< 768 px)     → una columna, campos y botón a ancho completo.
//   · tablet  (768–1024 px)  → 2 columnas: Cliente a todo el ancho · Desde | Hasta · Monto | Generar.
//   · desktop (≥ 1025 px)    → 12 columnas: Cliente 6 · Desde 3 · Hasta 3 · Monto 8 · Generar 4.
//
// Jerarquía: el monto es el campo dominante (más alto, tipografía mayor, ver CampoMonto).
// Accesibilidad: etiqueta asociada a cada campo, orden de tabulación = orden del DOM
// (Cliente → Desde → Hasta → Monto → Generar), foco visible y errores en regiones aria-live.
// El botón se deshabilita con `aria-disabled` (no con el atributo nativo) para que conserve el
// foco y pueda explicar el motivo, y bloquea el doble clic mientras procesa.
import { useId, useMemo, useRef, useState } from 'react'
import { Button, Card } from '../ui'
import DateField from '../ui/DateField'
import CampoMonto from '../ui/CampoMonto'
import BuscadorCliente from '../clientes/BuscadorCliente'
import { validarFormulario } from '../../lib/facturarPorMonto'

const ORDEN_CAMPOS = ['cliente', 'desde', 'hasta', 'monto']
const ALTURA_CONTROL = 'h-11'   // 44 px en todos los anchos

const lista = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' })

/**
 * @param {object} props
 * @param {{cliente: object|null, desde: string, hasta: string, montoTexto: string}} props.form
 * @param {(campo: 'cliente'|'desde'|'hasta'|'montoTexto', valor: any) => void} props.onCampo
 * @param {Record<string,string>} props.errores   Errores que vienen del hook (p. ej. del servidor).
 * @param {boolean} props.cargando
 * @param {() => void} props.onGenerar
 */
export default function FormularioFacturarPorMonto({ form, onCampo, errores, cargando, onGenerar }) {
  const idBase = useId()
  const raiz = useRef(/** @type {HTMLFormElement|null} */ (null))
  const idMotivo = `${idBase}-motivo`
  // El motivo por el que falta algo NO se muestra de entrada: recién después de intentar generar.
  const [intentoGenerar, setIntentoGenerar] = useState(false)

  const validacion = useMemo(() => validarFormulario(form), [form])

  // Errores visibles: los de fecha apenas aparecen (Hasta anterior a Desde); el del monto, recién
  // cuando hay algo escrito (un campo vacío no se marca en rojo). Los del hook tienen prioridad.
  const errorVisible = useMemo(() => ({
    desde: validacion.errores.desde,
    hasta: validacion.errores.hasta,
    monto: form.montoTexto.trim() ? validacion.errores.monto : undefined,
    ...errores,
  }), [validacion, form.montoTexto, errores])

  // Motivo por el que «Generar listado» está deshabilitado.
  const faltantes = [
    !form.cliente && 'cliente',
    validacion.errores.monto && 'monto válido',
    (validacion.errores.desde || validacion.errores.hasta) && 'período válido',
  ].filter(Boolean)
  const puedeGenerar = validacion.valido
  const motivo = puedeGenerar || !intentoGenerar ? '' : `Falta indicar ${lista.format(faltantes)}.`

  const enfocarPrimerInvalido = () => {
    const claves = { cliente: !form.cliente, desde: validacion.errores.desde, hasta: validacion.errores.hasta, monto: validacion.errores.monto }
    const primero = ORDEN_CAMPOS.find((c) => claves[c])
    raiz.current?.querySelector(`[data-campo="${primero}"] input`)?.focus?.()
  }

  const alEnviar = (e) => {
    e.preventDefault()
    if (cargando) return                       // sin doble envío (Enter + clic, doble clic)
    if (!puedeGenerar) { setIntentoGenerar(true); enfocarPrimerInvalido(); return }
    onGenerar()
  }

  return (
    <Card className="p-4 min-[768px]:p-6">
      <form ref={raiz} noValidate onSubmit={alEnviar} aria-label="Facturar por monto"
        className="grid grid-cols-1 min-[768px]:grid-cols-2 min-[1025px]:grid-cols-12 gap-4 min-[768px]:gap-5 items-start">

        <div data-campo="cliente" className="min-w-0 min-[768px]:col-span-2 min-[1025px]:col-span-6">
          <BuscadorCliente value={form.cliente} onChange={(c) => onCampo('cliente', c)} obligatorio
            error={errorVisible.cliente} disabled={cargando} />
        </div>

        <div data-campo="desde" className="min-w-0 min-[1025px]:col-span-3">
          <DateField label="Desde *" etiquetaArriba separador="/" alto={ALTURA_CONTROL} value={form.desde}
            clearable={false} disabled={cargando}
            onChange={(v) => onCampo('desde', v)}
            aria-invalid={errorVisible.desde ? true : undefined}
            aria-describedby={errorVisible.desde ? `${idBase}-desde-e` : undefined} />
          <MensajeCampo id={`${idBase}-desde-e`}>{errorVisible.desde}</MensajeCampo>
        </div>

        <div data-campo="hasta" className="min-w-0 min-[1025px]:col-span-3">
          <DateField label="Hasta *" etiquetaArriba separador="/" alto={ALTURA_CONTROL} value={form.hasta}
            clearable={false} disabled={cargando} min={form.desde || undefined}
            onChange={(v) => onCampo('hasta', v)}
            aria-invalid={errorVisible.hasta ? true : undefined}
            aria-describedby={errorVisible.hasta ? `${idBase}-hasta-e` : undefined} />
          <MensajeCampo id={`${idBase}-hasta-e`}>{errorVisible.hasta}</MensajeCampo>
        </div>

        <div data-campo="monto" className="min-w-0 min-[1025px]:col-span-8">
          <CampoMonto label="Monto con IVA" obligatorio value={form.montoTexto} disabled={cargando}
            onChange={(t) => onCampo('montoTexto', t)} error={errorVisible.monto} />
        </div>

        <div className="min-w-0 min-[1025px]:col-span-4">
          {/* Reserva el alto de la etiqueta para alinear el botón con el campo de monto. */}
          <span aria-hidden="true" className="hidden min-[768px]:block invisible text-sm min-[1025px]:text-xs mb-1">&nbsp;</span>
          <Button
            type="submit" loading={cargando} loadingText="Generando el listado"
            aria-disabled={(!puedeGenerar || cargando) || undefined}
            {...(motivo ? { 'aria-describedby': idMotivo } : {})}
            className={`w-full justify-center min-h-[44px] min-[768px]:min-h-14
                        ${!puedeGenerar && !cargando ? 'opacity-50 cursor-not-allowed' : ''}`}>
            {cargando ? 'Generando…' : 'Generar listado'}
          </Button>
          <div aria-live="polite">
            {motivo && <p id={idMotivo} className="mt-2 text-surface-300 text-sm min-[1025px]:text-xs font-body">{motivo}</p>}
          </div>
        </div>
      </form>
    </Card>
  )
}

/** Mensaje de error de un campo, dentro de una región aria-live siempre montada. */
function MensajeCampo({ id, children }) {
  return (
    <div aria-live="polite">
      {children && <p id={id} className="mt-1 text-red-400 text-sm min-[1025px]:text-xs font-body break-words">{children}</p>}
    </div>
  )
}
