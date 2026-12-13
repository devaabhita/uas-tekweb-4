import { useCallback, useState } from 'react'

export function useDeleteConfirm() {
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const confirmDelete = useCallback(
    async (onConfirm) => {
      if (!deleteTarget) return
      setDeleting(true)
      try {
        await onConfirm(deleteTarget)
      } finally {
        setDeleteTarget(null)
        setDeleting(false)
      }
    },
    [deleteTarget],
  )

  return {
    deleteTarget,
    setDeleteTarget,
    deleting,
    confirmDelete,
  }
}
