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
  const enrolledIds = ref(new Set())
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

  const fetchEnrollmentStatus = async (userId) => {
    if (!userId) {
      enrolledIds.value = new Set()
      return
    }
    try {
      const { api, db } = await getFirestoreApi()
      try {
        const snapshot = await api.getDocs(api.query(
          api.collectionGroup(db, 'enrollments'),
          api.where('studentId', '==', userId),
        ))
        enrolledIds.value = new Set(snapshot.docs.map(doc => doc.ref.parent.parent.id))
        return
      } catch {
        // Fall back to per-course lookups if the collection group query is unavailable.
      }
      const checks = await Promise.all(courses.value.map(async (course) => {
        const enrollment = await api.getDoc(api.doc(
          db, COLLECTION, course.id, 'enrollments', userId,
        ))
        return enrollment.exists() ? course.id : null
      }))
      enrolledIds.value = new Set(checks.filter(Boolean))
    } catch (e) {
      error.value = e?.message || 'Unable to load course enrollments.'
      throw e
    }
  }

  const toggleEnrollment = async (courseId, userId) => {
    if (!userId) throw new Error('You must be signed in to enroll.')
    saving.value = true
    error.value = ''
    try {
      const { api, db } = await getFirestoreApi()
      const enrollmentRef = api.doc(db, COLLECTION, courseId, 'enrollments', userId)
      if (enrolledIds.value.has(courseId)) {
        await api.deleteDoc(enrollmentRef)
        const next = new Set(enrolledIds.value)
        next.delete(courseId)
        enrolledIds.value = next
      } else {
        await api.setDoc(enrollmentRef, {
          studentId: userId,
          enrolledAt: api.serverTimestamp(),
        })
        enrolledIds.value = new Set([...enrolledIds.value, courseId])
      }
    } catch (e) {
      error.value = e?.message || 'Unable to update course enrollment.'
      throw e
    } finally {
      saving.value = false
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
      const fields = buildDoc(payload, owner, api)
      await api.setDoc(ref, fields)
      courses.value = sortCourses([
        ...courses.value,
        normalize(ref.id, { ...fields, createdAt: api.Timestamp.now() }),
      ])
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
      const fields = {
        title: String(payload.title || '').trim().slice(0, 120),
        category: String(payload.category || 'General').trim() || 'General',
        teacher: String(payload.teacher || '').trim(),
        lessons: Math.max(0, Number(payload.lessons) || 0),
        status: payload.status === 'archived' ? 'archived' : 'published',
      }
      await api.updateDoc(api.doc(db, COLLECTION, id), {
        ...fields,
        updatedAt: api.serverTimestamp(),
      })
      courses.value = courses.value.map(course => course.id === id
        ? normalize(id, { ...course, ...fields })
        : course)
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
      const coursePath = (name) => [COLLECTION, id, ...name.split('/')]
      const collectRefs = async (name) => {
        const snapshot = await api.getDocs(api.collection(db, ...coursePath(name)))
        return snapshot.docs.map(document => document.ref)
      }

      const refs = [
        ...await collectRefs('lessons'),
        ...await collectRefs('enrollments'),
      ]
      const quizzes = await api.getDocs(api.collection(db, ...coursePath('quizzes')))
      for (const quiz of quizzes.docs) {
        refs.push(...await collectRefs(`quizzes/${quiz.id}/answerKeys`))
        const questions = await api.getDocs(
          api.collection(db, ...coursePath(`quizzes/${quiz.id}/questions`)),
        )
        for (const question of questions.docs) {
          refs.push(...await collectRefs(
            `quizzes/${quiz.id}/questions/${question.id}/responses`,
          ))
          refs.push(question.ref)
        }
        refs.push(quiz.ref)
      }

      const assignments = await api.getDocs(api.collection(db, ...coursePath('assignments')))
      for (const assignment of assignments.docs) {
        refs.push(...await collectRefs(`assignments/${assignment.id}/submissions`))
        refs.push(assignment.ref)
      }

      const chapters = await api.getDocs(api.collection(db, ...coursePath('chapters')))
      for (const chapter of chapters.docs) {
        const sections = await api.getDocs(
          api.collection(db, ...coursePath(`chapters/${chapter.id}/sections`)),
        )
        for (const section of sections.docs) {
          refs.push(...await collectRefs(
            `chapters/${chapter.id}/sections/${section.id}/materials`,
          ))
          refs.push(section.ref)
        }
        refs.push(chapter.ref)
      }

      for (let index = 0; index < refs.length; index += 400) {
        const batch = api.writeBatch(db)
        refs.slice(index, index + 400).forEach(reference => batch.delete(reference))
        await batch.commit()
      }

      await api.deleteDoc(api.doc(db, COLLECTION, id))
      courses.value = courses.value.filter(c => c.id !== id)
      const nextEnrollments = new Set(enrolledIds.value)
      nextEnrollments.delete(id)
      enrolledIds.value = nextEnrollments
    } catch (e) {
      error.value = e?.message || 'Unable to delete course.'
      throw e
    } finally {
      saving.value = false
    }
  }

  return {
    courses, published, categories, enrolledIds, loading, loaded, saving, error,
    fetchCourses, fetchEnrollmentStatus, toggleEnrollment,
    createCourse, updateCourse, toggleArchive, removeCourse,
  }
})
