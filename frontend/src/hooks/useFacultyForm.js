import { useCallback, useState } from 'react'
import { api, apiPath } from '../utils/api.js'
import { getAuthHeaders } from '../utils/authStorage.js'

const emptyForm = { name: '', code: '', building: '' }

export function useFacultyForm({ token, onSuccess }) {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingFaculty, setEditingFaculty] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  const openCreateModal = useCallback(() => {
    setEditingFaculty(null)
    setForm(emptyForm)
    setFormError('')
    setModalOpen(true)
  }, [])

  const openEditModal = useCallback((fac) => {
    setEditingFaculty(fac)
    setForm({
      name: fac.name ?? '',
      code: fac.code ?? '',
      building: fac.building ?? '',
    })
    setFormError('')
    setModalOpen(true)
  }, [])

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault()
      setFormError('')

      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        building: form.building.trim(),
      }

      if (!payload.name || !payload.code || !payload.building) {
        setFormError('Nama fakultas, kode singkatan, dan nama gedung wajib diisi.')
        return
      }

      setSaving(true)
      try {
        const headers = getAuthHeaders(token)
        if (editingFaculty) {
          const fid = editingFaculty.faculty_id ?? editingFaculty.id
          await api.put(apiPath(`/faculties/${fid}`), payload, { headers })
        } else {
          await api.post(apiPath('/faculties'), payload, { headers })
        }

        setModalOpen(false)
        await onSuccess?.(
          editingFaculty
            ? `Data ${payload.code} (${payload.name}) berhasil diperbarui.`
            : `Fakultas ${payload.code} berhasil ditambahkan.`,
        )
      } catch (err) {
        const firstValidation = err.response?.data?.errors
          ? Object.values(err.response.data.errors).flat()[0]
          : null
        setFormError(
          firstValidation || err.response?.data?.message || 'Gagal menyimpan data fakultas.',
        )
      } finally {
        setSaving(false)
      }
    },
    [editingFaculty, form, onSuccess, token],
  )

  return {
    modalOpen,
    setModalOpen,
    editingFaculty,
    form,
    setForm,
    formError,
    saving,
    openCreateModal,
    openEditModal,
    handleSubmit,
  }
}
