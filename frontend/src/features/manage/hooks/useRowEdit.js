import React, { useState } from 'react'

const useRowEdit = () => {
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);

  const startEdit = (id, data) => {
    setEditingId(id);
    setDraft(data);
  };

  const resetEdit = () => {
    setEditingId(null);
    setDraft(null);
  }

  const updateDraft = (field, value) => {
    setDraft((prev) => ({
      ...prev,
      [field]: value
    }));
  }

  const isEditing = (id) => editingId === id;

  return {
    editingId,
    draft,
    setDraft,
    startEdit,
    resetEdit,
    updateDraft,
    isEditing
  }
}

export default useRowEdit;