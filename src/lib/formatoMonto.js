// src/lib/formatoMonto.js
// Formato de ENTRADA de un monto en pesos (formato regional es-AR): miles con punto y
// decimales con coma, mientras se escribe. Lógica PURA, sin React ni DOM.
//
// El texto resultante es compatible con `parsearCentesimas` (lib/pagoSplit): «1.500,50»,
// «12», «0,5». Por eso el cálculo de «Facturar por monto» no cambia.

export const MAX_ENTEROS = 10      // 9.999.999.999,99 = MONTO_MAX_CENTAVOS
export const MAX_DECIMALES = 2
/** Largo máximo del texto: 10 dígitos + 3 puntos + coma + 2 decimales. */
export const MAX_LARGO_MONTO = 16

/**
 * Limpia y formatea lo escrito. Descarta letras, signos (negativos incluidos) y símbolos.
 * La primera coma es el separador decimal; los puntos escritos se ignoran (los pone el formato).
 * @param {string} crudo
 */
export function formatearMonto(crudo) {
  const s = String(crudo ?? '')
  const iComa = s.indexOf(',')
  const hayComa = iComa !== -1
  const enteros = (hayComa ? s.slice(0, iComa) : s).replace(/\D/g, '')
  const decimales = hayComa ? s.slice(iComa + 1).replace(/\D/g, '').slice(0, MAX_DECIMALES) : ''

  let ent = enteros.replace(/^0+(?=\d)/, '').slice(0, MAX_ENTEROS)
  if (ent === '' && hayComa) ent = '0'
  const miles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return hayComa ? `${miles},${decimales}` : miles
}

/**
 * Posición del cursor en `formateado` que deja el mismo número de dígitos/coma a su izquierda
 * que había en `crudo` hasta `cursorCrudo`. Evita que el cursor salte al reformatear.
 * @param {string} crudo
 * @param {number} cursorCrudo
 * @param {string} formateado
 */
export function posicionCursor(crudo, cursorCrudo, formateado) {
  const objetivo = formatearMonto(String(crudo).slice(0, cursorCrudo)).replace(/\./g, '').length
  if (objetivo === 0) return 0
  let vistos = 0
  for (let i = 0; i < formateado.length; i += 1) {
    if (formateado[i] !== '.') vistos += 1
    if (vistos === objetivo) return i + 1
  }
  return formateado.length
}
