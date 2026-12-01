import { app } from './config'

let apiPromise = null
let firestoreDb = null

// Lazily load the Firestore SDK so it is excluded from the initial bundle.
export const getFirestoreApi = async () => {
  if (!apiPromise) {
    apiPromise = import('firebase/firestore').then((api) => {
      if (!firestoreDb && app) firestoreDb = api.getFirestore(app)
      return api
    })
  }
  const api = await apiPromise
  return { api, db: firestoreDb }
}

export const isFirestoreReady = () => Boolean(app)
