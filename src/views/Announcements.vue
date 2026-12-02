<script setup>
import { ref } from 'vue'
import { useDataStore } from '../stores/data'
import { useAuthStore } from '../stores/auth'
import PageHeader from '../components/PageHeader.vue'
import Modal from '../components/Modal.vue'
import { Megaphone, Pin, Plus } from 'lucide-vue-next'

const data = useDataStore()
const auth = useAuthStore()
const show = ref(false)
const form = ref({ title: '', body: '', audience: 'All students', pinned: false })

const publish = () => {
  data.announcements.unshift({ id: Date.now(), author: auth.user?.name || 'Administrator', date: new Date().toISOString().slice(0, 10), ...form.value })
  form.value = { title: '', body: '', audience: 'All students', pinned: false }
  show.value = false
}
</script>

<template>
  <div>
    <div class="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
      <PageHeader title="Announcements" subtitle="News and course notifications." />
      <button v-if="auth.isTeacher" class="btn-gold w-full sm:mb-8 sm:w-auto" @click="show = true"><Plus class="h-4 w-4" /> New Announcement</button>
    </div>

    <div class="space-y-3 stagger sm:space-y-4">
      <article v-for="a in [...data.announcements].sort((x, y) => y.pinned - x.pinned)" :key="a.id"
        class="card card-hover p-4 sm:p-6" :class="a.pinned ? 'border-gold-300 bg-gradient-to-r from-gold-50/80 to-white' : ''">
        <div class="flex items-start gap-3 sm:gap-4">
          <div class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-950 text-gold-400 sm:h-11 sm:w-11">
            <Megaphone class="h-5 w-5" />
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2">
              <h3 class="font-display text-lg font-bold text-ink-950">{{ a.title }}</h3>
              <span v-if="a.pinned" class="badge bg-gold-100 text-gold-800 ring-1 ring-gold-300"><Pin class="h-3 w-3" /> Pinned</span>
            </div>
            <p class="mt-1 text-sm leading-relaxed text-slate-600">{{ a.body }}</p>
            <p class="mt-3 text-xs text-slate-400">{{ a.author }} · {{ a.date }} · {{ a.audience }}</p>
          </div>
        </div>
      </article>
    </div>

    <Modal :open="show" title="New Announcement" @close="show = false">
      <form class="space-y-4" @submit.prevent="publish">
        <div><label class="label">Title</label><input v-model="form.title" class="input" required /></div>
        <div><label class="label">Message</label><textarea v-model="form.body" rows="4" class="input" required /></div>
        <div>
          <label class="label">Audience</label>
          <select v-model="form.audience" class="input">
            <option>All students</option><option>All staff</option>
            <option v-for="c in data.categories" :key="c">{{ c }}</option>
          </select>
        </div>
        <label class="flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" v-model="form.pinned" class="accent-[#c9a227]" /> Pin to top
        </label>
        <button class="btn-gold w-full justify-center">Publish</button>
      </form>
    </Modal>
  </div>
</template>