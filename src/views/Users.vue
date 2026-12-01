<script setup>
import { ref, computed, onMounted } from 'vue'
import { useUsersStore } from '../stores/users'
import { useAuthStore } from '../stores/auth'
import PageHeader from '../components/PageHeader.vue'
import {
  Search, RefreshCw, Users as UsersIcon, GraduationCap, ShieldCheck,
  Trash2, Loader2, AlertCircle, Mail,
} from 'lucide-vue-next'

const usersStore = useUsersStore()
const auth = useAuthStore()

const q = ref('')
const role = ref('all')

const roleOptions = ['student', 'teacher', 'administrator']

const filtered = computed(() =>
  usersStore.users.filter(u =>
    (role.value === 'all' || u.role === role.value) &&
    (u.name + u.email).toLowerCase().includes(q.value.toLowerCase()),
  ),
)

const stats = computed(() => ({
  total: usersStore.users.length,
  students: usersStore.users.filter(u => u.role === 'student').length,
  teachers: usersStore.users.filter(u => u.role === 'teacher').length,
  admins: usersStore.users.filter(u => u.role === 'administrator').length,
}))

const isSelf = (u) => u.id === auth.user?.id

const load = () => usersStore.fetchUsers().catch(() => {})

onMounted(() => { if (!usersStore.loaded) load() })

const changeRole = async (u, event) => {
  const next = event.target.value
  if (next === u.role) return
  try {
    await usersStore.updateRole(u.id, next)
  } catch {
    event.target.value = u.role
  }
}

const toggleActive = async (u) => {
  try {
    await usersStore.updateActive(u.id, !u.active)
  } catch { /* surfaced by store */ }
}

const remove = async (u) => {
  if (isSelf(u)) return
  if (!confirm(`Remove the profile for “${u.name}”? The sign-in account is not deleted.`)) return
  try {
    await usersStore.removeUser(u.id)
  } catch { /* surfaced by store */ }
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-end justify-between gap-4">
      <PageHeader title="User Management" subtitle="Manage roles and access for every member of the suite." />
      <button class="btn-ghost" :disabled="usersStore.loading" @click="load">
        <RefreshCw class="h-4 w-4" :class="usersStore.loading ? 'animate-spin' : ''" /> Refresh
      </button>
    </div>

    <!-- Stats -->
    <div class="grid gap-4 stagger sm:grid-cols-2 xl:grid-cols-4">
      <div class="card p-5">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Total members</p>
            <p class="mt-1.5 font-display text-2xl font-bold text-ink-950">{{ stats.total }}</p>
          </div>
          <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-500 text-ink-950 shadow-lg">
            <UsersIcon class="h-5 w-5" />
          </div>
        </div>
      </div>
      <div class="card p-5">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Students</p>
            <p class="mt-1.5 font-display text-2xl font-bold text-ink-950">{{ stats.students }}</p>
          </div>
          <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-slate-200 to-slate-400 text-ink-950 shadow-lg">
            <GraduationCap class="h-5 w-5" />
          </div>
        </div>
      </div>
      <div class="card p-5">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Teachers</p>
            <p class="mt-1.5 font-display text-2xl font-bold text-ink-950">{{ stats.teachers }}</p>
          </div>
          <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-emerald-300 to-teal-500 text-ink-950 shadow-lg">
            <GraduationCap class="h-5 w-5" />
          </div>
        </div>
      </div>
      <div class="card p-5">
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">Administrators</p>
            <p class="mt-1.5 font-display text-2xl font-bold text-ink-950">{{ stats.admins }}</p>
          </div>
          <div class="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-ink-800 to-ink-950 text-gold-300 shadow-lg">
            <ShieldCheck class="h-5 w-5" />
          </div>
        </div>
      </div>
    </div>

    <!-- Filters -->
    <div class="mt-8 mb-6 flex flex-col gap-4 animate-fade-up sm:flex-row sm:items-center">
      <div class="relative max-w-sm flex-1">
        <Search class="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input v-model="q" class="input pl-10" placeholder="Search by name or email…" />
      </div>
      <select v-model="role" class="input max-w-[200px]">
        <option value="all">All roles</option>
        <option value="student">Students</option>
        <option value="teacher">Teachers</option>
        <option value="administrator">Administrators</option>
      </select>
    </div>

    <!-- Error -->
    <div v-if="usersStore.error" class="mb-6 flex items-start gap-2 rounded-xl bg-rose-50 px-4 py-3 text-sm font-medium text-rose-600 ring-1 ring-rose-200">
      <AlertCircle class="mt-0.5 h-4 w-4 shrink-0" />
      <span>{{ usersStore.error }}</span>
    </div>

    <!-- Loading -->
    <div v-if="usersStore.loading && !usersStore.users.length" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <div v-for="i in 6" :key="i" class="card animate-pulse p-5">
        <div class="flex items-center gap-4">
          <div class="h-12 w-12 rounded-full bg-slate-200" />
          <div class="flex-1 space-y-2">
            <div class="h-3 w-2/3 rounded bg-slate-200" />
            <div class="h-3 w-1/2 rounded bg-slate-100" />
          </div>
        </div>
        <div class="mt-5 h-9 rounded-lg bg-slate-100" />
      </div>
    </div>

    <!-- Users -->
    <div v-else-if="filtered.length" class="grid gap-4 stagger sm:grid-cols-2 xl:grid-cols-3">
      <div v-for="u in filtered" :key="u.id" class="card card-hover group flex flex-col p-5">
        <div class="flex items-start gap-4">
          <div class="h-12 w-12 shrink-0 overflow-hidden rounded-full ring-2 ring-gold-500/20">
            <img v-if="u.photoURL" :src="u.photoURL" alt="" class="h-full w-full object-cover" />
            <div v-else class="grid h-full w-full place-items-center bg-gradient-to-br from-gold-300 to-gold-500 text-sm font-bold text-ink-950">
              {{ (u.name || '?').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() }}
            </div>
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-1.5">
              <p class="truncate font-semibold text-ink-950">{{ u.name }}</p>
              <span v-if="isSelf(u)" class="badge bg-gold-100 text-gold-800 ring-1 ring-gold-200">You</span>
            </div>
            <p class="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-400">
              <Mail class="h-3 w-3 shrink-0" /> {{ u.email }}
            </p>
          </div>
          <button
            class="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-300 transition hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30"
            :disabled="isSelf(u)"
            title="Remove profile"
            @click="remove(u)"
          >
            <Trash2 class="h-4 w-4" />
          </button>
        </div>

        <div class="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <select
            class="input max-w-[155px] py-2 text-xs font-semibold capitalize"
            :value="u.role"
            :disabled="isSelf(u) || usersStore.saving"
            @change="changeRole(u, $event)"
          >
            <option v-for="r in roleOptions" :key="r" :value="r" class="bg-white text-slate-700">{{ r }}</option>
          </select>

          <button
            type="button"
            class="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition"
            :class="u.active ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'"
            :disabled="isSelf(u) || usersStore.saving"
            @click="toggleActive(u)"
          >
            <span class="h-2 w-2 rounded-full" :class="u.active ? 'bg-emerald-500' : 'bg-slate-400'" />
            {{ u.active ? 'Active' : 'Inactive' }}
          </button>
        </div>
      </div>
    </div>

    <!-- Empty -->
    <div v-else class="card grid place-items-center gap-3 p-16 text-center">
      <Loader2 v-if="usersStore.loading" class="h-6 w-6 animate-spin text-gold-500" />
      <UsersIcon v-else class="h-10 w-10 text-slate-300" />
      <p class="text-sm text-slate-400">
        {{ usersStore.loading ? 'Loading members…' : 'No members match your filters yet.' }}
      </p>
    </div>
  </div>
</template>
