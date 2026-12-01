import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { getFirestoreApi } from '../firebase/firestore'

const COLLECTION = 'courses'

const COLORS = [
  'from-emerald-400 to-teal-600',
  'from-rose-400 to-pink-600',
  'from-indigo-400 to-violet-600',
  'from-amber-400 to-orange-600',
  'from-sky-400 to-blue-600',
  'from-fuchsia-400 to-purple-600',
  'from-gold-300 to-gold-600',
]

const randomColor = () => COLORS[Math.floor(Math.random() * COLORS.length)]

const normalize = (id, d) => ({
  id,
  title: d.title || 'Untitled course',
  category: d.category || 'General',
  teacher: d.teacher || 'Unassigned',
  teacherId: d.teacherId || '',
  lessons: Number(d.lessons) || 0,
  students: Number(d.students) || 0,
  status: d.status === 'archived' ? 'archived' : 'published',
  progress: Math.min(100, Math.max(0, Number(d.progress) || 0)),
  color: d.color || randomColor(),
  createdAt: d.createdAt || null,
})

const toMillis = (value) => (value?.toMillis ? value.toMillis() : 0)

export const useCoursesStore = defineStore('courses', () => {
  const courses = ref([])
  const loading = ref(false)
  const loaded = ref(false)
  const saving = ref(false)
  const error = ref('')

  const published = computed(() => courses.value.filter(c => c.status === 'published'))
  const categories = computed(() => [...new Set(courses.value.map(c => c.category))])

  const sortCourses = (list) => list.sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt))

  const fetchCourses = async () => {
    loading.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      const snap = await api.getDocs(api.collection(db, COLLECTION))
      courses.value = sortCourses(snap.docs.map(d => normalize(d.id, d.data())))
      loaded.value = true
    } catch (e) {
      error.value = e?.message || 'Unable to load courses.'
      throw e
    } finally {
      loading.value = false
    }
  }

  const buildDoc = (payload, owner, api) => ({
    title: String(payload.title || '').trim().slice(0, 120),
    category: String(payload.category || 'General').trim() || 'General',
    teacher: String(payload.teacher || owner.name).trim() || owner.name,
    teacherId: owner.id,
    lessons: Math.max(0, Number(payload.lessons) || 0),
    students: Math.max(0, Number(payload.students) || 0),
    status: payload.status === 'archived' ? 'archived' : 'published',
    progress: Math.min(100, Math.max(0, Number(payload.progress) || 0)),
    color: payload.color || randomColor(),
    createdAt: api.serverTimestamp(),
    updatedAt: api.serverTimestamp(),
  })

  const createCourse = async (payload, owner) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      const ref = api.doc(api.collection(db, COLLECTION))
      await api.setDoc(ref, buildDoc(payload, owner, api))
      await fetchCourses()
      return ref.id
    } catch (e) {
      error.value = e?.message || 'Unable to create course.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const updateCourse = async (id, payload) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      await api.updateDoc(api.doc(db, COLLECTION, id), {
        title: String(payload.title || '').trim().slice(0, 120),
        category: String(payload.category || 'General').trim() || 'General',
        teacher: String(payload.teacher || '').trim(),
        lessons: Math.max(0, Number(payload.lessons) || 0),
        status: payload.status === 'archived' ? 'archived' : 'published',
        updatedAt: api.serverTimestamp(),
      })
      await fetchCourses()
    } catch (e) {
      error.value = e?.message || 'Unable to update course.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const toggleArchive = async (course) => {
    return updateCourse(course.id, {
      ...course,
      status: course.status === 'archived' ? 'published' : 'archived',
    })
  }

  const removeCourse = async (id) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      await api.deleteDoc(api.doc(db, COLLECTION, id))
      courses.value = courses.value.filter(c => c.id !== id)
    } catch (e) {
      error.value = e?.message || 'Unable to delete course.'
      throw e
    } finally {
      saving.value = false
    }
  }

  const seedCourses = async (templates, owner) => {
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      const batch = api.writeBatch(db)
      templates.forEach((t) => {
        const ref = api.doc(api.collection(db, COLLECTION))
        batch.set(ref, buildDoc(t, owner, api))
      })
      await batch.commit()
      await fetchCourses()
    } catch (e) {
      error.value = e?.message || 'Unable to seed courses.'
      throw e
    } finally {
      saving.value = false
    }
  }

  return {
    courses, published, categories, loading, loaded, saving, error,
    fetchCourses, createCourse, updateCourse, toggleArchive, removeCourse, seedCourses,
  }
})
