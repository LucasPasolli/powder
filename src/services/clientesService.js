// src/services/clientesService.js
// Todas las operaciones de Cliente pasan por aquí.
// Los componentes React NO deben importar supabase directamente.

import { supabase } from '../lib/supabase'
import { buscarEnClientes } from '../lib/clientes'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function manejarError(operacion, error) {
  console.error(`[clientesService] ${operacion}:`, error.message)
  throw new Error(error.message)
}

// Convierte snake_case de PostgreSQL → camelCase que ya usan los componentes
function mapCliente(row) {
  if (!row) return null
  return {
    idCliente:      row.id_cliente,
    nombre:         row.nombre,
    apellido:       row.apellido,
    cuit:           row.cuit,
    domicilio:      row.domicilio,
    telefono:       row.telefono,
    mail:           row.mail,
    apodo:          row.apodo,
    nombreComercio: row.nombre_comercio,
    activo:         row.activo,
  }
}

// ─── Queries ──────────────────────────────────────────────────────────────────

/**
 * Devuelve todos los clientes activos, ordenados por apellido y nombre.
 * Equivale a: SELECT * FROM Cliente WHERE activo = 1 ORDER BY apellido, nombre
 */
export async function obtenerClientesActivos() {
  const { data, error } = await supabase
    .from('cliente')
    .select('*')
    .eq('activo', true)
    .order('apellido')
    .order('nombre')

  if (error) manejarError('obtenerClientesActivos', error)
  return data.map(mapCliente)
}

// ─── Catálogo en memoria (búsqueda insensible a tildes) ──────────────────────
//
// POR QUÉ NO `ilike` EN EL SERVIDOR: `ilike` distingue tildes («maria» no encuentra «María»),
// y cruzar nombre × apellido en cualquier orden exigía consultas extra. Con el catálogo de
// clientes activos en memoria la búsqueda es instantánea, insensible a tildes y mayúsculas,
// y admite cualquier orden de palabras (ver lib/clientes.js). El catálogo se pagina (Supabase
// devuelve como máximo 1000 filas por consulta), se comparte entre llamadas simultáneas y
// se invalida al crear, editar o desactivar un cliente.
//
// Escalabilidad: pensado para miles de clientes. Si el padrón crece a decenas de miles,
// pasar a una RPC con `unaccent` + `pg_trgm` manteniendo la firma de `buscarClientes`.

const TAMANO_PAGINA = 1000
const MAX_PAGINAS = 20            // tope de seguridad: 20.000 clientes
const VIGENCIA_CATALOGO_MS = 5 * 60 * 1000

/** @type {{datos: Array<ReturnType<typeof mapCliente>>, cargadoEn: number}|null} */
let catalogo = null
/** @type {Promise<Array<ReturnType<typeof mapCliente>>>|null} */
let catalogoEnCurso = null

/** Descarta el catálogo en memoria: la próxima búsqueda vuelve a consultar. */
export function invalidarCatalogoClientes() {
  catalogo = null
}

async function descargarCatalogo() {
  const filas = []
  for (let pagina = 0; pagina < MAX_PAGINAS; pagina += 1) {
    const desde = pagina * TAMANO_PAGINA
    const { data, error } = await supabase
      .from('cliente')
      .select('*')
      .eq('activo', true)
      .order('id_cliente')
      .range(desde, desde + TAMANO_PAGINA - 1)
    if (error) manejarError('buscarClientes(catalogo)', error)
    filas.push(...data)
    if (data.length < TAMANO_PAGINA) break
  }
  return filas.map(mapCliente)
}

async function obtenerCatalogo() {
  if (catalogo && Date.now() - catalogo.cargadoEn < VIGENCIA_CATALOGO_MS) return catalogo.datos
  if (!catalogoEnCurso) {
    catalogoEnCurso = descargarCatalogo()
      .then((datos) => { catalogo = { datos, cargadoEn: Date.now() }; return datos })
      .finally(() => { catalogoEnCurso = null })   // un error no se cachea: la próxima llamada reintenta
  }
  return catalogoEnCurso
}

/**
 * Busca clientes activos por ID exacto o por nombre / apellido / apodo / comercio.
 * Retorna { porId, porNombre } (misma forma de siempre) para que el componente decida cuál usar.
 *
 * La búsqueda por nombre ignora tildes y mayúsculas y no depende del orden de las palabras:
 * «sol», «maria» y «sol maria» encuentran a «María Sol».
 */
export async function buscarClientes(texto) {
  const textoLimpio = texto?.trim() ?? ''
  if (!textoLimpio) return { porId: [], porNombre: [] }

  const clientes = await obtenerCatalogo()

  const esId = /^\d+$/.test(textoLimpio)
  const id = esId ? parseInt(textoLimpio, 10) : null
  const porId = esId ? clientes.filter((c) => c.idCliente === id).slice(0, 1) : []

  return { porId, porNombre: buscarEnClientes(clientes, textoLimpio) }
}

/**
 * Devuelve un cliente por su ID.
 * Equivale a: SELECT * FROM Cliente WHERE idCliente = ?
 */
export async function obtenerClientePorId(idCliente) {
  const { data, error } = await supabase
    .from('cliente')
    .select('*')
    .eq('id_cliente', idCliente)
    .single()

  if (error) manejarError('obtenerClientePorId', error)
  return mapCliente(data)
}

// ─── Mutaciones ───────────────────────────────────────────────────────────────

/**
 * Crea un nuevo cliente. Devuelve el cliente creado con su ID asignado.
 * Equivale a: INSERT INTO Cliente (...) VALUES (...)
 */
export async function crearCliente(cliente) {
  const { data, error } = await supabase
    .from('cliente')
    .insert({
      nombre:          cliente.nombre,
      apellido:        cliente.apellido,
      apodo:           cliente.apodo           ?? null,
      nombre_comercio: cliente.nombreComercio  ?? null,
      cuit:            cliente.cuit            ?? null,
      domicilio:       cliente.domicilio       ?? null,
      telefono:        cliente.telefono        ?? null,
      mail:            cliente.mail            ?? null,
      activo:          true,
    })
    .select()
    .single()

  if (error) manejarError('crearCliente', error)
  invalidarCatalogoClientes()
  return mapCliente(data)
}

/**
 * Actualiza los datos de un cliente existente.
 * Equivale a: UPDATE Cliente SET ... WHERE idCliente = ?
 */
export async function actualizarCliente(idCliente, cliente) {
  const { error } = await supabase
    .from('cliente')
    .update({
      nombre:          cliente.nombre,
      apellido:        cliente.apellido,
      apodo:           cliente.apodo           ?? null,
      nombre_comercio: cliente.nombreComercio  ?? null,
      cuit:            cliente.cuit            ?? null,
      domicilio:       cliente.domicilio       ?? null,
      telefono:        cliente.telefono        ?? null,
      mail:            cliente.mail            ?? null,
    })
    .eq('id_cliente', idCliente)

  if (error) manejarError('actualizarCliente', error)
  invalidarCatalogoClientes()
}

/**
 * Baja lógica: marca el cliente como inactivo en lugar de borrarlo.
 * Equivale a: UPDATE Cliente SET activo = 0 WHERE idCliente = ?
 * Se usa baja lógica para preservar el historial de presupuestos.
 */
export async function desactivarCliente(idCliente) {
  const { error } = await supabase
    .from('cliente')
    .update({ activo: false })
    .eq('id_cliente', idCliente)

  if (error) manejarError('desactivarCliente', error)
  invalidarCatalogoClientes()
}