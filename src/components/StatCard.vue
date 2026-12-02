<script setup>
import { ref, watch, onMounted } from 'vue'
import { TrendingUp } from 'lucide-vue-next'

const props = defineProps({
  label: String, value: [String, Number], trend: String,
  icon: Object, accent: { type: String, default: 'from-gold-300 to-gold-500' },
})

const display = ref(props.value)

const animateCount = () => {
  const raw = String(props.value)
  const match = raw.match(/-?\d[\d,]*\.?\d*/)
  if (!match) { display.value = raw; return }

  const target = parseFloat(match[0].replace(/,/g, ''))
  const prefix = raw.slice(0, match.index)
  const suffix = raw.slice(match.index + match[0].length)
  const decimals = (match[0].split('.')[1] || '').length
  const start = performance.now()
  const duration = 900

  const step = (now) => {
    const p = Math.min((now - start) / duration, 1)
    const eased = 1 - Math.pow(1 - p, 3)
    display.value = prefix + (target * eased).toFixed(decimals) + suffix
    if (p < 1) requestAnimationFrame(step)
    else display.value = raw
  }
  requestAnimationFrame(step)
}

onMounted(animateCount)
watch(() => props.value, animateCount)
</script>

<template>
  <div class="card card-hover group relative overflow-hidden p-4 sm:p-6">
    <div
      class="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-gradient-to-br opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-30"
      :class="accent"
    />
    <div class="relative flex items-start justify-between">
      <div>
        <p class="text-xs font-semibold uppercase tracking-wider text-slate-400">{{ label }}</p>
        <p class="mt-2 font-display text-2xl font-bold tabular-nums text-ink-950 sm:text-3xl">{{ display }}</p>
        <p v-if="trend" class="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
          <TrendingUp class="h-3 w-3" /> {{ trend }}
        </p>
      </div>
      <div
        class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br text-ink-950 shadow-lg transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-110 sm:h-12 sm:w-12"
        :class="accent"
      >
        <component :is="icon" class="h-5 w-5 sm:h-6 sm:w-6" />
      </div>
    </div>
  </div>
</template>
