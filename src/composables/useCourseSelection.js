import { computed, onMounted, ref, watch } from 'vue'
import { useAuthStore } from '../stores/auth'
import { useCourseContentStore } from '../stores/courseContent'
import { useCoursesStore } from '../stores/courses'

export const useCourseSelection = () => {
  const auth = useAuthStore()
  const coursesStore = useCoursesStore()
  const content = useCourseContentStore()
  const selectedCourseId = ref('')

  const availableCourses = computed(() => {
    if (!auth.isTeacher) return coursesStore.published
    if (auth.isAdmin) return coursesStore.courses
    return coursesStore.courses.filter(course => course.teacherId === auth.user?.id)
  })

  const selectedCourse = computed(() =>
    availableCourses.value.find(course => course.id === selectedCourseId.value) || null,
  )

  const loadContent = async (courseId) => {
    if (!courseId) return
    try {
      await content.fetchCourseContent(courseId, auth.user.id, auth.isTeacher)
    } catch {
      // The store exposes the error to the page.
    }
  }

  watch(selectedCourseId, loadContent)

  onMounted(async () => {
    try {
      if (!coursesStore.loaded) await coursesStore.fetchCourses()
      if (!selectedCourseId.value && availableCourses.value.length) {
        selectedCourseId.value = availableCourses.value[0].id
      }
    } catch {
      // The store exposes the error to the page.
    }
  })

  return { auth, coursesStore, content, availableCourses, selectedCourseId, selectedCourse }
}
