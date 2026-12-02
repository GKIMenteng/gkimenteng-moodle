<script setup>
import { computed, ref } from 'vue'
import { useCourseSelection } from '../composables/useCourseSelection'
import PageHeader from '../components/PageHeader.vue'
import {
  AlertCircle, BookOpen, FileText, Loader2, Music, Pencil, Save,
  Trash2, Video, X,
} from 'lucide-vue-next'

const { content, coursesStore, availableCourses, selectedCourseId, auth } = useCourseSelection()
const selectedId = ref('')
const editing = ref(false)
const form = ref(emptyForm())

const typeMeta = {
  video: { icon: Video, cls: 'bg-rose-50 text-rose-600 ring-rose-200' },
  text: { icon: FileText, cls: 'bg-emerald-50 text-emerald-600 ring-emerald-200' },
  audio: { icon: Music, cls: 'bg-violet-50 text-violet-600 ring-violet-200' },
  pdf: { icon: FileText, cls: 'bg-sky-50 text-sky-600 ring-sky-200' },
}

const current = computed(() => content.lessons.find(lesson => lesson.id === selectedId.value))

function emptyForm() {
  return { title: '', type: 'text', duration: '', content: '' }
}

const openCreate = () => {
  editing.value = false
  selectedId.value = ''
  form.value = emptyForm()
}

const openEdit = (lesson) => {
  selectedId.value = lesson.id
  editing.value = true
  form.value = {
    title: lesson.title,
    type: lesson.type,
    duration: lesson.duration,
    content: lesson.content,
  }
}

const save = async () => {
  if (!selectedCourseId.value || content.saving) return
  try {
    const id = await content.saveLesson(
      selectedCourseId.value, editing.value ? selectedId.value : '', form.value,
    )
    await content.fetchCourseContent(selectedCourseId.value, auth.user.id, auth.isTeacher)
    selectedId.value = id
    editing.value = false
    form.value = emptyForm()
  } catch {
    // The store exposes the error to the page.
  }
}

const remove = async (lesson) => {
  if (!confirm(`Delete “${lesson.title}”?`)) return
  try {
    await content.removeLesson(selectedCourseId.value, lesson.id)
    await content.fetchCourseContent(selectedCourseId.value, auth.user.id, auth.isTeacher)
    if (selectedId.value === lesson.id) selectedId.value = ''
  } catch {
    // The store exposes the error to the page.
  }
}
</script>

<template>
  <div>
    <PageHeader title="Lessons" subtitle="Lessons are loaded from the selected Firestore course." />

    <div v-if="availableCourses.length" class="mb-6 max-w-md">
      <label class="label" for="lesson-course">Course</label>
      <select id="lesson-course" v-model="selectedCourseId" class="input">
        <option v-for="course in availableCourses" :key="course.id" :value="course.id">
          {{ course.title }}
        </option>
      </select>
    </div>
    <div v-if="content.error || coursesStore?.error" class="mb-6 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-200">
      <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
      {{ content.error || coursesStore.error }}
    </div>
    <div v-if="content.loading" class="card grid place-items-center gap-3 p-12 text-center">
      <Loader2 class="h-6 w-6 animate-spin text-gold-500" />
      <p class="text-sm text-slate-500">Loading course lessons…</p>
    </div>
    <div v-else-if="!availableCourses.length" class="card p-10 text-center text-slate-500">
      No published or managed courses are available.
    </div>
    <template v-else>
      <div v-if="auth.isTeacher" class="card mb-6 p-5">
        <div class="mb-4 flex items-center justify-between gap-3">
          <h2 class="font-display text-lg font-bold text-ink-950">
            {{ editing ? 'Edit lesson' : 'Add a lesson' }}
          </h2>
          <button v-if="editing" class="btn-ghost" type="button" @click="openCreate">
            <X class="h-4 w-4" /> Cancel edit
          </button>
        </div>
        <form class="grid gap-4 md:grid-cols-2" @submit.prevent="save">
          <div>
            <label class="label">Title</label>
            <input v-model="form.title" class="input" required maxlength="120" />
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="label">Type</label>
              <select v-model="form.type" class="input">
                <option v-for="type in Object.keys(typeMeta)" :key="type" :value="type">{{ type }}</option>
              </select>
            </div>
            <div>
              <label class="label">Duration</label>
              <input v-model="form.duration" class="input" maxlength="40" placeholder="e.g. 12 min" />
            </div>
          </div>
          <div class="md:col-span-2">
            <label class="label">Lesson content</label>
            <textarea v-model="form.content" class="input" rows="4" maxlength="10000" required />
          </div>
          <button class="btn-gold md:col-span-2" :disabled="content.saving">
            <Loader2 v-if="content.saving" class="h-4 w-4 animate-spin" />
            <Save v-else class="h-4 w-4" />
            {{ editing ? 'Save lesson' : 'Add lesson' }}
          </button>
        </form>
      </div>

      <div class="grid gap-6 lg:grid-cols-5">
        <div class="space-y-3 lg:col-span-2">
          <div v-if="!content.lessons.length" class="card p-6 text-sm text-slate-500">
            No lessons have been added to this course yet.
          </div>
          <div v-for="lesson in content.lessons" :key="lesson.id"
            class="card flex items-center gap-3 p-4"
            :class="selectedId === lesson.id ? 'border-gold-400 ring-2 ring-gold-300/40' : ''">
            <button class="flex min-w-0 flex-1 items-center gap-4 text-left" @click="selectedId = lesson.id">
              <div class="grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1"
                :class="(typeMeta[lesson.type] || typeMeta.text).cls">
                <component :is="(typeMeta[lesson.type] || typeMeta.text).icon" class="h-5 w-5" />
              </div>
              <div class="min-w-0">
                <p class="truncate text-sm font-semibold text-ink-950">{{ lesson.title }}</p>
                <p class="text-xs capitalize text-slate-400">{{ lesson.type }} · {{ lesson.duration || 'Self-paced' }}</p>
              </div>
            </button>
            <template v-if="auth.isTeacher">
              <button class="rounded-lg p-2 text-slate-400 hover:bg-gold-50 hover:text-gold-700"
                title="Edit lesson" @click="openEdit(lesson)">
                <Pencil class="h-4 w-4" />
              </button>
              <button class="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                title="Delete lesson" @click="remove(lesson)">
                <Trash2 class="h-4 w-4" />
              </button>
            </template>
          </div>
        </div>

        <div class="card min-h-64 p-8 lg:col-span-3">
          <template v-if="current">
            <span class="badge capitalize bg-gold-50 text-gold-700 ring-1 ring-gold-200">{{ current.type }}</span>
            <h2 class="mt-3 font-display text-2xl font-bold text-ink-950">{{ current.title }}</h2>
            <p class="mt-1 text-sm text-slate-500">{{ current.duration || 'Self-paced' }}</p>
            <p class="mt-6 whitespace-pre-wrap leading-relaxed text-slate-600">{{ current.content }}</p>
          </template>
          <div v-else class="grid h-full min-h-48 place-items-center text-center text-slate-400">
            <div><BookOpen class="mx-auto mb-2 h-8 w-8" />Select a lesson to begin.</div>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
