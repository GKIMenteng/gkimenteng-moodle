<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useCourseSelection } from '../composables/useCourseSelection'
import { useLessonProgress } from '../composables/useLessonProgress'
import PageHeader from '../components/PageHeader.vue'
import Modal from '../components/Modal.vue'
import {
  AlertCircle, BookOpen, CheckCircle2, ChevronDown, ChevronRight, ExternalLink,
  FileText, Layers, Link2, Loader2, Music, Pencil, Plus, Save, Trash2, Video,
} from 'lucide-vue-next'
import {
  formatSeconds, lessonProgressKey, materialProgressKey, progressPercent,
} from '../utils/progress'
import {
  driveFileId, isDriveConfigured, preloadGoogleDrive, uploadMaterialFile,
} from '../utils/googleDrive'

const route = useRoute()
const { auth, coursesStore, content, availableCourses, selectedCourseId } = useCourseSelection()
const {
  requiredSeconds: sessionRequiredSeconds,
  elapsedSeconds: sessionElapsedSeconds,
  completed: sessionCompleted,
  percent: sessionPercent,
  start: startProgress,
  stop: stopProgress,
} = useLessonProgress({ store: content, auth, courseId: selectedCourseId })

const typeMeta = {
  text: { label: 'Reading', icon: FileText, cls: 'bg-emerald-50 text-emerald-600 ring-emerald-200' },
  video: { label: 'Video', icon: Video, cls: 'bg-rose-50 text-rose-600 ring-rose-200' },
  audio: { label: 'Audio', icon: Music, cls: 'bg-violet-50 text-violet-600 ring-violet-200' },
  pdf: { label: 'PDF', icon: FileText, cls: 'bg-sky-50 text-sky-600 ring-sky-200' },
  link: { label: 'Link', icon: Link2, cls: 'bg-amber-50 text-amber-600 ring-amber-200' },
}
const meta = (type) => typeMeta[type] || typeMeta.text

const parseUrl = (value) => {
  try {
    return new URL(value)
  } catch {
    return null
  }
}
const youtubeId = (value) => {
  const url = parseUrl(value)
  if (!url) return ''
  if (url.hostname === 'youtu.be') return url.pathname.slice(1).split('/')[0]
  if (/(^|\.)youtube(-nocookie)?\.com$/.test(url.hostname)) {
    const parts = url.pathname.split('/').filter(Boolean)
    if (parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') return parts[1] || ''
    return url.searchParams.get('v') || ''
  }
  return ''
}
const vimeoId = (value) => {
  const url = parseUrl(value)
  if (!url || !/(^|\.)vimeo\.com$/.test(url.hostname)) return ''
  const match = url.pathname.match(/(\d+)/)
  return match ? match[1] : ''
}

const materialKey = (chapter, section, material) =>
  materialProgressKey(chapter.id, section.id, material.id)
const lessonKey = (lesson) => lessonProgressKey(lesson.id)
const progressFor = (key) => content.progress[key] || null
const isDone = (key) => {
  const item = progressFor(key)
  return Boolean(item?.completedAt) || item?.status === 'completed'
}
const percentFor = (key, duration) => progressPercent(progressFor(key), duration)

const progressEntries = computed(() => {
  const entries = []
  content.chapters.forEach(chapter => chapter.sections.forEach(section =>
    section.materials.forEach(material => {
      entries.push({ key: materialKey(chapter, section, material), duration: material.duration })
    })))
  content.lessons.forEach(lesson => {
    entries.push({ key: lessonKey(lesson), duration: lesson.duration })
  })
  return entries
})
const courseProgress = computed(() => {
  const total = progressEntries.value.length
  const done = progressEntries.value.filter(entry => isDone(entry.key)).length
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0 }
})

const collapsed = ref(new Set())
const preview = ref(null)

const openPreview = (item, key) => {
  preview.value = { ...item, progressKey: key }
  if (!auth.isTeacher) startProgress(key, item.duration)
}
const closePreview = async () => {
  if (!auth.isTeacher) await stopProgress()
  preview.value = null
}
const videoEmbedUrl = computed(() => {
  if (preview.value?.type !== 'video' || !preview.value.url) return ''
  const youtube = youtubeId(preview.value.url)
  if (youtube) return `https://www.youtube.com/embed/${youtube}`
  const vimeo = vimeoId(preview.value.url)
  if (vimeo) return `https://player.vimeo.com/video/${vimeo}`
  return ''
})

const isCollapsed = (id) => collapsed.value.has(id)
const toggle = (id) => {
  const next = new Set(collapsed.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  collapsed.value = next
}

const chapterModal = ref(false)
const chapterEditing = ref(null)
const chapterForm = ref(emptyChapter())
const sectionModal = ref(false)
const sectionEditing = ref(null)
const sectionContext = ref('')
const sectionForm = ref(emptySection())
const materialModal = ref(false)
const materialEditing = ref(null)
const materialContext = ref({ chapterId: '', sectionId: '' })
const materialForm = ref(emptyMaterial())
const materialFile = ref(null)
const materialUploading = ref(false)
const materialUploadProgress = ref(0)
const materialUploadError = ref('')

function emptyChapter() {
  return { title: '', description: '', order: 0 }
}
function emptySection() {
  return { title: '', description: '', order: 0 }
}
function emptyMaterial() {
  return { title: '', type: 'text', duration: '', content: '', url: '', order: 0 }
}

const formatFileSize = (bytes) => {
  const size = Number(bytes) || 0
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

const resetMaterialUpload = () => {
  materialFile.value = null
  materialUploading.value = false
  materialUploadProgress.value = 0
  materialUploadError.value = ''
}

const readAudioDuration = (file) => {
  if (materialForm.value.duration) return
  const audio = document.createElement('audio')
  const objectUrl = URL.createObjectURL(file)
  audio.preload = 'metadata'
  audio.onloadedmetadata = () => {
    if (Number.isFinite(audio.duration) && audio.duration > 0) {
      materialForm.value.duration = formatSeconds(audio.duration)
    }
    URL.revokeObjectURL(objectUrl)
  }
  audio.onerror = () => URL.revokeObjectURL(objectUrl)
  audio.src = objectUrl
}

const handleMaterialFile = (event) => {
  const file = event.target.files?.[0] || null
  materialUploadError.value = ''
  if (!file) {
    materialFile.value = null
    return
  }
  const type = materialForm.value.type
  const valid = type === 'pdf'
    ? file.type === 'application/pdf' || /\.pdf$/i.test(file.name)
    : file.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(file.name)
  if (!valid) {
    materialUploadError.value = `Choose a valid ${type === 'pdf' ? 'PDF' : 'audio'} file.`
    materialFile.value = null
    event.target.value = ''
    return
  }
  materialFile.value = file
  if (!materialForm.value.title.trim()) {
    materialForm.value.title = file.name.replace(/\.[^.]+$/, '').slice(0, 120)
  }
  if (type === 'audio') readAudioDuration(file)
}

const closeMaterialModal = () => {
  if (materialUploading.value) return
  materialModal.value = false
  resetMaterialUpload()
}

const openChapter = (chapter = null) => {
  chapterEditing.value = chapter
  chapterForm.value = chapter
    ? { title: chapter.title, description: chapter.description || '', order: chapter.order ?? 0 }
    : { ...emptyChapter(), order: content.chapters.length }
  chapterModal.value = true
}

const openSection = (chapter, section = null) => {
  sectionContext.value = chapter.id
  sectionEditing.value = section
  sectionForm.value = section
    ? { title: section.title, description: section.description || '', order: section.order ?? 0 }
    : { ...emptySection(), order: chapter.sections.length }
  sectionModal.value = true
}

const openMaterial = (chapter, section, material = null) => {
  materialContext.value = { chapterId: chapter.id, sectionId: section.id }
  materialEditing.value = material
  materialForm.value = material
    ? {
        title: material.title,
        type: material.type || 'text',
        duration: material.duration || '',
        content: material.content || '',
        url: material.url || '',
        order: material.order ?? 0,
      }
    : { ...emptyMaterial(), order: section.materials.length }
  resetMaterialUpload()
  materialModal.value = true
  preloadGoogleDrive()
}

const saveChapter = async () => {
  if (!selectedCourseId.value || content.saving) return
  try {
    await content.saveChapter(
      selectedCourseId.value, chapterEditing.value?.id || '', chapterForm.value,
    )
    chapterModal.value = false
  } catch { /* surfaced by store */ }
}

const saveSection = async () => {
  if (!selectedCourseId.value || !sectionContext.value || content.saving) return
  try {
    await content.saveSection(
      selectedCourseId.value, sectionContext.value,
      sectionEditing.value?.id || '', sectionForm.value,
    )
    sectionModal.value = false
  } catch { /* surfaced by store */ }
}

const saveMaterial = async () => {
  if (!selectedCourseId.value || content.saving || materialUploading.value) return
  const type = materialForm.value.type
  const usesFile = type === 'audio' || type === 'pdf'

  if (usesFile && !materialFile.value && !materialForm.value.url) {
    materialUploadError.value = `Choose a ${type === 'pdf' ? 'PDF' : 'audio'} file to upload.`
    return
  }

  if (usesFile && materialFile.value) {
    if (!isDriveConfigured(type)) {
      materialUploadError.value = `Google Drive ${type} folder is not configured. Add VITE_GOOGLE_DRIVE_${type.toUpperCase()}_FOLDER_ID to .env, then restart the app.`
      return
    }
    materialUploading.value = true
    materialUploadProgress.value = 0
    materialUploadError.value = ''
    try {
      const uploaded = await uploadMaterialFile(materialFile.value, type, {
        onProgress: (value) => { materialUploadProgress.value = value },
      })
      materialForm.value.url = uploaded.url
      materialFile.value = null
    } catch (e) {
      materialUploadError.value = e?.message || 'Unable to upload the file to Google Drive.'
      return
    } finally {
      materialUploading.value = false
    }
  }

  try {
    await content.saveMaterial(
      selectedCourseId.value,
      materialContext.value.chapterId,
      materialContext.value.sectionId,
      materialEditing.value?.id || '',
      materialForm.value,
    )
    closeMaterialModal()
  } catch { /* surfaced by store */ }
}

const removeChapter = async (chapter) => {
  if (!confirm(`Delete chapter “${chapter.title}” with all sections and materials?`)) return
  try {
    await content.removeChapter(selectedCourseId.value, chapter.id)
  } catch { /* surfaced by store */ }
}

const removeSection = async (chapter, section) => {
  if (!confirm(`Delete section “${section.title}” with all materials?`)) return
  try {
    await content.removeSection(selectedCourseId.value, chapter.id, section.id)
  } catch { /* surfaced by store */ }
}

const removeMaterial = async (chapter, section, material) => {
  if (!confirm(`Delete material “${material.title}”?`)) return
  try {
    await content.removeMaterial(
      selectedCourseId.value, chapter.id, section.id, material.id,
    )
  } catch { /* surfaced by store */ }
}

onMounted(() => {
  preloadGoogleDrive()
  const requested = route.query.course
  if (typeof requested === 'string' && requested) selectedCourseId.value = requested
})
</script>

<template>
  <div>
    <PageHeader
      title="Curriculum"
      subtitle="Structure each course into chapters, sections, and materials."
    />

    <div v-if="availableCourses.length" class="mb-6 w-full sm:max-w-md">
      <label class="label" for="curriculum-course">Course</label>
      <select id="curriculum-course" v-model="selectedCourseId" class="input">
        <option v-for="course in availableCourses" :key="course.id" :value="course.id">
          {{ course.title }}
        </option>
      </select>
    </div>

    <div v-if="content.error || content.progressError || coursesStore?.error" class="mb-6 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-200">
      <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
      {{ content.error || content.progressError || coursesStore.error }}
    </div>

    <div v-if="content.loading" class="card grid place-items-center gap-3 p-12 text-center">
      <Loader2 class="h-6 w-6 animate-spin text-gold-500" />
      <p class="text-sm text-slate-500">Loading curriculum…</p>
    </div>
    <div v-else-if="!availableCourses.length" class="card p-10 text-center text-slate-500">
      No published or managed courses are available.
    </div>
    <template v-else>
      <!-- Summary -->
      <div class="mb-6 grid grid-cols-2 gap-3 stagger sm:gap-4 xl:grid-cols-4">
        <div class="card flex items-center gap-3 p-4 sm:gap-4 sm:p-5">
          <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-500 text-ink-950 shadow-lg">
            <Layers class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Chapters</p>
            <p class="font-display text-2xl font-bold text-ink-950">{{ content.structureStats.chapters }}</p>
          </div>
        </div>
        <div class="card flex items-center gap-3 p-4 sm:gap-4 sm:p-5">
          <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-emerald-300 to-teal-500 text-ink-950 shadow-lg">
            <BookOpen class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Sections</p>
            <p class="font-display text-2xl font-bold text-ink-950">{{ content.structureStats.sections }}</p>
          </div>
        </div>
        <div class="card flex items-center gap-3 p-4 sm:gap-4 sm:p-5">
          <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-sky-300 to-blue-500 text-ink-950 shadow-lg">
            <FileText class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Materials</p>
            <p class="font-display text-2xl font-bold text-ink-950">{{ content.structureStats.materials }}</p>
          </div>
        </div>
        <div class="card flex items-center gap-3 p-4 sm:gap-4 sm:p-5">
          <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-slate-200 to-slate-400 text-ink-950 shadow-lg">
            <BookOpen class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Unsectioned</p>
            <p class="font-display text-2xl font-bold text-ink-950">{{ content.structureStats.legacy }}</p>
          </div>
        </div>
      </div>

      <div v-if="!auth.isTeacher && courseProgress.total" class="card mb-6 p-5">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Your course progress</p>
            <p class="font-display text-2xl font-bold text-ink-950">{{ courseProgress.percent }}%</p>
          </div>
          <p class="text-sm text-slate-500 sm:text-right">{{ courseProgress.done }} of {{ courseProgress.total }} materials completed</p>
        </div>
        <div class="mt-3 h-2 overflow-hidden rounded-full bg-slate-200">
          <div class="h-2 rounded-full bg-gradient-to-r from-gold-300 to-gold-500 transition-all duration-700" :style="{ width: courseProgress.percent + '%' }" />
        </div>
      </div>

      <div v-if="auth.isTeacher" class="mb-6 flex">
        <button class="btn-gold w-full sm:ml-auto sm:w-auto" @click="openChapter()"><Plus class="h-4 w-4" /> Add chapter</button>
      </div>

      <div v-if="!content.chapters.length" class="card grid place-items-center gap-3 p-12 text-center">
        <Layers class="h-10 w-10 text-slate-300" />
        <div>
          <p class="font-display text-lg font-bold text-ink-950">No chapters yet</p>
          <p class="mt-1 text-sm text-slate-400">
            {{ auth.isTeacher ? 'Add a chapter to start structuring this course.' : 'This course has no structured chapters yet.' }}
          </p>
        </div>
      </div>

      <div v-else class="space-y-4 sm:space-y-5">
        <article v-for="(chapter, chapterIndex) in content.chapters" :key="chapter.id" class="card overflow-hidden">
          <header class="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-gradient-to-r from-gold-50/60 to-white px-3 py-3 sm:gap-3 sm:px-5 sm:py-4">
            <button
              type="button"
              class="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-ink-950"
              :aria-label="isCollapsed(chapter.id) ? 'Expand chapter' : 'Collapse chapter'"
              @click="toggle(chapter.id)"
            >
              <ChevronRight v-if="isCollapsed(chapter.id)" class="h-4 w-4" />
              <ChevronDown v-else class="h-4 w-4" />
            </button>
            <div class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-500 text-ink-950 shadow">
              <Layers class="h-5 w-5" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-[11px] font-semibold uppercase tracking-wider text-gold-600">Chapter {{ chapterIndex + 1 }}</p>
              <h2 class="font-display text-lg font-bold text-ink-950">{{ chapter.title }}</h2>
              <p v-if="chapter.description" class="mt-0.5 text-sm text-slate-500">{{ chapter.description }}</p>
            </div>
            <span class="badge bg-slate-100 text-slate-600 ring-1 ring-slate-200">{{ chapter.sections.length }} sections</span>
            <div v-if="auth.isTeacher" class="flex gap-1">
              <button class="rounded-lg p-2 text-slate-400 transition hover:bg-gold-50 hover:text-gold-700" title="Edit chapter" @click="openChapter(chapter)">
                <Pencil class="h-4 w-4" />
              </button>
              <button class="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600" title="Delete chapter" @click="removeChapter(chapter)">
                <Trash2 class="h-4 w-4" />
              </button>
            </div>
          </header>

          <div v-show="!isCollapsed(chapter.id)" class="space-y-3 p-3 sm:space-y-4 sm:p-5">
            <div v-if="!chapter.sections.length" class="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
              No sections yet. {{ auth.isTeacher ? 'Add one below.' : '' }}
            </div>

            <div v-for="(section, sectionIndex) in chapter.sections" :key="section.id"
              class="rounded-xl border border-slate-200 bg-white/70">
              <div class="flex flex-wrap items-center gap-2 border-b border-slate-100 px-3 py-3 sm:gap-3 sm:px-4">
                <span class="grid h-8 min-w-8 place-items-center rounded-lg bg-slate-100 px-2 text-xs font-bold text-slate-600">
                  {{ chapterIndex + 1 }}.{{ sectionIndex + 1 }}
                </span>
                <div class="min-w-0 flex-1">
                  <h3 class="truncate text-sm font-semibold text-ink-950">{{ section.title }}</h3>
                  <p v-if="section.description" class="truncate text-xs text-slate-400">{{ section.description }}</p>
                </div>
                <span class="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">{{ section.materials.length }} materials</span>
                <div v-if="auth.isTeacher" class="flex gap-1">
                  <button class="rounded-lg p-1.5 text-slate-400 transition hover:bg-gold-50 hover:text-gold-700" title="Add material" @click="openMaterial(chapter, section)">
                    <Plus class="h-4 w-4" />
                  </button>
                  <button class="rounded-lg p-1.5 text-slate-400 transition hover:bg-gold-50 hover:text-gold-700" title="Edit section" @click="openSection(chapter, section)">
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button class="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600" title="Delete section" @click="removeSection(chapter, section)">
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div class="divide-y divide-slate-100">
                <div v-if="!section.materials.length" class="px-4 py-4 text-xs text-slate-400">
                  No materials in this section yet.
                </div>
                <div v-for="material in section.materials" :key="material.id"
                  class="flex flex-wrap items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4">
                  <div class="grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1" :class="meta(material.type).cls">
                    <component :is="meta(material.type).icon" class="h-4 w-4" />
                  </div>
                  <button class="min-w-0 flex-1 text-left" @click="openPreview(material, materialKey(chapter, section, material))">
                    <p class="truncate text-sm font-medium text-ink-950">{{ material.title }}</p>
                    <p class="text-xs text-slate-400">
                      {{ meta(material.type).label }}<span v-if="material.duration"> · {{ material.duration }}</span>
                    </p>
                  </button>
                  <template v-if="!auth.isTeacher">
                    <span v-if="isDone(materialKey(chapter, section, material))" class="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                      <CheckCircle2 class="h-3.5 w-3.5" /> Done
                    </span>
                    <span v-else-if="percentFor(materialKey(chapter, section, material), material.duration) > 0" class="badge bg-gold-50 text-gold-700 ring-1 ring-gold-200">
                      {{ percentFor(materialKey(chapter, section, material), material.duration) }}%
                    </span>
                  </template>
                  <button class="min-h-10 rounded-lg px-3 py-1.5 text-xs font-semibold text-gold-700 transition hover:bg-gold-50" @click="openPreview(material, materialKey(chapter, section, material))">
                    Preview
                  </button>
                  <div v-if="auth.isTeacher" class="flex gap-1">
                    <button class="rounded-lg p-1.5 text-slate-400 transition hover:bg-gold-50 hover:text-gold-700" title="Edit material" @click="openMaterial(chapter, section, material)">
                      <Pencil class="h-4 w-4" />
                    </button>
                    <button class="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600" title="Delete material" @click="removeMaterial(chapter, section, material)">
                      <Trash2 class="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <button v-if="auth.isTeacher" class="btn-ghost" type="button" @click="openSection(chapter)">
              <Plus class="h-4 w-4" /> Add section
            </button>
          </div>
        </article>
      </div>

      <!-- Legacy unsectioned lessons -->
      <article v-if="content.lessons.length" class="card mt-6 overflow-hidden">
        <header class="flex flex-wrap items-center gap-3 border-b border-slate-100 bg-slate-50 px-3 py-3 sm:px-5 sm:py-4">
          <div class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-slate-200 to-slate-400 text-ink-950">
            <BookOpen class="h-5 w-5" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Unsectioned materials</p>
            <h2 class="font-display text-lg font-bold text-ink-950">Legacy lessons</h2>
            <p class="mt-0.5 text-sm text-slate-500">Existing flat lessons that are not yet part of a chapter.</p>
          </div>
          <RouterLink v-if="auth.isTeacher" to="/lessons" class="btn-ghost w-full sm:w-auto">
            <Pencil class="h-4 w-4" /> Manage lessons
          </RouterLink>
        </header>
        <div class="divide-y divide-slate-100">
          <div v-for="lesson in content.lessons" :key="lesson.id" class="flex flex-wrap items-center gap-2 px-3 py-3 sm:gap-3 sm:px-5">
            <div class="grid h-9 w-9 shrink-0 place-items-center rounded-lg ring-1" :class="meta(lesson.type).cls">
              <component :is="meta(lesson.type).icon" class="h-4 w-4" />
            </div>
            <button class="min-w-0 flex-1 text-left" @click="openPreview(lesson, lessonKey(lesson))">
              <p class="truncate text-sm font-medium text-ink-950">{{ lesson.title }}</p>
              <p class="text-xs text-slate-400">
                {{ meta(lesson.type).label }}<span v-if="lesson.duration"> · {{ lesson.duration }}</span>
              </p>
            </button>
            <template v-if="!auth.isTeacher">
              <span v-if="isDone(lessonKey(lesson))" class="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
                <CheckCircle2 class="h-3.5 w-3.5" /> Done
              </span>
              <span v-else-if="percentFor(lessonKey(lesson), lesson.duration) > 0" class="badge bg-gold-50 text-gold-700 ring-1 ring-gold-200">
                {{ percentFor(lessonKey(lesson), lesson.duration) }}%
              </span>
            </template>
            <button class="min-h-10 rounded-lg px-3 py-1.5 text-xs font-semibold text-gold-700 transition hover:bg-gold-50" @click="openPreview(lesson, lessonKey(lesson))">
              Preview
            </button>
          </div>
        </div>
      </article>
    </template>

    <!-- Chapter editor -->
    <Modal :open="chapterModal" :title="chapterEditing ? 'Edit chapter' : 'New chapter'" @close="chapterModal = false">
      <form class="space-y-4" @submit.prevent="saveChapter">
        <div>
          <label class="label">Chapter title</label>
          <input v-model="chapterForm.title" class="input" required maxlength="120" placeholder="e.g. Foundations of the Faith" />
        </div>
        <div>
          <label class="label">Description</label>
          <textarea v-model="chapterForm.description" class="input" rows="3" maxlength="2000" placeholder="What this chapter covers…" />
        </div>
        <div>
          <label class="label">Order</label>
          <input v-model.number="chapterForm.order" class="input" type="number" min="0" max="9999" />
        </div>
        <button class="btn-gold w-full justify-center py-3" :disabled="content.saving">
          <Loader2 v-if="content.saving" class="h-4 w-4 animate-spin" />
          <Save v-else class="h-4 w-4" />
          {{ chapterEditing ? 'Save chapter' : 'Create chapter' }}
        </button>
      </form>
    </Modal>

    <!-- Section editor -->
    <Modal :open="sectionModal" :title="sectionEditing ? 'Edit section' : 'New section'" @close="sectionModal = false">
      <form class="space-y-4" @submit.prevent="saveSection">
        <div>
          <label class="label">Section title</label>
          <input v-model="sectionForm.title" class="input" required maxlength="120" placeholder="e.g. Weekly readings" />
        </div>
        <div>
          <label class="label">Description</label>
          <textarea v-model="sectionForm.description" class="input" rows="3" maxlength="2000" placeholder="Optional summary…" />
        </div>
        <div>
          <label class="label">Order</label>
          <input v-model.number="sectionForm.order" class="input" type="number" min="0" max="9999" />
        </div>
        <button class="btn-gold w-full justify-center py-3" :disabled="content.saving">
          <Loader2 v-if="content.saving" class="h-4 w-4 animate-spin" />
          <Save v-else class="h-4 w-4" />
          {{ sectionEditing ? 'Save section' : 'Create section' }}
        </button>
      </form>
    </Modal>

    <!-- Material editor -->
    <Modal :open="materialModal" :title="materialEditing ? 'Edit material' : 'New material'" @close="closeMaterialModal">
      <form class="space-y-4" @submit.prevent="saveMaterial">
        <div>
          <label class="label">Material title</label>
          <input v-model="materialForm.title" class="input" required maxlength="120" placeholder="e.g. Introduction video" />
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="label">Type</label>
            <select
              v-model="materialForm.type"
              class="input"
              :disabled="materialUploading"
              @change="resetMaterialUpload"
            >
              <option v-for="(option, key) in typeMeta" :key="key" :value="key">{{ option.label }}</option>
            </select>
          </div>
          <div>
            <label class="label">Duration</label>
            <input v-model="materialForm.duration" class="input" maxlength="40" placeholder="e.g. 12 min" />
          </div>
        </div>
        <div v-if="materialForm.type === 'video' || materialForm.type === 'link'">
          <label class="label">Resource URL</label>
          <input v-model="materialForm.url" class="input" maxlength="2048" placeholder="https://…" />
        </div>
        <div
          v-else-if="materialForm.type === 'audio' || materialForm.type === 'pdf'"
          class="space-y-2"
        >
          <label class="label">{{ materialForm.type === 'audio' ? 'Audio file' : 'PDF file' }}</label>
          <input
            type="file"
            class="input py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-gold-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-gold-700"
            :accept="materialForm.type === 'audio' ? 'audio/*' : 'application/pdf,.pdf'"
            :disabled="materialUploading"
            @change="handleMaterialFile"
          />
          <p v-if="materialFile" class="text-xs text-slate-500">
            {{ materialFile.name }} · {{ formatFileSize(materialFile.size) }}
          </p>
          <div v-if="materialUploading" class="space-y-1">
            <div class="h-2 overflow-hidden rounded-full bg-slate-200">
              <div
                class="h-2 rounded-full bg-gold-500 transition-all"
                :style="{ width: materialUploadProgress + '%' }"
              />
            </div>
            <p class="text-xs text-slate-500">Uploading to Google Drive… {{ materialUploadProgress }}%</p>
          </div>
          <p v-if="materialUploadError" class="text-xs font-medium text-rose-600">{{ materialUploadError }}</p>
          <a
            v-if="materialForm.url && !materialFile"
            :href="materialForm.url"
            target="_blank"
            rel="noopener"
            class="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-700 hover:underline"
          >
            <ExternalLink class="h-3.5 w-3.5" /> View current file
          </a>
          <p v-else-if="!materialForm.url && !materialFile" class="text-xs text-slate-400">
            The file will be uploaded to Google Drive and shown inline for students.
          </p>
        </div>
        <div>
          <label class="label">{{ materialForm.type === 'text' ? 'Content' : 'Notes' }}</label>
          <textarea v-model="materialForm.content" class="input" rows="5" maxlength="20000" :required="materialForm.type === 'text'" />
        </div>
        <div>
          <label class="label">Order</label>
          <input v-model.number="materialForm.order" class="input" type="number" min="0" max="9999" />
        </div>
        <button
          class="btn-gold w-full justify-center py-3"
          :disabled="content.saving || materialUploading"
        >
          <Loader2 v-if="content.saving || materialUploading" class="h-4 w-4 animate-spin" />
          <Save v-else class="h-4 w-4" />
          <template v-if="materialUploading">
            Uploading {{ materialUploadProgress }}%…
          </template>
          <template v-else>{{ materialEditing ? 'Save material' : 'Create material' }}</template>
        </button>
      </form>
    </Modal>

    <!-- Preview -->
    <Modal :open="Boolean(preview)" :title="preview?.title || 'Material'" wide @close="closePreview">
      <div v-if="preview" class="space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <span class="badge ring-1" :class="meta(preview.type).cls">{{ meta(preview.type).label }}</span>
          <span v-if="preview.duration" class="text-xs text-slate-400">{{ preview.duration }}</span>
          <span v-if="!auth.isTeacher && sessionCompleted" class="badge bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
            <CheckCircle2 class="h-3.5 w-3.5" /> Completed
          </span>
        </div>

        <div v-if="!auth.isTeacher && preview.progressKey" class="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200">
          <div class="flex items-center justify-between text-xs font-semibold">
            <span :class="sessionCompleted ? 'text-emerald-700' : 'text-slate-500'">
              {{ sessionCompleted ? 'Completed' : 'Learning progress' }}
            </span>
            <span class="text-slate-500">{{ sessionPercent }}%</span>
          </div>
          <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-200">
            <div
              class="h-2 rounded-full transition-all duration-500"
              :class="sessionCompleted ? 'bg-emerald-500' : 'bg-gradient-to-r from-gold-300 to-gold-500'"
              :style="{ width: sessionPercent + '%' }"
            />
          </div>
          <p class="mt-2 text-xs text-slate-400">
            <template v-if="sessionCompleted">This material is complete.</template>
            <template v-else-if="sessionRequiredSeconds > 0">
              Stay on this material for {{ formatSeconds(sessionRequiredSeconds) }} to complete it — {{ formatSeconds(sessionElapsedSeconds) }} so far. Keep this window open while studying so your time is counted.
            </template>
            <template v-else>Open the resource to mark this material complete.</template>
          </p>
        </div>

        <template v-if="preview.type === 'video' && preview.url">
          <iframe
            v-if="videoEmbedUrl"
            :src="videoEmbedUrl"
            class="aspect-video w-full rounded-xl bg-black ring-1 ring-slate-200"
            title="Video preview"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowfullscreen
          />
          <video
            v-else
            :src="preview.url"
            controls
            preload="metadata"
            class="max-h-[70vh] w-full rounded-xl bg-black ring-1 ring-slate-200"
          />
        </template>

        <template v-else-if="preview.type === 'audio' && preview.url">
          <iframe
            v-if="driveFileId(preview.url)"
            :src="preview.url"
            class="h-32 w-full rounded-xl bg-white ring-1 ring-slate-200"
            title="Audio preview"
            allow="autoplay"
          />
          <audio
            v-else
            :src="preview.url"
            controls
            preload="metadata"
            class="w-full"
          />
        </template>

        <iframe
          v-else-if="preview.type === 'pdf' && preview.url"
          :src="preview.url"
          class="h-[70vh] w-full rounded-xl bg-white ring-1 ring-slate-200"
          title="PDF preview"
        />

        <a
          v-else-if="preview.type === 'link' && preview.url"
          :href="preview.url"
          target="_blank"
          rel="noopener"
          class="btn-gold w-full justify-center py-3"
        >
          <ExternalLink class="h-4 w-4" /> Open link
        </a>

        <p v-if="preview.content" class="whitespace-pre-wrap leading-relaxed text-slate-600">{{ preview.content }}</p>

        <a
          v-if="preview.url && ['video', 'audio', 'pdf'].includes(preview.type)"
          :href="preview.url"
          target="_blank"
          rel="noopener"
          class="inline-flex items-center gap-1.5 text-xs font-semibold text-gold-700 transition hover:text-gold-800 hover:underline"
        >
          <ExternalLink class="h-3.5 w-3.5" /> Open in new tab
        </a>

        <p v-if="!preview.content && !preview.url" class="text-sm text-slate-400">
          This material does not have any content yet.
        </p>
      </div>
    </Modal>
  </div>
</template>
