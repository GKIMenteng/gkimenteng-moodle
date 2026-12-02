import { createRouter, createWebHistory } from 'vue-router'
import AppLayout from '../layouts/AppLayout.vue'
import { useAuthStore } from '../stores/auth'

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/Login.vue'),
    meta: { title: 'Sign In', public: true },
  },
  {
    path: '/',
    component: AppLayout,
    redirect: '/dashboard',
    children: [
      { path: 'dashboard', name: 'dashboard', component: () => import('../views/Dashboard.vue'), meta: { title: 'Dashboard' } },
      { path: 'catalog', name: 'catalog', component: () => import('../views/CourseCatalog.vue'), meta: { title: 'Course Catalog' } },
      { path: 'manage', name: 'manage', component: () => import('../views/CourseManagement.vue'), meta: { title: 'Course Management', roles: ['teacher', 'administrator'] } },
      { path: 'curriculum', name: 'curriculum', component: () => import('../views/Curriculum.vue'), meta: { title: 'Curriculum' } },
      { path: 'lessons', name: 'lessons', component: () => import('../views/Lessons.vue'), meta: { title: 'Lessons' } },
      { path: 'quiz', name: 'quiz', component: () => import('../views/QuizExams.vue'), meta: { title: 'Quiz & Exams' } },
      { path: 'assignments', name: 'assignments', component: () => import('../views/Assignments.vue'), meta: { title: 'Assignments' } },
      { path: 'grades', name: 'grades', component: () => import('../views/Grades.vue'), meta: { title: 'Grades' } },
      { path: 'announcements', name: 'announcements', component: () => import('../views/Announcements.vue'), meta: { title: 'Announcements' } },
      { path: 'users', name: 'users', component: () => import('../views/Users.vue'), meta: { title: 'Users', roles: ['administrator'] } },
      { path: 'reports', name: 'reports', component: () => import('../views/Reports.vue'), meta: { title: 'Reports', roles: ['teacher', 'administrator'] } },
      { path: 'settings', name: 'settings', component: () => import('../views/Settings.vue'), meta: { title: 'Settings', roles: ['administrator'] } },
    ],
  },
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  await auth.ensureReady()

  if (!to.meta.public && !auth.isAuthenticated) {
    const redirect = to.fullPath === '/' ? undefined : to.fullPath
    return { path: '/login', query: redirect ? { redirect } : {} }
  }

  if (to.meta.public && auth.isAuthenticated) {
    return { path: '/dashboard' }
  }

  if (Array.isArray(to.meta.roles) && !to.meta.roles.includes(auth.user?.role)) {
    return { path: '/dashboard' }
  }

  return true
})

router.afterEach((to) => {
  document.title = `${to.meta.title} · GkiMenteng Learning Suite`
})

export default router
