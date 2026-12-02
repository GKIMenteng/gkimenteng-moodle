<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  LayoutDashboard, Library, FolderCog, Layers, BrainCircuit,
  FileText, GraduationCap, Megaphone, Users, BarChart3,
  Settings, Search, Bell, LogOut, Sparkles, Menu,
} from 'lucide-vue-next'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const collapsed = ref(false)
const mobileOpen = ref(false)
const scrolled = ref(false)

const nav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/catalog', label: 'Course Catalog', icon: Library },
  { to: '/manage', label: 'Course Management', icon: FolderCog, roles: ['teacher', 'administrator'] },
  { to: '/curriculum', label: 'Curriculum', icon: Layers },
  { to: '/quiz', label: 'Quiz & Exams', icon: BrainCircuit },
  { to: '/assignments', label: 'Assignments', icon: FileText },
  { to: '/grades', label: 'Grades', icon: GraduationCap },
  { to: '/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/users', label: 'Users', icon: Users, roles: ['administrator'] },
  { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['teacher', 'administrator'] },
  { to: '/settings', label: 'Settings', icon: Settings, roles: ['administrator'] },
]

const visibleNav = nav.filter(n => !n.roles || n.roles.includes(auth.user?.role))
const isActive = (to) => route.path.startsWith(to)

const showLabels = computed(() => mobileOpen.value || !collapsed.value)

const handleLogout = async () => {
  await auth.logout()
  router.replace('/login')
}

const toggleSidebar = () => {
  if (window.matchMedia('(min-width: 1024px)').matches) collapsed.value = !collapsed.value
  else mobileOpen.value = !mobileOpen.value
}

const onScroll = () => { scrolled.value = window.scrollY > 8 }

watch(() => route.path, () => { mobileOpen.value = false })
onMounted(() => { window.addEventListener('scroll', onScroll, { passive: true }); onScroll() })
onUnmounted(() => window.removeEventListener('scroll', onScroll))
</script>

<template>
  <div class="flex min-h-screen">
    <!-- Mobile overlay -->
    <Transition name="overlay">
      <div
        v-if="mobileOpen"
        class="fixed inset-0 z-40 bg-ink-950/50 backdrop-blur-sm lg:hidden"
        @click="mobileOpen = false"
      />
    </Transition>

    <!-- Sidebar -->
    <aside
      class="fixed inset-y-0 left-0 z-50 flex w-[min(18rem,88vw)] flex-col overflow-hidden bg-ink-950 text-slate-300 shadow-2xl transition-[width,transform] duration-300 ease-out lg:z-40 lg:w-72 lg:shadow-none"
      :class="[
        collapsed ? 'lg:w-20' : 'lg:w-72',
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      ]"
    >
      <!-- Ambient glow -->
      <div class="pointer-events-none absolute -top-24 left-1/2 h-52 w-52 -translate-x-1/2 rounded-full bg-gold-500/20 blur-3xl" />
      <div class="pointer-events-none absolute bottom-0 left-0 h-40 w-full bg-gradient-to-t from-gold-500/5 to-transparent" />

      <!-- Brand -->
      <div class="relative flex items-center gap-3 px-5 py-6">
        <div class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-gold-300 to-gold-600 text-ink-950 shadow-lg shadow-gold-500/30 transition-transform duration-500 hover:rotate-6 hover:scale-105">
          <Sparkles class="h-6 w-6" />
        </div>
        <div v-if="showLabels" class="leading-tight">
          <p class="font-display text-xl font-bold text-white">Gki<span class="text-shimmer">Menteng</span></p>
          <p class="text-[11px] uppercase tracking-[0.25em] text-gold-400">Learning Suite</p>
        </div>
      </div>

      <!-- Nav -->
      <nav aria-label="Main navigation" class="relative mt-2 flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        <router-link
          v-for="item in visibleNav" :key="item.to" :to="item.to" :title="item.label"
          class="group relative flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-medium transition-all duration-200"
          :class="isActive(item.to)
            ? 'bg-gradient-to-r from-gold-500/20 to-transparent text-gold-300'
            : 'text-slate-400 hover:bg-white/5 hover:text-white'"
          @click="mobileOpen = false"
        >
          <span
            v-if="isActive(item.to)"
            class="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-gold-300 to-gold-500"
          />
          <component
            :is="item.icon"
            class="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-110"
            :stroke-width="isActive(item.to) ? 2.4 : 1.8"
          />
          <span v-if="showLabels">{{ item.label }}</span>
        </router-link>
      </nav>

      <!-- User footer -->
      <div class="relative border-t border-white/10 p-4">
        <div class="flex items-center gap-3">
          <div class="h-10 w-10 shrink-0 overflow-hidden rounded-full ring-2 ring-gold-500/20">
            <img v-if="auth.user?.photoURL" :src="auth.user.photoURL" alt="Profile" class="h-full w-full object-cover" />
            <div v-else class="grid h-full w-full place-items-center bg-gradient-to-br from-gold-400 to-gold-600 font-bold text-ink-950">
              {{ auth.initials }}
            </div>
          </div>
          <div v-if="showLabels" class="min-w-0 flex-1">
            <p class="truncate text-sm font-semibold text-white">{{ auth.user?.name }}</p>
            <p class="truncate text-xs capitalize text-gold-400">{{ auth.user?.role }}</p>
          </div>
          <button
            v-if="showLabels"
            type="button"
            class="grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-white/10 hover:text-white"
            aria-label="Sign out"
            title="Sign out"
            @click="handleLogout"
          >
            <LogOut class="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>

    <!-- Main -->
    <div
      class="flex min-h-screen flex-1 flex-col transition-[margin] duration-300 ease-out"
      :class="collapsed ? 'lg:ml-20' : 'lg:ml-72'"
    >
      <!-- Topbar -->
      <header
        class="sticky top-0 z-30 flex items-center gap-2 border-b border-slate-200/70 bg-white/85 px-3 py-2.5 backdrop-blur-xl transition-shadow duration-300 sm:gap-4 sm:px-6 sm:py-3.5 lg:px-8"
        :class="scrolled ? 'shadow-[0_10px_30px_-18px_rgba(10,13,23,0.35)]' : ''"
      >
        <button
          class="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-slate-500 transition hover:bg-slate-100 hover:text-ink-950 active:scale-95"
          aria-label="Toggle sidebar"
          @click="toggleSidebar"
        >
          <Menu class="h-5 w-5" />
        </button>

        <div class="relative hidden max-w-md flex-1 sm:block">
          <Search class="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input class="input pl-10" placeholder="Search courses, lessons, people…" />
        </div>

        <p class="min-w-0 flex-1 truncate font-display text-sm font-semibold text-ink-950 sm:hidden">{{ route.meta.title }}</p>

        <div class="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          <button class="relative grid h-10 w-10 place-items-center rounded-xl border border-slate-200 text-slate-500 transition hover:border-gold-400 hover:text-gold-600 hover:shadow-md">
            <Bell class="h-5 w-5" />
            <span class="pulse-dot absolute right-2 top-2 h-2 w-2 rounded-full bg-gold-500 ring-2 ring-white" />
          </button>
          <div class="hidden h-10 w-10 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-gold-400 to-gold-600 text-sm font-bold text-ink-950 sm:grid">
            <img v-if="auth.user?.photoURL" :src="auth.user.photoURL" alt="Profile" class="h-full w-full object-cover" />
            <template v-else>{{ auth.initials }}</template>
          </div>
        </div>
      </header>

      <main class="min-w-0 flex-1 px-4 py-5 sm:px-6 sm:py-8 lg:p-8">
        <router-view v-slot="{ Component }">
          <transition name="page" mode="out-in">
            <component :is="Component" />
          </transition>
        </router-view>
      </main>

      <footer class="px-4 pb-6 text-center text-[11px] leading-relaxed text-slate-400 sm:px-6 sm:text-xs lg:px-8">
        © 2026 GkiMenteng Learning Suite — Crafted with Vue 3 &amp; Tailwind CSS v4
      </footer>
    </div>
  </div>
</template>

<style scoped>
.page-enter-active { transition: all 0.4s cubic-bezier(0.16, 0.84, 0.44, 1); }
.page-leave-active { transition: all 0.2s ease; }
.page-enter-from { opacity: 0; transform: translateY(14px) scale(0.99); filter: blur(4px); }
.page-leave-to { opacity: 0; transform: translateY(-8px); filter: blur(2px); }

.overlay-enter-active, .overlay-leave-active { transition: opacity 0.3s ease; }
.overlay-enter-from, .overlay-leave-to { opacity: 0; }
</style>
