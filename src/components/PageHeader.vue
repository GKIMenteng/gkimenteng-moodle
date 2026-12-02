<script setup>
defineProps({ title: String, subtitle: String })
</script>

<template>
  <div class="relative mb-6 min-w-0 animate-fade-up sm:mb-8">
    <div class="pointer-events-none absolute -left-6 -top-8 h-24 w-24 rounded-full bg-gold-300/20 blur-2xl" />
    <p class="relative mb-1.5 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-gold-600">
      <span class="h-px w-8 bg-gradient-to-r from-gold-400 to-transparent" />
      GkiMenteng
    </p>
    <h1 class="font-display text-2xl font-bold tracking-tight text-ink-950 sm:text-3xl md:text-4xl">{{ title }}</h1>
    <p v-if="subtitle" class="mt-2 max-w-2xl text-sm leading-relaxed text-slate-500">{{ subtitle }}</p>
  </div>
</template>
