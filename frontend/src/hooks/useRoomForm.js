import { useCallback, useEffect, useState } from 'react'
import { api, apiPath, resolveRoomImg } from '../utils/api.js'
import { getAuthHeaders } from '../utils/authStorage.js'
import { ROOM_STATUS } from '../utils/constants.js'

const emptyForm = (defaultFacultyId = '') => ({
  name: '',
  faculty_id: defaultFacultyId ? String(defaultFacultyId) : '',
  category_id: '',
  capacity: '30',
  floor: '1',
  layout_type: 'klasikal',
  status: ROOM_STATUS.AVAILABLE,
  facilities: '',
  description: '',
  imgFile: null,
})

export function useRoomForm({ token, isRektorat, myFacultyId, faculties, categories, onSuccess }) {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingRoom, setEditingRoom] = useState(null)
  const [form, setForm] = useState(() => emptyForm(isRektorat ? '' : myFacultyId))
  const [previewUrl, setPreviewUrl] = useState(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  // Bersihkan object URL preview gambar saat berubah / unmount.
  useEffect(() => {
    return () => {
      if (previewUrl && previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(previewUrl)
      }
    }
  }, [previewUrl])

  const openCreateModal = useCallback(() => {
    setEditingRoom(null)
    const defaultCat = categories[0]?.category_id ?? categories[0]?.id ?? ''
    setForm({
      ...emptyForm(isRektorat ? (faculties[0]?.faculty_id ?? faculties[0]?.id ?? '') : myFacultyId),
      category_id: defaultCat ? String(defaultCat) : '',
    })
    setPreviewUrl(null)
    setFormError('')
    setModalOpen(true)
  }, [categories, faculties, isRektorat, myFacultyId])

  const openEditModal = useCallback(
    (room) => {
      setEditingRoom(room)
      const facId = room.faculty_id ?? room.faculty?.faculty_id ?? room.faculty?.id ?? myFacultyId
      const catId = room.category_id ?? room.category?.category_id ?? room.category?.id ?? ''
      const facList = Array.isArray(room.facilities)
        ? room.facilities.join(', ')
        : (room.facilities ?? '')

      setForm({
        name: room.name ?? '',
        faculty_id: isRektorat ? String(facId) : String(myFacultyId || facId),
        category_id: String(catId),
        capacity: String(room.capacity ?? 30),
        floor: String(room.floor ?? 1),
        layout_type: room.layout_type || 'klasikal',
        status:
          room.status === ROOM_STATUS.UNAVAILABLE || room.status === 'tidak_tersedia'
            ? ROOM_STATUS.UNAVAILABLE
            : ROOM_STATUS.AVAILABLE,
        facilities: facList,
        description: room.description ?? '',
        imgFile: null,
      })
      setPreviewUrl(resolveRoomImg(room))
      setFormError('')
      setModalOpen(true)
    },
    [isRektorat, myFacultyId],
  )

  const handleFileChange = useCallback(
    (e) => {
      const file = e.target.files?.[0] || null
      setForm((prev) => ({ ...prev, imgFile: file }))
      if (file) {
        setPreviewUrl(URL.createObjectURL(file))
      } else {
        setPreviewUrl(editingRoom ? resolveRoomImg(editingRoom) : null)
      }
    },
    [editingRoom],
  )

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault()
      setFormError('')

      if (!form.name.trim()) {
        setFormError('Nama ruangan wajib diisi.')
        return
      }
      if (isRektorat && !form.faculty_id) {
        setFormError('Fakultas wajib dipilih.')
        return
      }
      if (!form.category_id) {
        setFormError('Kategori ruangan wajib dipilih.')
        return
      }
      if (!Number(form.capacity) || Number(form.capacity) < 1) {
        setFormError('Kapasitas minimal 1 orang.')
        return
      }
      if (!Number(form.floor) || Number(form.floor) < 1) {
        setFormError('Lantai minimal 1.')
        return
      }

      const resolvedFacultyId = isRektorat
        ? form.faculty_id
        : String(myFacultyId || form.faculty_id || '')
      const payload = new FormData()
      payload.append('name', form.name.trim())
      if (resolvedFacultyId) {
        payload.append('faculty_id', resolvedFacultyId)
      }
      payload.append('category_id', form.category_id)
      payload.append('capacity', String(Number(form.capacity)))
      payload.append('floor', String(Number(form.floor)))
      payload.append('layout_type', form.layout_type)
      payload.append('status', form.status)
      payload.append('facilities', form.facilities.trim())
      payload.append('description', form.description.trim())
      if (form.imgFile) {
        payload.append('img', form.imgFile)
      }

      setSaving(true)
      try {
        const headers = getAuthHeaders(token)
        if (editingRoom) {
          const roomId = editingRoom.room_id ?? editingRoom.id
          payload.append('_method', 'PUT')
          await api.post(apiPath(`/rooms/${roomId}`), payload, { headers })
        } else {
          await api.post(apiPath('/rooms'), payload, { headers })
        }

        setModalOpen(false)
        await onSuccess?.(
          editingRoom
            ? `Ruangan "${form.name.trim()}" berhasil diperbarui.`
            : `Ruangan "${form.name.trim()}" berhasil ditambahkan.`,
        )
      } catch (err) {
        const firstValidation = err.response?.data?.errors
          ? Object.values(err.response.data.errors).flat()[0]
          : null
        setFormError(
          firstValidation ||
            err.response?.data?.message ||
            'Gagal menyimpan data ruangan. Pastikan endpoint CRUD ruangan di backend tersedia.',
        )
      } finally {
        setSaving(false)
      }
    },
    [editingRoom, form, isRektorat, myFacultyId, onSuccess, token],
  )

  return {
    modalOpen,
    setModalOpen,
    editingRoom,
    form,
    setForm,
    previewUrl,
    formError,
    saving,
    openCreateModal,
    openEditModal,
    handleFileChange,
    handleSubmit,
  }
}
