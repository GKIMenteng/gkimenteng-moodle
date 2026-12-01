<script setup>
import { useDataStore } from '../stores/data'
import PageHeader from '../components/PageHeader.vue'
import StatCard from '../components/StatCard.vue'
import { TrendingUp, UserCheck, Percent } from 'lucide-vue-next'

const data = useDataStore()
</script>

<template>
  <div>
    <PageHeader title="Reports" subtitle="Completion, participation, and performance analytics." />

    <div class="grid gap-5 stagger sm:grid-cols-3">
      <StatCard label="Course Completion" value="76%" trend="+4.2% this term" :icon="Percent" />
      <StatCard label="Active Participation" value="84%" trend="+6.1% this term" :icon="UserCheck" accent="from-emerald-300 to-teal-500" />
      <StatCard label="Avg. Performance" value="B+" trend="top 12% nationally" :icon="TrendingUp" accent="from-sky-300 to-blue-500" />
    </div>

    <div class="mt-8 grid gap-6 animate-fade-up lg:grid-cols-2" style="animation-delay: 0.18s">
      <!-- Completion per course -->
      <div class="card p-6">
        <h2 class="font-display text-lg font-bold text-ink-950">Completion by Course</h2>
        <div class="mt-5 space-y-5">
          <div v-for="c in data.courses.filter(x => x.status === 'published')" :key="c.id">
            <div class="mb-1.5 flex justify-between text-sm">
              <span class="font-medium text-slate-700">{{ c.title }}</span>
              <span class="font-semibold text-gold-700">{{ c.progress }}%</span>
            </div>
            <div class="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div class="h-full rounded-full bg-gradient-to-r from-gold-300 to-gold-500 transition-all duration-700" :style="{ width: c.progress + '%' }" />
            </div>
          </div>
        </div>
      </div>

      <!-- Performance table -->
      <div class="card p-6">
        <h2 class="font-display text-lg font-bold text-ink-950">Student Performance</h2>
        <table class="mt-4 w-full text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 text-xs uppercase tracking-wider text-slate-400">
              <th class="py-2 font-semibold">Student</th>
              <th class="py-2 text-center font-semibold">Score</th>
              <th class="py-2 text-right font-semibold">Trend</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="g in [...data.gradebook].sort((a, b) => b.avg - a.avg)" :key="g.student" class="border-b border-slate-100">
              <td class="py-3 font-medium text-slate-700">{{ g.student }}</td>
              <td class="py-3 text-center font-semibold text-ink-950">{{ g.avg.toFixed(1) }}</td>
              <td class="py-3 text-right">
                <span class="badge ring-1" :class="g.avg >= 85 ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : g.avg >= 75 ? 'bg-gold-50 text-gold-700 ring-gold-200' : 'bg-rose-50 text-rose-600 ring-rose-200'">
                  {{ g.avg >= 85 ? 'Excellent' : g.avg >= 75 ? 'Good' : 'At Risk' }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>