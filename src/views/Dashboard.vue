<script setup>
import { computed } from 'vue'
import { useDataStore } from '../stores/data'
import { useAuthStore } from '../stores/auth'
import { useCourseSelection } from '../composables/useCourseSelection'
import PageHeader from '../components/PageHeader.vue'
import StatCard from '../components/StatCard.vue'
import { Users, BookOpen, TrendingUp, Award, Clock, Activity } from 'lucide-vue-next'

const data = useDataStore()
const auth = useAuthStore()
const { availableCourses, selectedCourse, content } = useCourseSelection()
const upcomingAssignments = computed(() => content.assignments.filter((assignment) =>
  !content.submissions[assignment.id]?.some(item => item.studentId === auth.user?.id),
))
const iconMap = { upload: Activity, message: Activity, award: Award, user: Users }
</script>

<template>
  <div>
    <PageHeader
      :title="`Welcome back, ${auth.user?.name?.split(' ')[0] || 'there'}`"
      subtitle="Here's what's happening across your campus today."
    />

    <!-- Statistics -->
    <div class="grid grid-cols-2 gap-3 stagger sm:gap-5 xl:grid-cols-4">
      <StatCard label="Total Students" :value="data.users.filter(u => u.role === 'student').length" trend="+8 this month" :icon="Users" />
      <StatCard label="Active Courses" :value="availableCourses.filter(c => c.status === 'published').length" trend="Published courses" :icon="BookOpen" accent="from-emerald-300 to-teal-500" />
      <StatCard label="Avg. Completion" value="76%" trend="+4.2% vs last term" :icon="TrendingUp" accent="from-sky-300 to-blue-500" />
      <StatCard label="Certificates Issued" value="312" trend="+19 this week" :icon="Award" accent="from-rose-300 to-pink-500" />
    </div>

    <div class="mt-6 grid gap-4 animate-fade-up sm:mt-8 sm:gap-6 lg:grid-cols-3" style="animation-delay: 0.18s">
      <!-- Recent activity -->
      <div class="card min-w-0 p-4 sm:p-6 lg:col-span-2">
        <div class="mb-5 flex items-center gap-2">
          <Activity class="h-5 w-5 text-gold-600" />
          <h2 class="font-display text-lg font-bold text-ink-950">Recent Activity</h2>
        </div>
        <ul class="space-y-4">
          <li v-for="(a, i) in data.activities" :key="i" class="-mx-2 flex items-center gap-4 rounded-xl p-2 transition duration-200 hover:bg-slate-50">
            <div class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gold-50 text-gold-600 ring-1 ring-gold-200 transition-transform duration-300 hover:scale-110">
              <component :is="iconMap[a.icon] || Activity" class="h-5 w-5" />
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-slate-700">{{ a.text }}</p>
              <p class="text-xs text-slate-400">{{ a.time }}</p>
            </div>
          </li>
        </ul>
      </div>

      <!-- Upcoming tasks -->
      <div class="card min-w-0 p-4 sm:p-6">
        <div class="mb-5 flex items-center gap-2">
          <Clock class="h-5 w-5 text-gold-600" />
          <h2 class="font-display text-lg font-bold text-ink-950">Upcoming Tasks</h2>
        </div>
        <ul class="space-y-3">
          <li v-for="a in upcomingAssignments" :key="a.id"
              class="rounded-xl border border-slate-200 p-4 transition hover:border-gold-300 hover:bg-gold-50/40">
            <p class="text-sm font-semibold text-ink-950">{{ a.title }}</p>
            <p class="mt-0.5 text-xs text-slate-500">{{ selectedCourse?.title }}</p>
            <span class="badge mt-2 bg-amber-50 text-amber-700 ring-1 ring-amber-200">
              Due {{ a.dueAt?.toDate ? a.dueAt.toDate().toLocaleDateString() : '—' }}
            </span>
          </li>
          <p v-if="!upcomingAssignments.length" class="text-sm text-slate-400">All clear — nothing due.</p>
        </ul>
      </div>
    </div>
  </div>
</template>