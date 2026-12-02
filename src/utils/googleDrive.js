const CLIENT_ID = import.meta.env.VITE_GOOGLE_OAUTH_CLIENT_ID
const API_KEY = import.meta.env.VITE_GOOGLE_API_KEY
const SCOPE = import.meta.env.VITE_GOOGLE_DRIVE_SCOPE
  || 'https://www.googleapis.com/auth/drive.file'
const GIS_URL = 'https://accounts.google.com/gsi/client'
const API_BASE = 'https://www.googleapis.com/drive/v3/files'
const UPLOAD_URL = 'https://www.googleapis.com/upload/drive/v3/files'

const FOLDERS = {
  audio: import.meta.env.VITE_GOOGLE_DRIVE_AUDIO_FOLDER_ID,
  pdf: import.meta.env.VITE_GOOGLE_DRIVE_PDF_FOLDER_ID,
}

let gisPromise = null
let tokenClient = null
let accessToken = ''
let tokenExpiresAt = 0
let tokenResolve = null
let tokenReject = null

const loadGis = () => {
  if (window.google?.accounts?.oauth2) return Promise.resolve()
  if (gisPromise) return gisPromise
  gisPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = GIS_URL
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      gisPromise = null
      reject(new Error('Unable to load Google authorization. Check your connection and try again.'))
    }
    document.head.appendChild(script)
  })
  return gisPromise
}

const handleToken = (response) => {
  if (!tokenResolve || !tokenReject) return
  const resolve = tokenResolve
  const reject = tokenReject
  tokenResolve = null
  tokenReject = null
  if (!response || response.error) {
    reject(new Error(
      response?.error_description || response?.error || 'Google authorization failed.',
    ))
    return
  }
  accessToken = response.access_token
  tokenExpiresAt = Date.now() + (Number(response.expires_in) || 3600) * 1000
  resolve(accessToken)
}

const handleTokenError = (error) => {
  if (!tokenReject) return
  const reject = tokenReject
  tokenResolve = null
  tokenReject = null
  reject(new Error(error?.message || 'Google authorization was closed.'))
}

const createTokenClient = () => {
  if (!window.google?.accounts?.oauth2) return null
  if (!tokenClient) {
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPE,
      callback: handleToken,
      error_callback: handleTokenError,
    })
  }
  return tokenClient
}

export const preloadGoogleDrive = () => {
  if (!CLIENT_ID) return
  loadGis()
    .then(() => createTokenClient())
    .catch(() => {})
}

export const isDriveConfigured = (type) => Boolean(CLIENT_ID && FOLDERS[type])

export const driveFileId = (value) => {
  if (!value) return ''
  const match = String(value).match(/\/d\/([-\w]+)/) || String(value).match(/[?&]id=([-\w]+)/)
  return match ? match[1] : ''
}

export const drivePreviewUrl = (fileId) => `https://drive.google.com/file/d/${fileId}/preview`

const clearToken = () => {
  accessToken = ''
  tokenExpiresAt = 0
}

const getAccessToken = async () => {
  if (accessToken && Date.now() < tokenExpiresAt - 60_000) return accessToken
  if (!CLIENT_ID) {
    throw new Error('Google Drive is not configured. Add VITE_GOOGLE_OAUTH_CLIENT_ID and restart the app.')
  }
  await loadGis()
  const client = createTokenClient()
  if (!client) throw new Error('Google authorization is unavailable.')

  return new Promise((resolve, reject) => {
    tokenResolve = resolve
    tokenReject = reject
    try {
      client.requestAccessToken({ prompt: '' })
    } catch (error) {
      tokenResolve = null
      tokenReject = null
      reject(error)
    }
  })
}

const errorFromXhr = (xhr, action) => {
  let data = null
  try {
    data = JSON.parse(xhr.responseText)
  } catch {
    // The response may be empty for some errors.
  }
  const message = data?.error?.message || `Google Drive ${action} failed (${xhr.status}).`
  return Object.assign(new Error(message), { status: xhr.status })
}

const initiateUpload = ({ file, folderId, token }) => new Promise((resolve, reject) => {
  const query = new URLSearchParams({
    uploadType: 'resumable',
    supportsAllDrives: 'true',
    fields: 'id,name,mimeType',
  })
  if (API_KEY) query.set('key', API_KEY)
  const xhr = new XMLHttpRequest()
  xhr.open('POST', `${UPLOAD_URL}?${query}`)
  xhr.setRequestHeader('Authorization', `Bearer ${token}`)
  xhr.setRequestHeader('Content-Type', 'application/json; charset=UTF-8')
  xhr.setRequestHeader('X-Upload-Content-Type', file.type || 'application/octet-stream')
  xhr.setRequestHeader('X-Upload-Content-Length', String(file.size))
  xhr.onload = () => {
    if (xhr.status >= 200 && xhr.status < 300) {
      const match = xhr.getAllResponseHeaders().match(/^location:\s*(.+)$/im)
      if (match) {
        resolve(match[1].trim())
        return
      }
      reject(new Error('Google Drive did not return an upload session.'))
      return
    }
    reject(errorFromXhr(xhr, 'upload start'))
  }
  xhr.onerror = () => reject(new Error('Network error while starting the Google Drive upload.'))
  xhr.send(JSON.stringify({
    name: file.name,
    mimeType: file.type || undefined,
    parents: [folderId],
  }))
})

const uploadToDrive = ({ file, folderId, token, onProgress }) => new Promise((resolve, reject) => {
  initiateUpload({ file, folderId, token })
    .then((sessionUrl) => {
      const xhr = new XMLHttpRequest()
      xhr.open('PUT', sessionUrl)
      xhr.setRequestHeader('Authorization', `Bearer ${token}`)
      xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream')
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && onProgress) {
          onProgress(Math.round((event.loaded / event.total) * 100))
        }
      }
      xhr.onload = () => {
        let data = null
        try {
          data = JSON.parse(xhr.responseText)
        } catch {
          // The response may be empty for some errors.
        }
        if (xhr.status >= 200 && xhr.status < 300 && data?.id) {
          resolve(data)
          return
        }
        reject(errorFromXhr(xhr, 'upload'))
      }
      xhr.onerror = () => reject(new Error('Network error while uploading to Google Drive.'))
      xhr.send(file)
    })
    .catch(reject)
})

const makeViewable = async (fileId, token) => {
  const query = new URLSearchParams({ supportsAllDrives: 'true' })
  if (API_KEY) query.set('key', API_KEY)
  const response = await fetch(
    `${API_BASE}/${encodeURIComponent(fileId)}/permissions?${query}`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ role: 'reader', type: 'anyone', allowFileDiscovery: false }),
    },
  )
  if (response.ok) return
  let message = ''
  try {
    const data = await response.json()
    message = data?.error?.message || ''
  } catch {
    // Ignore malformed error bodies.
  }
  throw new Error(message || 'File uploaded but could not be shared for viewing.')
}

const folderError = (error, type) => {
  const folderName = `VITE_GOOGLE_DRIVE_${type.toUpperCase()}_FOLDER_ID`
  if (error.status === 404) {
    return new Error(
      `Google Drive ${type} folder was not found or is not accessible. Check ${folderName} and its sharing settings.`,
    )
  }
  if (error.status === 403) {
    return new Error(`${error.message} Make sure the Google Drive folder is shared with the account you signed in with.`)
  }
  return error
}

export const uploadMaterialFile = async (file, type, { onProgress } = {}) => {
  const folderId = FOLDERS[type]
  if (!folderId) {
    throw new Error(
      `Google Drive ${type} folder is not configured. Add VITE_GOOGLE_DRIVE_${type.toUpperCase()}_FOLDER_ID.`,
    )
  }
  if (!file) throw new Error('Choose a file to upload.')

  let token = await getAccessToken()
  let uploaded
  try {
    uploaded = await uploadToDrive({ file, folderId, token, onProgress })
  } catch (error) {
    if (error.status !== 401) throw folderError(error, type)
    clearToken()
    token = await getAccessToken()
    try {
      uploaded = await uploadToDrive({ file, folderId, token, onProgress })
    } catch (retryError) {
      throw folderError(retryError, type)
    }
  }

  await makeViewable(uploaded.id, token)

  return {
    id: uploaded.id,
    name: uploaded.name || file.name,
    url: drivePreviewUrl(uploaded.id),
  }
}
