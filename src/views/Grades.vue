<script setup>
import { useDataStore } from '../stores/data'
import PageHeader from '../components/PageHeader.vue'
import { GraduationCap } from 'lucide-vue-next'

const data = useDataStore()
const items = ['Quiz 1', 'Lab 2', 'Midterm', 'Project']
</script>

<template>
  <div>
    <PageHeader title="Grades" subtitle="Full gradebook — every score, every student." />

    <div class="card animate-fade-up overflow-x-auto">
      <table class="w-full min-w-[640px] text-left text-sm">
        <thead>
          <tr class="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wider text-slate-400">
            <th class="px-6 py-4 font-semibold">Student</th>
            <th v-for="i in items" :key="i" class="px-6 py-4 text-center font-semibold">{{ i }}</th>
            <th class="px-6 py-4 text-center font-semibold">Average</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="g in data.gradebook" :key="g.student" class="border-b border-slate-100 hover:bg-gold-50/30">
            <td class="px-6 py-4">
              <div class="flex items-center gap-3">
                <div class="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-gold-300 to-gold-500 text-xs font-bold text-ink-950">
                  {{ g.student.split(' ').map(w => w[0]).join('') }}
                </div>
                <span class="font-semibold text-ink-950">{{ g.student }}</span>
              </div>
            </td>
            <td v-for="(s, i) in g.items" :key="i" class="px-6 py-4 text-center font-medium text-slate-600">{{ s }}</td>
            <td class="px-6 py-4 text-center">
              <span class="badge ring-1" :class="g.avg >= 85 ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-gold-50 text-gold-700 ring-gold-200'">
                <GraduationCap class="h-3.5 w-3.5" /> {{ g.avg.toFixed(1) }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>