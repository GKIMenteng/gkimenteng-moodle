<script setup>
import { ref, computed, onMounted } from 'vue'
import { useCoursesStore } from '../stores/courses'
import { useAuthStore } from '../stores/auth'
import { useDataStore } from '../stores/data'
import PageHeader from '../components/PageHeader.vue'
import Modal from '../components/Modal.vue'
import {
  Plus, Pencil, Archive, ArchiveRestore, Trash2, RefreshCw,
  Loader2, AlertCircle, BookOpen, Sparkles,
} from 'lucide-vue-next'

const coursesStore = useCoursesStore()
const auth = useAuthStore()
const data = useDataStore()

const showModal = ref(false)
const editing = ref(null)
const form = ref(emptyForm())

const isAdmin = computed(() => auth.user?.role === 'administrator')
const canSeed = computed(() =>
  isAdmin.value && !coursesStore.loading && !coursesStore.courses.length,
)

const visibleCourses = computed(() =>
  isAdmin.value
    ? coursesStore.courses
    : coursesStore.courses.filter(c => c.teacherId === auth.user?.id),
)

const stats = computed(() => ({
  total: visibleCourses.value.length,
  published: visibleCourses.value.filter(c => c.status === 'published').length,
  archived: visibleCourses.value.filter(c => c.status === 'archived').length,
}))

function emptyForm() {
  return { title: '', category: '', teacher: auth.user?.name || '', lessons: 0, status: 'published' }
}

const load = () => coursesStore.fetchCourses().catch(() => {})

onMounted(() => { if (!coursesStore.loaded) load() })

const openCreate = () => {
  editing.value = null
  form.value = emptyForm()
  showModal.value = true
}

const openEdit = (course) => {
  editing.value = course
  form.value = {
    title: course.title,
    category: course.category,
    teacher: course.teacher,
    lessons: course.lessons,
    status: course.status,
  }
  showModal.value = true
}

const save = async () => {
  if (coursesStore.saving) return
  try {
    if (editing.value) await coursesStore.updateCourse(editing.value.id, form.value)
    else await coursesStore.createCourse(form.value, auth.user)
    showModal.value = false
  } catch { /* surfaced by store */ }
}

const toggleArchive = (course) => {
  coursesStore.toggleArchive(course).catch(() => {})
}

const remove = async (course) => {
  if (!confirm(`Delete “${course.title}” permanently?`)) return
  try {
    await coursesStore.removeCourse(course.id)
  } catch { /* surfaced by store */ }
}

const seedSample = async () => {
  try {
    await coursesStore.seedCourses(data.courses, auth.user)
  } catch { /* surfaced by store */ }
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-4">
      <PageHeader
        title="Course Management"
        :subtitle="isAdmin ? 'Create, edit, archive, or retire any course.' : 'Create and manage the courses you teach.'"
      />
      <div class="flex flex-wrap gap-2">
        <button class="btn-ghost" :disabled="coursesStore.loading" @click="load">
          <RefreshCw class="h-4 w-4" :class="coursesStore.loading ? 'animate-spin' : ''" /> Refresh
        </button>
        <button class="btn-gold" @click="openCreate"><Plus class="h-4 w-4" /> New Course</button>
      </div>
    </div>

    <!-- Stats -->
    <div class="mb-6 grid gap-4 stagger sm:grid-cols-3">
      <div class="card flex items-center gap-4 p-5">
        <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-500 text-ink-950 shadow-lg">
          <BookOpen class="h-5 w-5" />
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Courses</p>
          <p class="font-display text-2xl font-bold text-ink-950">{{ stats.total }}</p>
        </div>
      </div>
      <div class="card flex items-center gap-4 p-5">
        <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-emerald-300 to-teal-500 text-ink-950 shadow-lg">
          <Sparkles class="h-5 w-5" />
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Published</p>
          <p class="font-display text-2xl font-bold text-ink-950">{{ stats.published }}</p>
        </div>
      </div>
      <div class="card flex items-center gap-4 p-5">
        <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-slate-200 to-slate-400 text-ink-950 shadow-lg">
          <Archive class="h-5 w-5" />
        </div>
        <div>
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Archived</p>
          <p class="font-display text-2xl font-bold text-ink-950">{{ stats.archived }}</p>
        </div>
      </div>
    </div>

    <!-- Error -->
    <div v-if="coursesStore.error" class="mb-6 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600 ring-1 ring-rose-200">
      <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
      <span>{{ coursesStore.error }}</span>
    </div>

    <!-- Loading -->
    <div v-if="coursesStore.loading && !coursesStore.courses.length" class="card grid place-items-center gap-3 p-16 text-center">
      <Loader2 class="h-6 w-6 animate-spin text-gold-500" />
      <p class="text-sm text-slate-400">Loading courses…</p>
    </div>

    <!-- Empty -->
    <div v-else-if="!visibleCourses.length" class="card grid animate-fade-up place-items-center gap-4 p-16 text-center">
      <div class="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-gold-100 to-gold-200 text-gold-700">
        <BookOpen class="h-7 w-7" />
      </div>
      <div>
        <p class="font-display text-lg font-bold text-ink-950">No courses yet</p>
        <p class="mt-1 text-sm text-slate-400">
          {{ isAdmin ? 'Create your first course, or load the sample catalog.' : 'Create your first course to get started.' }}
        </p>
      </div>
      <div class="flex flex-wrap justify-center gap-2">
        <button class="btn-gold" @click="openCreate"><Plus class="h-4 w-4" /> New Course</button>
        <button v-if="canSeed" class="btn-ghost" :disabled="coursesStore.saving" @click="seedSample">
          <Sparkles class="h-4 w-4" /> Load sample courses
        </button>
      </div>
    </div>

    <!-- Table -->
    <div v-else class="card animate-fade-up overflow-x-auto">
      <table class="w-full min-w-[760px] text-left text-sm">
        <thead>
          <tr class="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
            <th class="px-6 py-4 font-semibold">Course</th>
            <th class="px-6 py-4 font-semibold">Category</th>
            <th class="px-6 py-4 font-semibold">Instructor</th>
            <th class="px-6 py-4 font-semibold">Students</th>
            <th class="px-6 py-4 font-semibold">Status</th>
            <th class="px-6 py-4 text-right font-semibold">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in visibleCourses" :key="c.id" class="border-b border-slate-100 transition hover:bg-gold-50/30">
            <td class="px-6 py-4">
              <div class="flex items-center gap-3">
                <div class="h-9 w-9 shrink-0 rounded-lg bg-gradient-to-br" :class="c.color" />
                <div class="min-w-0">
                  <p class="truncate font-semibold text-ink-950">{{ c.title }}</p>
                  <p class="text-xs text-slate-400">{{ c.lessons }} lessons</p>
                </div>
              </div>
            </td>
            <td class="px-6 py-4 text-slate-600">{{ c.category }}</td>
            <td class="px-6 py-4 text-slate-600">{{ c.teacher }}</td>
            <td class="px-6 py-4 text-slate-600">{{ c.students }}</td>
            <td class="px-6 py-4">
              <span
                class="badge capitalize"
                :class="c.status === 'published'
                  ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                  : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200'"
              >{{ c.status }}</span>
            </td>
            <td class="px-6 py-4">
              <div class="flex justify-end gap-2">
                <button class="rounded-lg p-2 text-slate-400 transition hover:bg-gold-50 hover:text-gold-700" title="Edit" @click="openEdit(c)">
                  <Pencil class="h-4 w-4" />
                </button>
                <button class="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700" :title="c.status === 'archived' ? 'Restore' : 'Archive'" @click="toggleArchive(c)">
                  <ArchiveRestore v-if="c.status === 'archived'" class="h-4 w-4" />
                  <Archive v-else class="h-4 w-4" />
                </button>
                <button class="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600" title="Delete" @click="remove(c)">
                  <Trash2 class="h-4 w-4" />
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Editor -->
    <Modal :open="showModal" :title="editing ? 'Edit Course' : 'Create Course'" @close="showModal = false">
      <form class="space-y-4" @submit.prevent="save">
        <div>
          <label class="label">Title</label>
          <input v-model="form.title" class="input" required maxlength="120" placeholder="e.g. Vue 3 Mastery" />
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="label">Category</label>
            <input v-model="form.category" class="input" required placeholder="e.g. Web Development" />
          </div>
          <div>
            <label class="label">Instructor</label>
            <input v-model="form.teacher" class="input" required />
          </div>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="label">Lesson count</label>
            <input v-model.number="form.lessons" type="number" min="0" class="input" />
          </div>
          <div>
            <label class="label">Status</label>
            <select v-model="form.status" class="input">
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
        </div>
        <p v-if="!isAdmin" class="rounded-lg bg-gold-50 px-3 py-2 text-xs text-gold-700 ring-1 ring-gold-200">
          This course is owned by you. Only you and administrators can edit it.
        </p>
        <button class="btn-gold w-full justify-center py-3" :disabled="coursesStore.saving">
          <Loader2 v-if="coursesStore.saving" class="h-4 w-4 animate-spin" />
          {{ editing ? 'Save Changes' : 'Create Course' }}
        </button>
      </form>
    </Modal>
  </div>
</template>
