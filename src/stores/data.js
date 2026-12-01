import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

const today = new Date('2026-12-01')
const inDays = (n) => new Date(today.getTime() + n * 864e5).toISOString().slice(0, 10)

export const useDataStore = defineStore('data', () => {
  /* ---------------- Courses ---------------- */
  const courses = ref([
    { id: 1, title: 'Vue 3 Mastery', category: 'Web Development', teacher: 'Dr. Ratna Wulandari', lessons: 24, students: 186, status: 'published', progress: 72, color: 'from-emerald-400 to-teal-600' },
    { id: 2, title: 'Interaction Design', category: 'Design', teacher: 'Bima Prasetyo', lessons: 18, students: 142, status: 'published', progress: 45, color: 'from-rose-400 to-pink-600' },
    { id: 3, title: 'Data Structures & Algorithms', category: 'Computer Science', teacher: 'Dr. Hendra Gunawan', lessons: 32, students: 230, status: 'published', progress: 88, color: 'from-indigo-400 to-violet-600' },
    { id: 4, title: 'Digital Marketing Strategy', category: 'Business', teacher: 'Sari Kusuma', lessons: 15, students: 98, status: 'archived', progress: 100, color: 'from-amber-400 to-orange-600' },
    { id: 5, title: 'English for Academics', category: 'Language', teacher: 'James Mitchell', lessons: 20, students: 175, status: 'published', progress: 30, color: 'from-sky-400 to-blue-600' },
    { id: 6, title: 'Financial Accounting', category: 'Business', teacher: 'Dewi Anggraini', lessons: 26, students: 121, status: 'published', progress: 0, color: 'from-fuchsia-400 to-purple-600' },
  ])

  const enrolledIds = ref(new Set([1, 2, 3]))

  const categories = computed(() => [...new Set(courses.value.map(c => c.category))])

  const enroll = (id) => {
    if (enrolledIds.value.has(id)) enrolledIds.value.delete(id)
    else enrolledIds.value.add(id)
    enrolledIds.value = new Set(enrolledIds.value) // trigger reactivity
  }

  /* ---------------- Users ---------------- */
  const users = ref([
    { id: 1, name: 'Adrian Siregar', role: 'administrator', email: 'adrian@gkimenteng.ac.id', joined: '2024-01-15', active: true },
    { id: 2, name: 'Dr. Ratna Wulandari', role: 'teacher', email: 'ratna@gkimenteng.ac.id', joined: '2024-02-01', active: true },
    { id: 3, name: 'Bima Prasetyo', role: 'teacher', email: 'bima@gkimenteng.ac.id', joined: '2024-03-10', active: true },
    { id: 4, name: 'Nadia Putri', role: 'student', email: 'nadia@student.gkimenteng.ac.id', joined: '2025-08-20', active: true },
    { id: 5, name: 'Kevin Halim', role: 'student', email: 'kevin@student.gkimenteng.ac.id', joined: '2025-08-20', active: true },
    { id: 6, name: 'Salsabila Zahra', role: 'student', email: 'salsa@student.gkimenteng.ac.id', joined: '2025-08-22', active: false },
    { id: 7, name: 'Dr. Hendra Gunawan', role: 'teacher', email: 'hendra@gkimenteng.ac.id', joined: '2024-01-20', active: true },
    { id: 8, name: 'Rafi Maulana', role: 'student', email: 'rafi@student.gkimenteng.ac.id', joined: '2025-08-25', active: true },
  ])

  /* ---------------- Lessons ---------------- */
  const lessons = ref([
    { id: 1, courseId: 1, title: 'Intro to Composition API', type: 'video', duration: '12:40', content: 'Reactive state, refs, and the script-setup sugar.' },
    { id: 2, courseId: 1, title: 'Reactivity Deep Dive', type: 'text', duration: '8 min read', content: 'How Vue tracks dependencies through Proxies and effect scheduling.' },
    { id: 3, courseId: 1, title: 'Lecture Audio: Pinia Patterns', type: 'audio', duration: '18:05', content: 'Store composition, actions, and cross-store communication.' },
    { id: 4, courseId: 1, title: 'Cheat Sheet PDF', type: 'pdf', duration: '4 pages', content: 'Quick reference for directives, lifecycle hooks, and syntax.' },
    { id: 5, courseId: 1, title: 'Build-a-Component Sandbox', type: 'interactive', duration: '~25 min', content: 'Drag props, toggle slots, and watch the render update live.' },
    { id: 6, courseId: 2, title: 'Color Theory Lecture', type: 'video', duration: '15:22', content: 'Hue, saturation, value — designing with intention.' },
  ])

  /* ---------------- Quizzes ---------------- */
  const quiz = ref({
    id: 1, courseId: 1, title: 'Vue Fundamentals Quiz', timeLimit: 10,
    questions: [
      { id: 1, type: 'mcq', prompt: 'Which function creates a reactive reference in Composition API?', options: ['reactive()', 'ref()', 'computed()', 'watch()'], answer: 'ref()' },
      { id: 2, type: 'mcq', prompt: 'Pinia is the official...', options: ['router', 'state management', 'HTTP client', 'bundler'], answer: 'state management' },
      { id: 3, type: 'truefalse', prompt: 'In script setup, top-level bindings are exposed to the template.', answer: 'True' },
      { id: 4, type: 'truefalse', prompt: 'v-model can only be used on <input> elements.', answer: 'False' },
      { id: 5, type: 'short', prompt: 'Name the lifecycle hook called after a component mounts.', answer: 'onMounted' },
    ],
  })
  const quizResults = ref([])

  /* ---------------- Assignments ---------------- */
  const assignments = ref([
    { id: 1, course: 'Vue 3 Mastery', title: 'Component Library Exercise', due: inDays(2), status: 'pending', grade: null, feedback: '' },
    { id: 2, course: 'Data Structures & Algorithms', title: 'Binary Search Trees Lab', due: inDays(5), status: 'submitted', grade: null, feedback: '' },
    { id: 3, course: 'Interaction Design', title: 'Heuristic Evaluation Report', due: inDays(-3), status: 'graded', grade: 92, feedback: 'Excellent depth on error prevention. Tighten the severity ratings in section 3.' },
    { id: 4, course: 'Vue 3 Mastery', title: 'Pinia Store Refactor', due: inDays(-7), status: 'graded', grade: 88, feedback: 'Clean actions. Consider splitting the mega-store by domain.' },
  ])

  const submitAssignment = (id, note) => {
    const a = assignments.value.find(x => x.id === id)
    if (a) { a.status = 'submitted'; a.submissionNote = note }
  }

  /* ---------------- Announcements ---------------- */
  const announcements = ref([
    { id: 1, title: 'Semester exams schedule published', body: 'Final exams run Dec 15–20. Check the portal for your room assignments.', author: 'Administration', date: inDays(-1), pinned: true, audience: 'All students' },
    { id: 2, title: 'Vue 3 Mastery: Guest lecture Friday', body: 'Evan You’s core team joins us for a Q&A on Vapor Mode. Bring questions!', author: 'Dr. Ratna Wulandari', date: inDays(0), pinned: false, audience: 'Web Development' },
    { id: 3, title: 'Library extended hours', body: 'The learning commons now opens until 23:00 during exam weeks.', author: 'Facilities', date: inDays(-3), pinned: false, audience: 'All students' },
  ])

  /* ---------------- Grades ---------------- */
  const gradebook = ref([
    { student: 'Nadia Putri',   items: [92, 85, 78, 90], avg: 86.3 },
    { student: 'Kevin Halim',   items: [74, 88, 91, 82], avg: 83.8 },
    { student: 'Salsabila Zahra', items: [95, 91, 89, 94], avg: 92.3 },
    { student: 'Rafi Maulana',  items: [68, 72, 75, 80], avg: 73.8 },
  ])

  const activities = ref([
    { icon: 'upload', text: 'Kevin Halim submitted “Binary Search Trees Lab”', time: '25 min ago' },
    { icon: 'message', text: 'New reply in “Reactivity Deep Dive” discussion', time: '1 h ago' },
    { icon: 'award', text: 'Salsabila Zahra earned a certificate in DSA', time: '3 h ago' },
    { icon: 'user', text: '8 new students enrolled in Vue 3 Mastery', time: 'Yesterday' },
  ])

  return {
    courses, enrolledIds, categories, enroll,
    users, lessons, quiz, quizResults,
    assignments, submitAssignment,
    announcements, gradebook, activities,
  }
})