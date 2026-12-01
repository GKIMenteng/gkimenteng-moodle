<script setup>
import { ref } from 'vue'
import { useDataStore } from '../stores/data'
import PageHeader from '../components/PageHeader.vue'
import Modal from '../components/Modal.vue'
import { UploadCloud, MessageSquareQuote } from 'lucide-vue-next'

const data = useDataStore()
const showSubmit = ref(false)
const active = ref(null)
const note = ref('')

const statusCls = {
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  submitted: 'bg-sky-50 text-sky-700 ring-sky-200',
  graded: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
}

const openSubmit = (a) => { active.value = a; note.value = ''; showSubmit.value = true }
const doSubmit = () => { data.submitAssignment(active.value.id, note.value); showSubmit.value = false }
</script>

<template>
  <div>
    <PageHeader title="Assignments" subtitle="Submit work before the deadline and review feedback." />

    <div class="grid gap-5 stagger md:grid-cols-2 xl:grid-cols-3">
      <div v-for="a in data.assignments" :key="a.id" class="card card-hover flex flex-col p-6">
        <div class="flex items-start justify-between">
          <span class="badge ring-1" :class="statusCls[a.status]">{{ a.status }}</span>
          <span class="text-xs font-medium" :class="a.due < '2026-12-01' ? 'text-rose-500' : 'text-slate-400'">Due {{ a.due }}</span>
        </div>
        <h3 class="mt-3 font-display text-lg font-bold text-ink-950">{{ a.title }}</h3>
        <p class="text-sm text-slate-500">{{ a.course }}</p>

        <!-- Feedback -->
        <div v-if="a.feedback" class="mt-4 rounded-xl bg-gold-50 p-4 ring-1 ring-gold-200">
          <p class="flex items-center gap-1.5 text-xs font-semibold text-gold-700"><MessageSquareQuote class="h-3.5 w-3.5" /> Teacher feedback</p>
          <p class="mt-1 text-sm text-slate-600">{{ a.feedback }}</p>
          <p v-if="a.grade" class="mt-2 text-right font-display text-2xl font-bold text-gold-700">{{ a.grade }}</p>
        </div>

        <button v-if="a.status === 'pending'" class="btn-gold mt-auto w-full justify-center pt-2.5" @click="openSubmit(a)">
          <UploadCloud class="h-4 w-4" /> Submit Work
        </button>
        <p v-else class="mt-auto pt-4 text-xs text-slate-400">
          {{ a.status === 'submitted' ? 'Awaiting grading…' : 'Graded' }}
        </p>
      </div>
    </div>

    <Modal :open="showSubmit" :title="'Submit — ' + active?.title" @close="showSubmit = false">
      <div class="space-y-4">
        <label class="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-8 text-center transition hover:border-gold-400 hover:bg-gold-50/40">
          <UploadCloud class="h-8 w-8 text-gold-500" />
          <span class="text-sm font-medium text-slate-600">Drop your file here or click to browse</span>
          <input type="file" class="hidden" />
        </label>
        <div>
          <label class="label">Note to instructor</label>
          <textarea v-model="note" rows="3" class="input" placeholder="Anything the teacher should know…" />
        </div>
        <button class="btn-gold w-full justify-center" @click="doSubmit">Submit Assignment</button>
      </div>
    </Modal>
  </div>
</template>