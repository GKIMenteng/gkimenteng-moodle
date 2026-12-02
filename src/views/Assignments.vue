<script setup>
import { reactive, ref, watch } from 'vue'
import { useCourseSelection } from '../composables/useCourseSelection'
import PageHeader from '../components/PageHeader.vue'
import { AlertCircle, Loader2, MessageSquareQuote, Plus, Save, UploadCloud } from 'lucide-vue-next'

const { auth, content, coursesStore, availableCourses, selectedCourseId } = useCourseSelection()
const assignmentForm = ref({ title: '', description: '', due: new Date().toISOString().slice(0, 10) })
const notes = reactive({})

watch(() => content.submissions, (groups) => {
  Object.entries(groups).forEach(([assignmentId, items]) => {
    const own = items.find(item => item.studentId === auth.user?.id)
    if (own && notes[assignmentId] === undefined) notes[assignmentId] = own.note || ''
  })
}, { deep: true })

const studentSubmission = (assignment) =>
  (content.submissions[assignment.id] || []).find(item => item.studentId === auth.user?.id)

const formatDue = (value) => {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : null
  return date ? date.toLocaleDateString() : 'No due date'
}

const createAssignment = async () => {
  try {
    await content.saveAssignment(selectedCourseId.value, '', assignmentForm.value)
    await content.fetchCourseContent(selectedCourseId.value, auth.user.id, auth.isTeacher)
    assignmentForm.value = { title: '', description: '', due: new Date().toISOString().slice(0, 10) }
  } catch {
    // The store exposes the error to the page.
  }
}

const submit = async (assignment) => {
  try {
    await content.submitAssignment(
      selectedCourseId.value, assignment.id, auth.user, notes[assignment.id],
    )
  } catch {
    // The store exposes the error to the page.
  }
}

const grade = async (assignment, submission) => {
  try {
    await content.gradeSubmission(
      selectedCourseId.value, assignment.id, submission,
      submission.grade, submission.feedback,
    )
  } catch {
    // The store exposes the error to the page.
  }
}
</script>

<template>
  <div>
    <PageHeader title="Assignments" subtitle="Assignments and submissions are stored with their Firestore course." />

    <div v-if="availableCourses.length" class="mb-6 max-w-md">
      <label class="label" for="assignment-course">Course</label>
      <select id="assignment-course" v-model="selectedCourseId" class="input">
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
      <p class="text-sm text-slate-500">Loading assignments…</p>
    </div>
    <div v-else-if="!availableCourses.length" class="card p-10 text-center text-slate-500">
      No published or managed courses are available.
    </div>
    <template v-else>
      <form v-if="auth.isTeacher" class="card mb-6 grid gap-4 p-5 md:grid-cols-2" @submit.prevent="createAssignment">
        <h2 class="font-display text-lg font-bold text-ink-950 md:col-span-2">Create an assignment</h2>
        <div>
          <label class="label">Title</label>
          <input v-model="assignmentForm.title" class="input" required maxlength="120" />
        </div>
        <div>
          <label class="label">Due date</label>
          <input v-model="assignmentForm.due" class="input" type="date" required />
        </div>
        <div class="md:col-span-2">
          <label class="label">Instructions</label>
          <textarea v-model="assignmentForm.description" class="input" rows="3" maxlength="5000" />
        </div>
        <button class="btn-gold md:col-span-2" :disabled="content.saving">
          <Plus class="h-4 w-4" /> Create assignment
        </button>
      </form>

      <div v-if="!content.assignments.length" class="card p-10 text-center text-slate-500">
        No assignments have been added to this course yet.
      </div>
      <div v-else class="grid gap-5 stagger md:grid-cols-2 xl:grid-cols-3">
        <article v-for="assignment in content.assignments" :key="assignment.id" class="card flex flex-col p-6">
          <div class="flex items-start justify-between gap-3">
            <span class="badge bg-gold-50 text-gold-700 ring-1 ring-gold-200">Assignment</span>
            <span class="text-xs font-medium text-slate-400">Due {{ formatDue(assignment.dueAt) }}</span>
          </div>
          <h3 class="mt-3 font-display text-lg font-bold text-ink-950">{{ assignment.title }}</h3>
          <p v-if="assignment.description" class="mt-2 whitespace-pre-wrap text-sm text-slate-600">{{ assignment.description }}</p>

          <form v-if="!auth.isTeacher" class="mt-5 space-y-3" @submit.prevent="submit(assignment)">
            <div v-if="studentSubmission(assignment)?.feedback" class="rounded-xl bg-gold-50 p-4 ring-1 ring-gold-200">
              <p class="flex items-center gap-1.5 text-xs font-semibold text-gold-700">
                <MessageSquareQuote class="h-3.5 w-3.5" /> Teacher feedback
              </p>
              <p class="mt-1 text-sm text-slate-600">{{ studentSubmission(assignment).feedback }}</p>
              <p class="mt-2 text-right font-display text-2xl font-bold text-gold-700">
                {{ studentSubmission(assignment).grade }}
              </p>
            </div>
            <label class="label">Your submission / note</label>
            <textarea v-model="notes[assignment.id]" class="input" rows="3" maxlength="5000"
              :disabled="studentSubmission(assignment)?.status === 'graded'" required />
            <button v-if="studentSubmission(assignment)?.status !== 'graded'" class="btn-gold w-full justify-center"
              :disabled="content.saving">
              <UploadCloud class="h-4 w-4" />
              {{ studentSubmission(assignment) ? 'Update submission' : 'Submit assignment' }}
            </button>
            <p v-else class="text-xs font-medium text-emerald-700">Graded</p>
          </form>

          <div v-else class="mt-5 space-y-4">
            <p class="text-xs font-semibold uppercase tracking-wide text-slate-400">
              {{ (content.submissions[assignment.id] || []).length }} submissions
            </p>
            <div v-for="submission in content.submissions[assignment.id] || []" :key="submission.studentId"
              class="rounded-xl border border-slate-200 p-4">
              <p class="font-semibold text-ink-950">{{ submission.studentName }}</p>
              <p class="mt-1 whitespace-pre-wrap text-sm text-slate-600">{{ submission.note || 'No note provided.' }}</p>
              <div class="mt-3 grid gap-2">
                <input v-model.number="submission.grade" class="input" type="number" min="0" max="100" placeholder="Grade (0-100)" />
                <textarea v-model="submission.feedback" class="input" rows="2" maxlength="1000" placeholder="Feedback" />
                <button class="btn-ghost justify-center" :disabled="content.saving" @click="grade(assignment, submission)">
                  <Save class="h-4 w-4" /> Save grade
                </button>
              </div>
            </div>
            <p v-if="!content.submissions[assignment.id]?.length" class="text-sm text-slate-400">
              No submissions yet.
            </p>
          </div>
        </article>
      </div>
    </template>
  </div>
</template>
