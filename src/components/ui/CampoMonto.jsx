// src/components/ui/CampoMonto.jsx
// Campo de monto en pesos con formato regional es-AR mientras se escribe.
//
//  · «$» fijo a la izquierda (decorativo: el rótulo ya dice que es un monto en pesos).
//  · Miles con punto y decimales con coma («1.500,50»); hasta 2 decimales y 10 dígitos enteros.
//  · Rechaza letras, símbolos y negativos al escribir o pegar.
//  · Teclado numérico en mobile (`inputMode="decimal"`). Si el teclado sólo ofrece «.», el punto
//    tecleado se interpreta como separador decimal.
//  · El cursor se conserva al reformatear (no salta al final).
//  · Es el campo de mayor jerarquía del formulario: más alto y con tipografía mayor.
//
// `onChange` recibe el TEXTO ya formateado (no el evento). Ese texto es compatible con
// `parsearCentesimas`, así que la validación y el cálculo no cambian.

import { useId, useRef } from 'react'
import { formatearMonto, MAX_LARGO_MONTO, posicionCursor } from '../../lib/formatoMonto'
import { CLASE_ETIQUETA } from './controles'

/**
 * @param {object} props
 * @param {string} props.label                Rótulo visible (sin « *»; se agrega con `obligatorio`).
 * @param {string} props.value                Texto formateado, p. ej. «1.500,50».
 * @param {(texto: string) => void} props.onChange
 * @param {boolean} [props.obligatorio]
 * @param {string} [props.error]
 * @param {boolean} [props.disabled]
 * @param {string} [props.id]
 */
export default function CampoMonto({ label, value, onChange, obligatorio = false, error = '', disabled = false, id, ...rest }) {
  const autoId = useId()
  const idCampo = id ?? autoId
  const idError = `${idCampo}-error`
  const inputRef = useRef(/** @type {HTMLInputElement|null} */ (null))

  const alCambiar = (e) => {
    const el = e.target
    let crudo = el.value
    let cursor = el.selectionStart ?? crudo.length

    // Teclado sin coma: el «.» recién tecleado hace de separador decimal (si aún no hay coma).
    if (e.nativeEvent?.data === '.' && cursor > 0 && crudo[cursor - 1] === '.' && !crudo.includes(',')) {
      crudo = `${crudo.slice(0, cursor - 1)},${crudo.slice(cursor)}`
    }

    const formateado = formatearMonto(crudo)
    const nuevoCursor = posicionCursor(crudo, cursor, formateado)
    onChange(formateado)

    // Tras el render controlado, se restituye el cursor (también cuando se rechazó un carácter).
    requestAnimationFrame(() => {
      const actual = inputRef.current
      if (actual && document.activeElement === actual) actual.setSelectionRange(nuevoCursor, nuevoCursor)
    })
  }

  return (
    <div className="space-y-1">
      <label htmlFor={idCampo} className={CLASE_ETIQUETA}>
        {label}{obligatorio ? ' *' : ''}<span className="sr-only"> en pesos</span>
      </label>
      <div className="relative">
        <span aria-hidden="true"
          className="absolute left-4 top-1/2 -translate-y-1/2 text-surface-300 text-xl font-mono pointer-events-none select-none">
          $
        </span>
        <input
          {...rest}
          id={idCampo} ref={inputRef} type="text" value={value} disabled={disabled}
          inputMode="decimal" enterKeyHint="go" autoComplete="off" spellCheck={false}
          maxLength={MAX_LARGO_MONTO} placeholder="0,00"
          aria-invalid={error ? true : undefined} aria-describedby={error ? idError : undefined}
          onChange={alCambiar}
          className={`w-full h-14 pl-10 pr-4 bg-surface-700 border-2 rounded-xl text-white text-xl font-mono font-semibold
                      tabular-nums text-right placeholder-surface-500 focus:outline-none focus:ring-2 transition-all duration-200
                      disabled:opacity-50 disabled:cursor-not-allowed
                      ${error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/30' : 'border-surface-600 focus:border-brand-500 focus:ring-brand-500/30'}`}
        />
      </div>
      <div aria-live="polite">
        {error && <p id={idError} className="text-red-400 text-sm min-[1025px]:text-xs font-body break-words">{error}</p>}
      </div>
    </div>
  )
}
