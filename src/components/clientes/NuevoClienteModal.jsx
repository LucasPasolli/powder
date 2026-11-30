// src/components/clientes/NuevoClienteModal.jsx
// Alta rápida de cliente (modal). Extraído del Presupuestador sin cambios de comportamiento:
// lo usa el buscador compartido (BuscadorCliente) cuando se habilita «Crear cliente nuevo».
import { useState, useEffect } from 'react'
import { crearCliente } from '../../services/clientesService'
import { Button, Modal, Input } from '../ui'

const cap = (s) => s ? s.trim().charAt(0).toUpperCase() + s.trim().slice(1) : ''

export default function NuevoClienteModal({ open, onClose, onCreated }) {
  const empty = { nombre: '', apellido: '', cuit: '', domicilio: '', telefono: '', mail: '', apodo: '', nombreComercio: '' }
  const [form, setForm]     = useState(empty)
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => { if (!open) { setForm(empty); setErrors({}) } }, [open])

  function set(k, v) { setForm(p => ({ ...p, [k]: v })) }

  function setField(k, v) {
    let val = v
    if (k === 'cuit')     val = v.replace(/[^0-9-]/g, '')
    if (k === 'telefono') val = v.replace(/[^0-9]/g, '')
    setForm(p => ({ ...p, [k]: val }))
  }

  async function guardar() {
    const e = {}
    if (!form.nombre.trim())   e.nombre   = 'Requerido'
    if (!form.apellido.trim()) e.apellido = 'Requerido'
    setErrors(e)
    if (Object.keys(e).length) return

    const nombre         = cap(form.nombre)
    const apellido       = cap(form.apellido)
    const apodo          = cap(form.apodo)
    const nombreComercio = cap(form.nombreComercio)
    const domicilio      = form.domicilio.replace(/\b\w/g, c => c.toUpperCase())

    setSaving(true)
    try {
      const cliente = await crearCliente({
        nombre, apellido,
        cuit:           form.cuit     || null,
        domicilio:      domicilio     || null,
        telefono:       form.telefono || null,
        mail:           form.mail     || null,
        apodo:          apodo         || null,
        nombreComercio: nombreComercio || null,
      })
      onClose()
      setTimeout(() => onCreated(cliente), 0)
    } catch (err) {
      setErrors({ general: err.message })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Nuevo Cliente">
      <div className="space-y-4">
        {errors.general && (
          <div role="alert" className="text-red-400 text-sm min-[1025px]:text-xs break-words bg-red-500/10 border border-red-500/30 rounded-xl px-3 py-2">
            {errors.general}
          </div>
        )}
        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-3">
          <Input label="Nombre *"   value={form.nombre}   onChange={e => set('nombre', e.target.value)}   error={errors.nombre}   placeholder="Juan" />
          <Input label="Apellido *" value={form.apellido} onChange={e => set('apellido', e.target.value)} error={errors.apellido} placeholder="García" />
        </div>
        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-3">
          <Input label="Apodo"          value={form.apodo}         onChange={e => set('apodo', e.target.value)}         placeholder="Apodo o alias" />
          <Input label="Nombre comercio" value={form.nombreComercio} onChange={e => set('nombreComercio', e.target.value)} placeholder="Nombre del local" />
        </div>
        <Input label="CUIT" value={form.cuit} type="tel" inputMode="numeric" pattern="[0-9-]*"
          onChange={e => setField('cuit', e.target.value)} placeholder="20-12345678-9"  />
        <Input label="Domicilio" value={form.domicilio} onChange={e => set('domicilio', e.target.value)} placeholder="Av. Siempreviva 742" />
        <div className="grid grid-cols-1 min-[480px]:grid-cols-2 gap-3">
          <Input label="Teléfono" value={form.telefono} type="tel" inputMode="numeric" pattern="[0-9+\-() ]*"
            onChange={e => setField('telefono', e.target.value)} placeholder="3510000000"  />
          <Input label="Email" value={form.mail} onChange={e => set('mail', e.target.value)} placeholder="email@ejemplo.com" />
        </div>
        <div className="flex gap-2 pt-2">
          <Button variant="secondary" className="flex-1 max-[1024px]:justify-center min-h-[44px] min-[1025px]:min-h-0" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button className="flex-1 max-[1024px]:justify-center min-h-[44px] min-[1025px]:min-h-0" onClick={guardar} disabled={saving}>{saving ? 'Creando…' : 'Crear Cliente'}</Button>
        </div>
      </div>
    </Modal>
  )
}
