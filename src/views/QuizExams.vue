<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useCourseSelection } from '../composables/useCourseSelection'
import PageHeader from '../components/PageHeader.vue'
import { AlertCircle, BrainCircuit, CheckCircle2, Loader2, Plus, Save, Timer } from 'lucide-vue-next'

const { auth, content, coursesStore, availableCourses, selectedCourseId } = useCourseSelection()
const selectedQuizId = ref('')
const started = ref(false)
const answers = reactive({})
const quizForm = ref({ title: '', type: 'quiz', timeLimit: 10 })
const questionForm = ref(emptyQuestion())

const selectedQuiz = computed(() =>
  content.quizzes.find(quiz => quiz.id === selectedQuizId.value) || null,
)
const currentQuestions = computed(() => content.questions[selectedQuizId.value] || [])
const attempted = computed(() => currentQuestions.value.length > 0 &&
  currentQuestions.value.every(question =>
    Boolean(content.responses[`${selectedQuizId.value}:${question.id}`]?.length),
  ),
)
const allAnswered = computed(() => currentQuestions.value.length > 0 &&
  currentQuestions.value.every(question => String(answers[question.id] || '').trim()),
)

function emptyQuestion() {
  return {
    prompt: '', type: 'multiple-choice', optionA: '', optionB: '',
    optionC: '', optionD: '', answer: '',
  }
}

watch(() => content.quizzes, (quizzes) => {
  if (!quizzes.some(quiz => quiz.id === selectedQuizId.value)) {
    selectedQuizId.value = quizzes[0]?.id || ''
  }
}, { deep: true })
watch(selectedQuizId, () => {
  started.value = false
  Object.keys(answers).forEach(key => delete answers[key])
})

const start = () => {
  if (attempted.value) return
  Object.keys(answers).forEach(key => delete answers[key])
  started.value = true
}

const finish = async () => {
  if (!selectedQuiz.value || content.saving) return
  try {
    await content.submitQuiz(
      selectedCourseId.value, selectedQuiz.value.id, auth.user, answers,
    )
    started.value = false
  } catch {
    // The store exposes the error to the page.
  }
}

const saveQuiz = async () => {
  if (!selectedCourseId.value || content.saving) return
  try {
    const id = await content.saveQuiz(selectedCourseId.value, '', quizForm.value)
    await content.fetchCourseContent(selectedCourseId.value, auth.user.id, auth.isTeacher)
    selectedQuizId.value = id
    quizForm.value = { title: '', type: 'quiz', timeLimit: 10 }
  } catch {
    // The store exposes the error to the page.
  }
}

const addQuestion = async () => {
  if (!selectedQuiz.value || content.saving) return
  try {
    await content.saveQuestion(selectedCourseId.value, selectedQuiz.value.id, questionForm.value)
    await content.fetchCourseContent(selectedCourseId.value, auth.user.id, auth.isTeacher)
    questionForm.value = emptyQuestion()
  } catch {
    // The store exposes the error to the page.
  }
}

const gradeResponse = async (question, response) => {
  try {
    await content.gradeResponse(
      selectedCourseId.value, selectedQuizId.value, question.id,
      response, response.grade, response.feedback,
    )
  } catch {
    // The store exposes the error to the page.
  }
}
</script>

<template>
  <div>
    <PageHeader title="Quiz & Exams" subtitle="Assessments and responses are stored with their Firestore course." />

    <div v-if="availableCourses.length" class="mb-6 max-w-md">
      <label class="label" for="quiz-course">Course</label>
      <select id="quiz-course" v-model="selectedCourseId" class="input">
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
      <p class="text-sm text-slate-500">Loading assessments…</p>
    </div>
    <div v-else-if="!availableCourses.length" class="card p-10 text-center text-slate-500">
      No published or managed courses are available.
    </div>
    <template v-else>
      <div v-if="auth.isTeacher" class="card mb-6 p-5">
        <h2 class="mb-4 font-display text-lg font-bold text-ink-950">Create a quiz or exam</h2>
        <form class="grid gap-4 sm:grid-cols-3" @submit.prevent="saveQuiz">
          <div class="sm:col-span-1">
            <label class="label">Title</label>
            <input v-model="quizForm.title" class="input" required maxlength="120" />
          </div>
          <div>
            <label class="label">Type</label>
            <select v-model="quizForm.type" class="input">
              <option value="quiz">Quiz</option>
              <option value="exam">Exam</option>
            </select>
          </div>
          <div>
            <label class="label">Time limit (minutes)</label>
            <input v-model.number="quizForm.timeLimit" class="input" type="number" min="1" max="600" required />
          </div>
          <button class="btn-gold sm:col-span-3" :disabled="content.saving">
            <Plus class="h-4 w-4" /> Create assessment
          </button>
        </form>
      </div>

      <div v-if="content.quizzes.length" class="mb-6 max-w-md">
        <label class="label" for="quiz-select">Assessment</label>
        <select id="quiz-select" v-model="selectedQuizId" class="input">
          <option v-for="quiz in content.quizzes" :key="quiz.id" :value="quiz.id">
            {{ quiz.type === 'exam' ? 'Exam' : 'Quiz' }}: {{ quiz.title }}
          </option>
        </select>
      </div>

      <div v-if="!content.quizzes.length" class="card p-10 text-center text-slate-500">
        No quizzes or exams have been added to this course yet.
      </div>
      <template v-else-if="selectedQuiz">
        <div v-if="auth.isTeacher" class="card mb-6 p-5">
          <h2 class="font-display text-lg font-bold text-ink-950">Add a question</h2>
          <form class="mt-4 grid gap-4 md:grid-cols-2" @submit.prevent="addQuestion">
            <div class="md:col-span-2">
              <label class="label">Question</label>
              <textarea v-model="questionForm.prompt" class="input" rows="2" maxlength="1000" required />
            </div>
            <div>
              <label class="label">Answer type</label>
              <select v-model="questionForm.type" class="input">
                <option value="multiple-choice">Multiple choice</option>
                <option value="true-false">True / False</option>
                <option value="short-answer">Short answer</option>
              </select>
            </div>
            <div v-if="questionForm.type === 'multiple-choice'" class="grid grid-cols-2 gap-3">
              <div v-for="key in ['optionA', 'optionB', 'optionC', 'optionD']" :key="key">
                <label class="label">{{ key.slice(-1) }}</label>
                <input v-model="questionForm[key]" class="input" maxlength="250" required />
              </div>
            </div>
            <div v-else-if="questionForm.type === 'true-false'">
              <label class="label">Correct answer</label>
              <select v-model="questionForm.answer" class="input" required>
                <option value="True">True</option>
                <option value="False">False</option>
              </select>
            </div>
            <div v-else>
              <label class="label">Expected answer</label>
              <input v-model="questionForm.answer" class="input" maxlength="500" required />
            </div>
            <div v-if="questionForm.type === 'multiple-choice'" class="md:col-span-2">
              <label class="label">Correct answer</label>
              <select v-model="questionForm.answer" class="input" required>
                <option v-for="key in ['optionA', 'optionB', 'optionC', 'optionD']"
                  :key="key" :value="questionForm[key]" :disabled="!questionForm[key]">
                  {{ key.slice(-1) }} — {{ questionForm[key] || 'Enter this option first' }}
                </option>
              </select>
            </div>
            <button class="btn-gold md:col-span-2" :disabled="content.saving">
              <Save class="h-4 w-4" /> Save question
            </button>
          </form>
        </div>

        <div v-if="!started && !attempted" class="card mx-auto max-w-xl p-10 text-center">
          <BrainCircuit class="mx-auto h-12 w-12 text-gold-500" />
          <h2 class="mt-4 font-display text-2xl font-bold text-ink-950">{{ selectedQuiz.title }}</h2>
          <p class="mt-2 text-sm text-slate-500">
            {{ selectedQuiz.type === 'exam' ? 'Exam' : 'Quiz' }} ·
            {{ currentQuestions.length }} questions · {{ selectedQuiz.timeLimit }} minutes
          </p>
          <button v-if="currentQuestions.length" class="btn-gold mt-6" @click="start">
            <Timer class="h-4 w-4" /> Start {{ selectedQuiz.type }}
          </button>
          <p v-else class="mt-4 text-sm text-slate-400">This assessment has no questions yet.</p>
        </div>

        <div v-else-if="started" class="mx-auto max-w-2xl space-y-6">
          <div v-for="(question, index) in currentQuestions" :key="question.id" class="card p-6">
            <p class="text-xs font-semibold uppercase tracking-wider text-gold-600">Question {{ index + 1 }}</p>
            <p class="mt-2 font-semibold text-ink-950">{{ question.prompt }}</p>
            <div v-if="question.type === 'multiple-choice'" class="mt-4 space-y-2">
              <label v-for="key in ['optionA', 'optionB', 'optionC', 'optionD']" :key="key"
                class="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm hover:border-gold-400">
                <input v-model="answers[question.id]" type="radio" :name="question.id"
                  :value="question[key]" class="accent-[#c9a227]" />
                {{ question[key] }}
              </label>
            </div>
            <div v-else-if="question.type === 'true-false'" class="mt-4 flex gap-3">
              <button v-for="value in ['True', 'False']" :key="value"
                class="btn-ghost flex-1 justify-center"
                :class="answers[question.id] === value ? 'border-gold-400 bg-gold-50 text-gold-700' : ''"
                type="button" @click="answers[question.id] = value">
                {{ value }}
              </button>
            </div>
            <input v-else v-model="answers[question.id]" class="input mt-4" maxlength="1000" placeholder="Type your answer…" />
          </div>
          <p v-if="!allAnswered" class="text-sm text-amber-700">Answer every question before submitting.</p>
          <button class="btn-gold w-full justify-center py-3" :disabled="content.saving || !allAnswered" @click="finish">
            <Loader2 v-if="content.saving" class="h-4 w-4 animate-spin" />
            Submit answers
          </button>
        </div>
        <div v-else class="card mx-auto max-w-xl p-10 text-center">
          <CheckCircle2 class="mx-auto h-14 w-14 text-emerald-500" />
          <h2 class="mt-4 font-display text-2xl font-bold text-ink-950">Answers submitted</h2>
          <p class="mt-2 text-slate-500">Your teacher will review your responses.</p>
        </div>

        <div v-if="auth.isTeacher" class="mt-8 space-y-4">
          <h2 class="font-display text-lg font-bold text-ink-950">Student responses</h2>
          <div v-for="(question, index) in currentQuestions" :key="question.id" class="card p-5">
            <p class="text-sm font-semibold text-ink-950">{{ index + 1 }}. {{ question.prompt }}</p>
            <p v-if="question.answer" class="mt-2 text-xs font-medium text-emerald-700">Answer key: {{ question.answer }}</p>
            <div v-for="response in content.responses[`${selectedQuiz.id}:${question.id}`] || []"
              :key="response.studentId" class="mt-4 rounded-xl border border-slate-200 p-4">
              <p class="font-semibold text-ink-950">{{ response.studentName }}</p>
              <p class="mt-1 whitespace-pre-wrap text-sm text-slate-600">{{ response.answer || 'No answer provided.' }}</p>
              <div class="mt-3 grid gap-2 sm:grid-cols-2">
                <input v-model.number="response.grade" class="input" type="number" min="0" max="100" placeholder="Grade (0-100)" />
                <textarea v-model="response.feedback" class="input" rows="2" maxlength="1000" placeholder="Feedback" />
                <button class="btn-ghost justify-center sm:col-span-2"
                  :disabled="content.saving || response.grade == null"
                  @click="gradeResponse(question, response)">
                  <Save class="h-4 w-4" /> Save grade
                </button>
              </div>
            </div>
            <p v-if="!content.responses[`${selectedQuiz.id}:${question.id}`]?.length"
              class="mt-2 text-sm text-slate-400">No responses yet.</p>
          </div>
        </div>
      </template>
    </template>
  </div>
</template>
