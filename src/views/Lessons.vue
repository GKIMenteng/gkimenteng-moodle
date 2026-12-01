<script setup>
import { ref, computed } from 'vue'
import { useDataStore } from '../stores/data'
import PageHeader from '../components/PageHeader.vue'
import { FileText, Video, Music, File, MousePointerClick, PlayCircle, Download } from 'lucide-vue-next'

const data = useDataStore()
const selectedId = ref(null)

const typeMeta = {
  video: { icon: Video, cls: 'bg-rose-50 text-rose-600 ring-rose-200' },
  text: { icon: FileText, cls: 'bg-emerald-50 text-emerald-600 ring-emerald-200' },
  audio: { icon: Music, cls: 'bg-violet-50 text-violet-600 ring-violet-200' },
  pdf: { icon: File, cls: 'bg-sky-50 text-sky-600 ring-sky-200' },
  interactive: { icon: MousePointerClick, cls: 'bg-gold-50 text-gold-700 ring-gold-200' },
}

const current = computed(() => data.lessons.find(l => l.id === selectedId.value))
</script>

<template>
  <div>
    <PageHeader title="Lessons" subtitle="Rich multi-format learning content." />

    <div class="grid gap-6 lg:grid-cols-5">
      <!-- Lesson list -->
      <div class="space-y-3 stagger lg:col-span-2">
        <button v-for="l in data.lessons" :key="l.id"
          class="card flex w-full items-center gap-4 p-4 text-left"
          :class="selectedId === l.id ? 'border-gold-400 ring-2 ring-gold-300/40' : 'card-hover'"
          @click="selectedId = l.id">
          <div class="grid h-11 w-11 shrink-0 place-items-center rounded-xl ring-1" :class="typeMeta[l.type].cls">
            <component :is="typeMeta[l.type].icon" class="h-5 w-5" />
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-ink-950">{{ l.title }}</p>
            <p class="text-xs capitalize text-slate-400">{{ l.type }} · {{ l.duration }}</p>
          </div>
        </button>
      </div>

      <!-- Viewer -->
      <div class="card animate-fade-up p-8 lg:col-span-3" style="animation-delay: 0.12s">
        <template v-if="current">
          <span class="badge capitalize" :class="typeMeta[current.type].cls + ' ring-1'">{{ current.type }}</span>
          <h2 class="mt-3 font-display text-2xl font-bold text-ink-950">{{ current.title }}</h2>

          <!-- Video -->
          <div v-if="current.type === 'video'" class="mt-6 grid aspect-video place-items-center rounded-2xl bg-gradient-to-br from-ink-950 to-ink-800">
            <PlayCircle class="h-16 w-16 cursor-pointer text-gold-400 transition hover:scale-110" />
          </div>
          <!-- Audio -->
          <div v-else-if="current.type === 'audio'" class="mt-6 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-700 p-6">
            <div class="flex items-center gap-4">
              <Music class="h-10 w-10 text-white" />
              <div class="h-2 flex-1 rounded-full bg-white/30"><div class="h-2 w-1/3 rounded-full bg-white" /></div>
              <span class="text-xs font-semibold text-white">{{ current.duration }}</span>
            </div>
          </div>
          <!-- PDF -->
          <div v-else-if="current.type === 'pdf'" class="mt-6">
            <div class="mb-4 grid aspect-[3/4] max-w-sm place-items-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50">
              <File class="h-12 w-12 text-slate-300" />
            </div>
            <button class="btn-ghost"><Download class="h-4 w-4" /> Download {{ current.title }}</button>
          </div>
          <!-- Interactive -->
          <div v-else-if="current.type === 'interactive'" class="mt-6 rounded-2xl bg-gradient-to-br from-gold-50 to-amber-100 p-6 ring-1 ring-gold-200">
            <p class="text-sm font-semibold text-gold-800">Interactive exercise</p>
            <div class="mt-3 grid grid-cols-3 gap-3">
              <div v-for="i in 6" :key="i" class="grid h-16 cursor-pointer place-items-center rounded-xl bg-white font-bold text-gold-700 shadow transition duration-300 hover:-translate-y-1 hover:rotate-2 hover:shadow-lg">
                {{ ['ref', 'reactive', 'props', 'emit', 'slot', 'watch'][i - 1] }}
              </div>
            </div>
          </div>

          <p class="mt-6 leading-relaxed text-slate-600">{{ current.content }}</p>
        </template>
        <div v-else class="grid h-64 place-items-center text-center text-slate-400">
          <p>Select a lesson on the left to begin.</p>
        </div>
      </div>
    </div>
  </div>
</template>