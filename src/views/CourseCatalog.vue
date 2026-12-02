<script setup>
import { ref, computed, onMounted } from 'vue'
import { useCoursesStore } from '../stores/courses'
import { useAuthStore } from '../stores/auth'
import PageHeader from '../components/PageHeader.vue'
import { Search, Users, BookOpen, CheckCircle2, Loader2 } from 'lucide-vue-next'

const coursesStore = useCoursesStore()
const auth = useAuthStore()
const q = ref('')
const cat = ref('All')

const load = async () => {
  try {
    if (!coursesStore.loaded) await coursesStore.fetchCourses()
    await coursesStore.fetchEnrollmentStatus(auth.user.id)
  } catch {
    // The store exposes the error to the page.
  }
}

const toggleEnrollment = async (courseId) => {
  try {
    await coursesStore.toggleEnrollment(courseId, auth.user.id)
  } catch {
    // The store exposes the error to the page.
  }
}

onMounted(load)

const filtered = computed(() =>
  coursesStore.published.filter(c =>
    (cat.value === 'All' || c.category === cat.value) &&
    (c.title + c.teacher).toLowerCase().includes(q.value.toLowerCase()),
  ),
)

const categories = computed(() => [...new Set(coursesStore.published.map(c => c.category))])
</script>

<template>
  <div>
    <PageHeader title="Course Catalog" subtitle="Explore programs crafted by world-class faculty." />

    <div v-if="coursesStore.error" class="mb-6 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-200">
      {{ coursesStore.error }}
    </div>

    <!-- Search + categories -->
    <div class="mb-6 flex animate-fade-up flex-col gap-4 sm:mb-8 md:flex-row md:items-center" style="animation-delay: 0.05s">
      <div class="relative max-w-sm flex-1">
        <Search class="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input v-model="q" class="input pl-10" placeholder="Search by title or instructor…" />
      </div>
      <div class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:flex-wrap md:overflow-visible">
        <button v-for="c in ['All', ...categories]" :key="c"
          class="shrink-0 rounded-full px-4 py-2 text-xs font-semibold transition"
          :class="cat === c ? 'bg-ink-950 text-gold-300 shadow-lg' : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:ring-gold-400'"
          @click="cat = c">{{ c }}</button>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="coursesStore.loading && !coursesStore.courses.length" class="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
      <div v-for="i in 6" :key="i" class="card animate-pulse overflow-hidden">
        <div class="h-32 bg-slate-200" />
        <div class="space-y-3 p-5">
          <div class="h-4 w-2/3 rounded bg-slate-200" />
          <div class="h-3 w-1/2 rounded bg-slate-100" />
          <div class="h-10 rounded-lg bg-slate-100" />
        </div>
      </div>
    </div>

    <!-- Cards -->
    <div v-else-if="filtered.length" class="grid gap-4 stagger sm:gap-6 sm:grid-cols-2 xl:grid-cols-3">
      <article v-for="c in filtered" :key="c.id" class="card card-hover group overflow-hidden">
        <div class="relative h-32 overflow-hidden bg-gradient-to-br p-5" :class="c.color">
          <div class="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-white/25 blur-xl transition-transform duration-700 group-hover:scale-150" />
          <span class="badge relative bg-white/90 text-ink-950 shadow-sm">{{ c.category }}</span>
        </div>
        <div class="p-4 sm:p-5">
          <h3 class="font-display text-lg font-bold text-ink-950">{{ c.title }}</h3>
          <p class="mt-0.5 text-sm text-slate-500">{{ c.teacher }}</p>
          <div class="mt-3 flex items-center gap-4 text-xs text-slate-500">
            <span class="inline-flex items-center gap-1"><BookOpen class="h-3.5 w-3.5" /> {{ c.lessons }} lessons</span>
            <span class="inline-flex items-center gap-1"><Users class="h-3.5 w-3.5" /> {{ c.students }} students</span>
          </div>
          <!-- Progress if enrolled -->
          <div v-if="coursesStore.enrolledIds.has(c.id)" class="mt-4">
            <div class="h-1.5 rounded-full bg-slate-100">
              <div class="h-1.5 rounded-full bg-gradient-to-r from-gold-300 to-gold-500 transition-all duration-700" :style="{ width: c.progress + '%' }" />
            </div>
            <p class="mt-1 text-xs font-medium text-gold-700">{{ c.progress }}% complete</p>
          </div>
          <button class="mt-4 w-full" :disabled="coursesStore.saving" :class="coursesStore.enrolledIds.has(c.id) ? 'btn-ghost' : 'btn-gold'" @click="toggleEnrollment(c.id)">
            <CheckCircle2 v-if="coursesStore.enrolledIds.has(c.id)" class="h-4 w-4" />
            {{ coursesStore.enrolledIds.has(c.id) ? 'Enrolled — click to leave' : 'Enroll Now' }}
          </button>
        </div>
      </article>
    </div>

    <!-- Empty -->
    <div v-else class="card grid place-items-center gap-3 py-16 text-center">
      <Loader2 v-if="coursesStore.loading" class="h-6 w-6 animate-spin text-gold-500" />
      <BookOpen v-else class="h-10 w-10 text-slate-300" />
      <p class="text-slate-400">
        {{ coursesStore.loading ? 'Loading courses…' : 'No published courses match your search.' }}
      </p>
    </div>
  </div>
</template>
