<script setup>
import { computed } from 'vue'
import { useCourseSelection } from '../composables/useCourseSelection'
import PageHeader from '../components/PageHeader.vue'
import { AlertCircle, GraduationCap, Loader2 } from 'lucide-vue-next'

const { auth, content, coursesStore, availableCourses, selectedCourseId } = useCourseSelection()

const gradeRows = computed(() => {
  if (auth.isTeacher) return content.gradeRows

  const items = content.assignments.flatMap((assignment) => {
    const submission = (content.submissions[assignment.id] || [])
      .find(item => item.studentId === auth.user?.id)
    return submission?.grade == null
      ? []
      : [{ itemId: `assignment:${assignment.id}`, grade: Number(submission.grade) }]
  })
  Object.entries(content.responses).forEach(([responseKey, responses]) => {
    const [quizId, questionId] = responseKey.split(':')
    responses.forEach((response) => {
      if (response.studentId === auth.user?.id && response.grade != null) {
        items.push({
          itemId: `quiz:${quizId}:${questionId}`,
          grade: Number(response.grade),
        })
      }
    })
  })
  if (!items.length) return []
  return [{
    studentId: auth.user.id,
    student: auth.user.name,
    items,
    avg: items.reduce((sum, item) => sum + item.grade, 0) / items.length,
  }]
})

const gradeFor = (row, assignmentId) =>
  row.items.find(item => item.itemId === assignmentId)?.grade
</script>

<template>
  <div>
    <PageHeader title="Grades" :subtitle="auth.isTeacher ? 'Review grades for courses you manage.' : 'Your graded assignment results.'" />

    <div v-if="availableCourses.length" class="mb-6 max-w-md">
      <label class="label" for="grades-course">Course</label>
      <select id="grades-course" v-model="selectedCourseId" class="input">
        <option v-for="course in availableCourses" :key="course.id" :value="course.id">
          {{ course.title }}
        </option>
      </select>
    </div>
    <div v-if="content.error || coursesStore.error" class="mb-6 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700 ring-1 ring-rose-200">
      <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
      {{ content.error || coursesStore.error }}
    </div>
    <div v-if="content.loading" class="card grid place-items-center gap-3 p-12 text-center">
      <Loader2 class="h-6 w-6 animate-spin text-gold-500" />
      <p class="text-sm text-slate-500">Loading grades…</p>
    </div>
    <div v-else-if="!availableCourses.length" class="card p-10 text-center text-slate-500">
      No published or managed courses are available.
    </div>
    <div v-else-if="!content.gradeItems.length" class="card p-10 text-center text-slate-500">
      This course has no graded items yet.
    </div>
    <div v-else-if="!gradeRows.length" class="card p-10 text-center text-slate-500">
      No assignment grades have been recorded for this course yet.
    </div>
    <div v-else class="card animate-fade-up overflow-x-auto">
      <table class="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr class="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
            <th class="px-6 py-4 font-semibold">Student</th>
            <th v-for="item in content.gradeItems" :key="item.id"
              class="px-6 py-4 text-center font-semibold">{{ item.title }}</th>
            <th class="px-6 py-4 text-center font-semibold">Average</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in gradeRows" :key="row.studentId" class="border-b border-slate-100 hover:bg-gold-50/30">
            <td class="px-6 py-4">
              <div class="flex items-center gap-3">
                <div class="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-gold-300 to-gold-500 text-xs font-bold text-ink-950">
                  {{ row.student.split(' ').map(word => word[0]).join('') }}
                </div>
                <span class="font-semibold text-ink-950">{{ row.student }}</span>
              </div>
            </td>
            <td v-for="item in content.gradeItems" :key="item.id" class="px-6 py-4 text-center font-medium text-slate-600">
              {{ gradeFor(row, item.id) ?? '—' }}
            </td>
            <td class="px-6 py-4 text-center">
              <span class="badge ring-1" :class="row.avg >= 85 ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-gold-50 text-gold-700 ring-gold-200'">
                <GraduationCap class="h-3.5 w-3.5" /> {{ row.avg.toFixed(1) }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
