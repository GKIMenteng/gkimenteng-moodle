<script setup>
import { computed } from 'vue'
import { useCourseSelection } from '../composables/useCourseSelection'
import PageHeader from '../components/PageHeader.vue'
import StatCard from '../components/StatCard.vue'
import { AlertCircle, Percent, TrendingUp, UserCheck } from 'lucide-vue-next'

const { content, coursesStore, availableCourses, selectedCourseId } = useCourseSelection()

const completion = computed(() => {
  if (!availableCourses.value.length) return '—'
  const average = availableCourses.value.reduce((sum, course) => sum + course.progress, 0) /
    availableCourses.value.length
  return `${average.toFixed(0)}%`
})

const submissionCount = computed(() =>
  Object.values(content.submissions).reduce((sum, items) => sum + items.length, 0),
)

const averageGrade = computed(() => {
  if (!content.gradeRows.length) return '—'
  const average = content.gradeRows.reduce((sum, row) => sum + row.avg, 0) /
    content.gradeRows.length
  return `${average.toFixed(1)}`
})

const gradeRows = computed(() => [...content.gradeRows].sort((a, b) => b.avg - a.avg))
</script>

<template>
  <div>
    <PageHeader title="Reports" subtitle="Course completion and grade reports from Firestore." />

    <div v-if="coursesStore.error || content.error" class="mb-6 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-200">
      <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
      {{ coursesStore.error || content.error }}
    </div>

    <div class="grid gap-3 stagger sm:grid-cols-3 sm:gap-5">
      <StatCard label="Avg. Course Completion" :value="completion" trend="Across available courses" :icon="Percent" />
      <StatCard label="Assignment Submissions" :value="submissionCount" trend="For the selected course" :icon="UserCheck" accent="from-emerald-300 to-teal-500" />
      <StatCard class="col-span-2 sm:col-span-1" label="Avg. Performance" :value="averageGrade" trend="From graded submissions" :icon="TrendingUp" accent="from-sky-300 to-blue-500" />
    </div>

    <div v-if="availableCourses.length" class="mt-6 w-full sm:mt-8 sm:max-w-md">
      <label class="label" for="reports-course">Course report details</label>
      <select id="reports-course" v-model="selectedCourseId" class="input">
        <option v-for="course in availableCourses" :key="course.id" :value="course.id">
          {{ course.title }}
        </option>
      </select>
    </div>

    <div class="mt-6 grid gap-4 animate-fade-up sm:mt-8 sm:gap-6 lg:grid-cols-2">
      <div class="card min-w-0 p-4 sm:p-6">
        <h2 class="font-display text-lg font-bold text-ink-950">Completion by Course</h2>
        <div v-if="availableCourses.length" class="mt-5 space-y-5">
          <div v-for="course in availableCourses.filter(item => item.status === 'published')" :key="course.id">
            <div class="mb-1.5 flex justify-between text-sm">
              <span class="font-medium text-slate-700">{{ course.title }}</span>
              <span class="font-semibold text-gold-700">{{ course.progress }}%</span>
            </div>
            <div class="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-500 transition-all duration-700"
                :style="{ width: `${course.progress}%` }" />
            </div>
          </div>
        </div>
        <p v-else class="mt-5 text-sm text-slate-400">No courses are available for reporting.</p>
      </div>

      <div class="card min-w-0 p-4 sm:p-6">
        <h2 class="font-display text-lg font-bold text-ink-950">Student Performance</h2>
        <div v-if="content.loading" class="mt-4 text-sm text-slate-400">Loading grades…</div>
        <div v-else-if="!gradeRows.length" class="mt-4 text-sm text-slate-400">
          No graded submissions for this course yet.
        </div>
        <div v-else class="mt-4 space-y-3 sm:hidden">
          <article v-for="row in gradeRows" :key="row.studentId" class="rounded-xl border border-slate-100 p-3">
            <div class="flex items-center justify-between gap-3">
              <span class="min-w-0 truncate font-medium text-slate-700">{{ row.student }}</span>
              <span class="shrink-0 font-semibold text-ink-950">{{ row.avg.toFixed(1) }}</span>
            </div>
            <span class="badge mt-2 ring-1" :class="row.avg >= 85 ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : row.avg >= 75 ? 'bg-gold-50 text-gold-700 ring-gold-200' : 'bg-rose-50 text-rose-600 ring-rose-200'">
              {{ row.avg >= 85 ? 'Excellent' : row.avg >= 75 ? 'Good' : 'At Risk' }}
            </span>
          </article>
        </div>
        <div v-if="!content.loading && gradeRows.length" class="hidden overflow-x-auto sm:block">
        <table class="mt-4 w-full min-w-[440px] text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
              <th class="py-2 font-semibold">Student</th>
              <th class="py-2 text-center font-semibold">Score</th>
              <th class="py-2 text-right font-semibold">Standing</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in gradeRows" :key="row.studentId" class="border-b border-slate-100">
              <td class="py-3 font-medium text-slate-700">{{ row.student }}</td>
              <td class="py-3 text-center font-semibold text-ink-950">{{ row.avg.toFixed(1) }}</td>
              <td class="py-3 text-right">
                <span class="badge ring-1" :class="row.avg >= 85 ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : row.avg >= 75 ? 'bg-gold-50 text-gold-700 ring-gold-200' : 'bg-rose-50 text-rose-600 ring-rose-200'">
                  {{ row.avg >= 85 ? 'Excellent' : row.avg >= 75 ? 'Good' : 'At Risk' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        </div>
      </div>
    </div>
  </div>
</template>
