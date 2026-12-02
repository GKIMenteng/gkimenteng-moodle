import { defineStore } from 'pinia'
import { ref } from 'vue'

const today = new Date('2026-12-01')
const inDays = (n) => new Date(today.getTime() + n * 864e5).toISOString().slice(0, 10)

export const useDataStore = defineStore('data', () => {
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

  /* ---------------- Announcements ---------------- */
  const announcements = ref([
    { id: 1, title: 'Semester exams schedule published', body: 'Final exams run Dec 15–20. Check the portal for your room assignments.', author: 'Administration', date: inDays(-1), pinned: true, audience: 'All students' },
    { id: 2, title: 'Vue 3 Mastery: Guest lecture Friday', body: 'Evan You’s core team joins us for a Q&A on Vapor Mode. Bring questions!', author: 'Dr. Ratna Wulandari', date: inDays(0), pinned: false, audience: 'Web Development' },
    { id: 3, title: 'Library extended hours', body: 'The learning commons now opens until 23:00 during exam weeks.', author: 'Facilities', date: inDays(-3), pinned: false, audience: 'All students' },
  ])

  const activities = ref([
    { icon: 'upload', text: 'Kevin Halim submitted “Binary Search Trees Lab”', time: '25 min ago' },
    { icon: 'message', text: 'New reply in “Reactivity Deep Dive” discussion', time: '1 h ago' },
    { icon: 'award', text: 'Salsabila Zahra earned a certificate in DSA', time: '3 h ago' },
    { icon: 'user', text: '8 new students enrolled in Vue 3 Mastery', time: 'Yesterday' },
  ])

  return {
    users, announcements, activities,
  }
})