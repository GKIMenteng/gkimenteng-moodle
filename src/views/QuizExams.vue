<script setup>
import { ref, computed } from 'vue'
import { useDataStore } from '../stores/data'
import PageHeader from '../components/PageHeader.vue'
import { Timer, CheckCircle2, RotateCcw, BrainCircuit } from 'lucide-vue-next'

const data = useDataStore()
const answers = ref({})
const started = ref(false)
const finished = ref(false)

const score = computed(() =>
  data.quiz.questions.reduce((sum, q) => {
    const a = (answers.value[q.id] || '').trim().toLowerCase()
    return sum + (a === q.answer.toLowerCase() ? 1 : 0)
  }, 0)
)

const start = () => { started.value = true; finished.value = false; answers.value = {} }
const finish = () => {
  finished.value = true
  data.quizResults.unshift({ date: new Date().toISOString().slice(0, 10), score: score.value, total: data.quiz.questions.length })
}
</script>

<template>
  <div>
    <PageHeader title="Quiz & Exams" :subtitle="data.quiz.title + ' · ' + data.quiz.timeLimit + ' min limit'" />

    <!-- Intro -->
    <div v-if="!started" class="card mx-auto max-w-xl animate-scale-in p-10 text-center">
      <BrainCircuit class="mx-auto h-12 w-12 text-gold-500" />
      <h2 class="mt-4 font-display text-2xl font-bold text-ink-950">{{ data.quiz.title }}</h2>
      <p class="mt-2 text-sm text-slate-500">{{ data.quiz.questions.length }} questions · multiple choice, true/false & short answer</p>
      <button class="btn-gold mt-6" @click="start"><Timer class="h-4 w-4" /> Start Quiz</button>
    </div>

    <!-- Taking -->
    <div v-else-if="!finished" class="mx-auto max-w-2xl space-y-6 stagger">
      <div v-for="(q, i) in data.quiz.questions" :key="q.id" class="card p-6">
        <p class="text-xs font-semibold uppercase tracking-wider text-gold-600">Question {{ i + 1 }} · {{ q.type }}</p>
        <p class="mt-2 font-semibold text-ink-950">{{ q.prompt }}</p>

        <div v-if="q.type === 'mcq'" class="mt-4 space-y-2">
          <label v-for="opt in q.options" :key="opt"
            class="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm transition hover:border-gold-400"
            :class="answers[q.id] === opt ? 'border-gold-400 bg-gold-50 ring-2 ring-gold-300/40' : ''">
            <input type="radio" :name="'q' + q.id" :value="opt" v-model="answers[q.id]" class="accent-[#c9a227]" />
            {{ opt }}
          </label>
        </div>

        <div v-else-if="q.type === 'truefalse'" class="mt-4 flex gap-3">
          <button v-for="opt in ['True', 'False']" :key="opt"
            class="flex-1 rounded-xl border px-4 py-3 text-sm font-semibold transition"
            :class="answers[q.id] === opt ? 'border-gold-400 bg-gold-50 text-gold-700' : 'border-slate-200 hover:border-gold-300'"
            @click="answers[q.id] = opt">{{ opt }}</button>
        </div>

        <input v-else v-model="answers[q.id]" class="input mt-4" placeholder="Type your answer…" />
      </div>

      <button class="btn-gold w-full justify-center py-3" @click="finish">Submit Answers</button>
    </div>

    <!-- Result -->
    <div v-else class="card mx-auto max-w-xl animate-scale-in p-10 text-center">
      <CheckCircle2 class="mx-auto h-14 w-14 text-emerald-500" />
      <h2 class="mt-4 font-display text-3xl font-bold text-ink-950">{{ score }} / {{ data.quiz.questions.length }}</h2>
      <p class="mt-1 text-slate-500">{{ score / data.quiz.questions.length >= 0.7 ? 'Outstanding work!' : 'Keep practicing — review the lessons.' }}</p>
      <button class="btn-ghost mt-6" @click="start"><RotateCcw class="h-4 w-4" /> Retake Quiz</button>
    </div>

    <!-- History -->
    <div v-if="data.quizResults.length" class="card mt-10 p-6">
      <h3 class="font-display text-lg font-bold text-ink-950">Attempt History</h3>
      <ul class="mt-3 space-y-2 text-sm">
        <li v-for="(r, i) in data.quizResults" :key="i" class="flex justify-between border-b border-slate-100 pb-2">
          <span class="text-slate-500">{{ r.date }}</span>
          <span class="font-semibold" :class="r.score / r.total >= 0.7 ? 'text-emerald-600' : 'text-rose-500'">{{ r.score }}/{{ r.total }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>