import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth'
import { auth, app, googleProvider, isFirebaseConfigured } from '../firebase/config'
import { getFirestoreApi } from '../firebase/firestore'

const USERS = 'users'
const DEFAULT_ROLE = 'student'

const messageFor = (e) => {
  const code = e?.code || ''
  const map = {
    'auth/invalid-email': 'That email address looks invalid.',
    'auth/user-disabled': 'This account has been disabled.',
    'auth/user-not-found': 'Incorrect email or password.',
    'auth/wrong-password': 'Incorrect email or password.',
    'auth/invalid-credential': 'Incorrect email or password.',
    'auth/email-already-in-use': 'An account with this email already exists.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/missing-password': 'Please enter your password.',
    'auth/popup-closed-by-user': 'Google sign-in was cancelled.',
    'auth/cancelled-popup-request': 'Google sign-in was cancelled.',
    'auth/popup-blocked': 'Popup was blocked. Please allow popups and try again.',
    'auth/account-exists-with-different-credential': 'This email is linked to a different sign-in method.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled in your Firebase project.',
    'auth/network-request-failed': 'Network error. Check your connection and try again.',
    'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
    'permission-denied': 'You do not have permission to perform this action.',
    'unavailable': 'Service temporarily unavailable. Please try again.',
    'failed-precondition': 'The database is not ready yet. Please try again shortly.',
  }
  return map[code] || e?.message || 'Something went wrong. Please try again.'
}

const deriveName = (u) => u.displayName || (u.email ? u.email.split('@')[0] : 'Member')

export const useAuthStore = defineStore('auth', () => {
  const firebaseUser = ref(null)
  const profile = ref(null)
  const initialized = ref(false)
  const loading = ref(false)
  const error = ref('')

  const user = computed(() => {
    const u = firebaseUser.value
    if (!u) return null
    const p = profile.value && profile.value.uid === u.uid ? profile.value : null
    return {
      id: u.uid,
      name: p?.name || deriveName(u),
      email: u.email || p?.email || '',
      role: p?.role || DEFAULT_ROLE,
      photoURL: u.photoURL || p?.photoURL || null,
    }
  })

  const isAuthenticated = computed(() => Boolean(firebaseUser.value))
  const isTeacher = computed(() => ['teacher', 'administrator'].includes(user.value?.role))
  const isAdmin = computed(() => user.value?.role === 'administrator')
  const initials = computed(() =>
    (user.value?.name || '')
      .split(' ')
      .map(w => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
  )

  /* ---------------- Firestore profile helpers ---------------- */
  let hydrateToken = 0
  let registering = false

  const fallbackProfile = (u) => ({
    uid: u.uid,
    name: deriveName(u),
    email: u.email || '',
    role: DEFAULT_ROLE,
    photoURL: u.photoURL || '',
  })

  const buildUserDoc = (u, overrides, timestamp) => ({
    uid: u.uid,
    name: (overrides.name || deriveName(u)).slice(0, 80),
    email: u.email || '',
    role: DEFAULT_ROLE,
    photoURL: u.photoURL || '',
    active: true,
    createdAt: timestamp(),
    updatedAt: timestamp(),
  })

  const readUserDocument = async (u) => {
    const { api, db } = await getFirestoreApi()
    const snap = await api.getDoc(api.doc(db, USERS, u.uid))
    return snap.exists() ? { uid: snap.id, ...snap.data() } : null
  }

  const createUserDocument = async (u, overrides = {}) => {
    const { api, db } = await getFirestoreApi()
    const data = buildUserDoc(u, overrides, api.serverTimestamp)
    await api.setDoc(api.doc(db, USERS, u.uid), data)
    return { ...data, uid: u.uid }
  }

  const ensureUserDocument = async (u) => {
    const existing = await readUserDocument(u)
    return existing || createUserDocument(u)
  }

  const hydrateProfile = async (u, { create = true } = {}) => {
    const token = ++hydrateToken
    if (!u) {
      profile.value = null
      return
    }
    if (!app) {
      profile.value = fallbackProfile(u)
      return
    }
    try {
      const data = create ? await ensureUserDocument(u) : await readUserDocument(u)
      if (token !== hydrateToken) return
      profile.value = data || fallbackProfile(u)
    } catch (e) {
      if (token !== hydrateToken) return
      error.value = messageFor(e)
      profile.value = fallbackProfile(u)
    }
  }

  /* ---------------- Session bootstrap ---------------- */
  let started = false
  let resolveReady
  const ready = new Promise((resolve) => { resolveReady = resolve })

  const init = () => {
    if (started) return ready
    started = true

    if (!isFirebaseConfigured || !auth) {
      initialized.value = true
      resolveReady()
      return ready
    }

    onAuthStateChanged(
      auth,
      async (u) => {
        firebaseUser.value = u
        await hydrateProfile(u, { create: !registering })
        initialized.value = true
        resolveReady()
      },
      (e) => {
        error.value = messageFor(e)
        initialized.value = true
        resolveReady()
      },
    )
    return ready
  }

  const ensureReady = async () => {
    if (!initialized.value) init()
    await ready
  }

  const requireAuth = () => {
    if (!auth) throw new Error('Firebase is not configured. Add your credentials to .env.')
    return auth
  }

  /* ---------------- Actions ---------------- */
  const login = async (email, password) => {
    loading.value = true
    error.value = ''
    try {
      const { user: signedIn } = await signInWithEmailAndPassword(requireAuth(), email.trim(), password)
      await hydrateProfile(signedIn)
    } catch (e) {
      error.value = messageFor(e)
      throw e
    } finally {
      loading.value = false
    }
  }

  const register = async (name, email, password) => {
    loading.value = true
    error.value = ''
    registering = true
    try {
      const { user: created } = await createUserWithEmailAndPassword(
        requireAuth(),
        email.trim(),
        password,
      )
      const displayName = name?.trim()
      if (displayName) await updateProfile(created, { displayName })

      if (app) {
        // Write a clean profile with the supplied name (this wins any create race).
        await createUserDocument(created, { name: displayName })
        await hydrateProfile(created, { create: false })
      } else {
        firebaseUser.value = created
      }
    } catch (e) {
      error.value = messageFor(e)
      throw e
    } finally {
      registering = false
      loading.value = false
    }
  }

  const loginWithGoogle = async () => {
    loading.value = true
    error.value = ''
    try {
      const { user: signedIn } = await signInWithPopup(requireAuth(), googleProvider)
      await hydrateProfile(signedIn)
    } catch (e) {
      error.value = messageFor(e)
      throw e
    } finally {
      loading.value = false
    }
  }

  const resetPassword = async (email) => {
    if (!email?.trim()) {
      error.value = 'Enter your email address first.'
      throw new Error('missing-email')
    }
    loading.value = true
    error.value = ''
    try {
      await sendPasswordResetEmail(requireAuth(), email.trim())
    } catch (e) {
      error.value = messageFor(e)
      throw e
    } finally {
      loading.value = false
    }
  }

  const logout = async () => {
    error.value = ''
    profile.value = null
    if (!auth) return
    await signOut(auth)
    firebaseUser.value = null
  }

  const clearError = () => { error.value = '' }

  return {
    firebaseUser, user, profile, isAuthenticated, isTeacher, isAdmin, initials,
    initialized, loading, error,
    init, ensureReady, login, register, loginWithGoogle, resetPassword, logout, clearError,
  }
})
