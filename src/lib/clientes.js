// src/lib/clientes.js
// Lógica PURA de clientes (sin React, sin BD, sin DOM): formato del nombre y búsqueda.
//
//  · formatearNombreCliente → «Nombre Apellido» EXACTAMENTE como está registrado (sin tocar mayúsculas,
//    tildes ni espacios). Fuente única para pantalla, resultados y PDF.
//  · buscarEnClientes       → búsqueda insensible a tildes y mayúsculas, en cualquier orden
//    de palabras («sol», «maria» y «sol maria» encuentran a «María Sol»).

const MAX_TOKENS = 5
export const MAX_RESULTADOS_BUSQUEDA = 100

/** Minúsculas, sin tildes ni diéresis y con espacios colapsados («Núñez» → «nunez»). */
export function normalizarTexto(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Nombre visible de un cliente: «Nombre Apellido» EXACTAMENTE como está registrado.
 * No cambia mayúsculas, minúsculas, tildes ni espacios internos: «MARIA SOL» se lista «MARIA SOL».
 * Lo único que hace es unir ambos campos con un espacio y omitir el que esté vacío.
 * @param {{nombre?: string|null, apellido?: string|null}|null|undefined} cliente
 */
export function formatearNombreCliente(cliente) {
  if (!cliente) return ''
  return [cliente.nombre, cliente.apellido]
    .map((parte) => String(parte ?? '').trim())
    .filter(Boolean)
    .join(' ')
}

/** Quita caracteres con significado en filtros (, ( ) % * " ' \ _ : ; &) antes de buscar. */
export const depurarBusquedaCliente = (t) => String(t ?? '').replace(/[,()%*"'\\_:;&]/g, ' ').replace(/\s+/g, ' ').trim()

/** ¿La consulta amerita buscar? Cualquier texto no vacío tras depurarlo. */
export const consultaBuscable = (t) => depurarBusquedaCliente(t) !== ''

/** Palabras de la consulta, normalizadas. Cada una debe aparecer en el cliente. */
export function tokensDeBusqueda(texto) {
  return normalizarTexto(depurarBusquedaCliente(texto)).split(' ').filter(Boolean).slice(0, MAX_TOKENS)
}

const camposBuscables = (c) => normalizarTexto([c.nombre, c.apellido, c.apodo, c.nombreComercio].filter(Boolean).join(' '))

/**
 * Filtra y ordena clientes por relevancia. Una palabra que COMIENZA una palabra del cliente
 * pesa más que una que aparece en el medio; a igual relevancia, orden por apellido y nombre.
 *
 * @template {{nombre?:string|null, apellido?:string|null, apodo?:string|null, nombreComercio?:string|null}} C
 * @param {C[]} clientes
 * @param {string} texto
 * @param {number} [limite]
 * @returns {C[]}
 */
export function buscarEnClientes(clientes, texto, limite = MAX_RESULTADOS_BUSQUEDA) {
  const tokens = tokensDeBusqueda(texto)
  if (tokens.length === 0) return []

  const candidatos = []
  for (const c of clientes) {
    const pajar = camposBuscables(c)
    if (!tokens.every((t) => pajar.includes(t))) continue
    const palabras = pajar.split(' ')
    const penalidad = tokens.reduce((n, t) => n + (palabras.some((p) => p.startsWith(t)) ? 0 : 1), 0)
    candidatos.push({ c, penalidad, apellido: normalizarTexto(c.apellido), nombre: normalizarTexto(c.nombre) })
  }

  candidatos.sort((a, b) =>
    a.penalidad - b.penalidad || a.apellido.localeCompare(b.apellido, 'es') || a.nombre.localeCompare(b.nombre, 'es'))
  return candidatos.slice(0, limite).map((x) => x.c)
}
