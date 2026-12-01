import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getFirestoreApi } from '../firebase/firestore'

const COLLECTION = 'users'

const normalize = (id, d) => ({
  id,
  uid: d.uid || id,
  name: d.name || 'Unknown member',
  email: d.email || '',
  role: d.role || 'student',
  active: d.active !== false,
  photoURL: d.photoURL || '',
  createdAt: d.createdAt || null,
})

export const useUsersStore = defineStore('users', () => {
  const users = ref([])
  const loading = ref(false)
  const loaded = ref(false)
  const saving = ref(false)
  const error = ref('')

  const fetchUsers = async () => {
    loading.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      const snap = await api.getDocs(api.collection(db, COLLECTION))
      users.value = snap.docs
        .map(d => normalize(d.id, d.data()))
        .sort((a, b) => a.name.localeCompare(b.name))
      loaded.value = true
    } catch (e) {
      error.value = e?.message || 'Unable to load users.'
      throw e
    } finally {
      loading.value = false
    }
  }

  const updateRole = async (id, role) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      await api.updateDoc(api.doc(db, COLLECTION, id), {
        role,
        updatedAt: api.serverTimestamp(),
      })
      const target = users.value.find(u => u.id === id)
      if (target) target.role = role
    } catch (e) {
      error.value = e?.message || 'Unable to update role.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const updateActive = async (id, active) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      await api.updateDoc(api.doc(db, COLLECTION, id), {
        active,
        updatedAt: api.serverTimestamp(),
      })
      const target = users.value.find(u => u.id === id)
      if (target) target.active = active
    } catch (e) {
      error.value = e?.message || 'Unable to update status.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const removeUser = async (id) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      await api.deleteDoc(api.doc(db, COLLECTION, id))
      users.value = users.value.filter(u => u.id !== id)
    } catch (e) {
      error.value = e?.message || 'Unable to delete user.'
      throw e
    } finally {
      saving.value = false
    }
  }

  return { users, loading, loaded, saving, error, fetchUsers, updateRole, updateActive, removeUser }
})
