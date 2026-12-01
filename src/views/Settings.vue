<script setup>
import { ref } from 'vue'
import PageHeader from '../components/PageHeader.vue'
import { Save, Palette, ShieldCheck, ServerCog, CheckCircle2 } from 'lucide-vue-next'

const saved = ref(false)
const branding = ref({ siteName: 'GkiMenteng Learning Suite', tagline: 'Elevate Your Mind', accent: '#c9a227' })
const toggles = ref({
  selfEnroll: true, publicCatalog: true, strictDeadlines: false,
  teacherCanGrade: true, studentAnalytics: true, maintenanceMode: false,
})

const save = () => { saved.value = true; setTimeout(() => (saved.value = false), 2500) }
const sections = [
  { key: 'selfEnroll', label: 'Student self-enrollment', desc: 'Allow students to enroll themselves from the catalog.' },
  { key: 'publicCatalog', label: 'Public course catalog', desc: 'Guests can browse published courses.' },
  { key: 'strictDeadlines', label: 'Strict deadlines', desc: 'Block late submissions entirely.' },
  { key: 'teacherCanGrade', label: 'Teachers can edit grades', desc: 'Grant gradebook write access to instructors.' },
  { key: 'studentAnalytics', label: 'Student-facing analytics', desc: 'Learners see their own progress reports.' },
  { key: 'maintenanceMode', label: 'Maintenance mode', desc: 'Take the platform offline for non-admins.' },
]
</script>

<template>
  <div>
    <PageHeader title="Settings" subtitle="Branding, permissions, and system configuration." />

    <!-- Branding -->
    <div class="card animate-fade-up p-6">
      <h2 class="flex items-center gap-2 font-display text-lg font-bold text-ink-950"><Palette class="h-5 w-5 text-gold-600" /> Branding</h2>
      <div class="mt-5 grid gap-5 md:grid-cols-3">
        <div><label class="label">Site name</label><input v-model="branding.siteName" class="input" /></div>
        <div><label class="label">Tagline</label><input v-model="branding.tagline" class="input" /></div>
        <div>
          <label class="label">Accent color</label>
          <div class="flex items-center gap-3">
            <input v-model="branding.accent" type="color" class="h-11 w-14 cursor-pointer rounded-xl border border-slate-300" />
            <code class="text-sm text-slate-500">{{ branding.accent }}</code>
          </div>
        </div>
      </div>
      <!-- Live preview -->
      <div class="mt-5 rounded-2xl bg-ink-950 p-6">
        <p class="font-display text-2xl font-bold text-white">{{ branding.siteName }}</p>
        <p class="text-xs uppercase tracking-[0.3em]" :style="{ color: branding.accent }">{{ branding.tagline }}</p>
      </div>
    </div>

    <!-- Permissions -->
    <div class="card mt-6 animate-fade-up p-6" style="animation-delay: 0.1s">
      <h2 class="flex items-center gap-2 font-display text-lg font-bold text-ink-950"><ShieldCheck class="h-5 w-5 text-gold-600" /> Permissions & Policies</h2>
      <div class="mt-4 divide-y divide-slate-100">
        <div v-for="s in sections" :key="s.key" class="flex items-center justify-between gap-6 py-4">
          <div>
            <p class="text-sm font-semibold text-ink-950">{{ s.label }}</p>
            <p class="text-xs text-slate-400">{{ s.desc }}</p>
          </div>
          <button class="relative h-7 w-12 shrink-0 rounded-full transition"
            :class="toggles[s.key] ? 'bg-gold-500' : 'bg-slate-300'"
            @click="toggles[s.key] = !toggles[s.key]">
            <span class="absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all"
              :class="toggles[s.key] ? 'left-6' : 'left-1'" />
          </button>
        </div>
      </div>
    </div>

    <!-- System -->
    <div class="card mt-6 flex animate-fade-up flex-wrap items-center justify-between gap-4 p-6" style="animation-delay: 0.18s">
      <div class="flex items-center gap-3">
        <ServerCog class="h-5 w-5 text-gold-600" />
        <div>
          <p class="text-sm font-semibold text-ink-950">System configuration</p>
          <p class="text-xs text-slate-400">v1.0.0 · All services operational</p>
        </div>
      </div>
      <button class="btn-gold" @click="save">
        <Save class="h-4 w-4" /> Save Changes
      </button>
    </div>

    <Transition name="fade">
      <div v-if="saved" class="fixed bottom-6 right-6 flex items-center gap-2 rounded-xl bg-ink-950 px-5 py-3 text-sm font-semibold text-gold-300 shadow-2xl ring-1 ring-gold-500/30">
        <CheckCircle2 class="h-4 w-4" /> Settings saved successfully
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.fade-enter-active, .fade-leave-active { transition: all .3s ease; }
.fade-enter-from, .fade-leave-to { opacity: 0; transform: translateY(8px); }
</style>