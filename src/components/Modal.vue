<script setup>
import { X } from 'lucide-vue-next'

defineProps({ open: Boolean, title: String, wide: Boolean })
const emit = defineEmits(['close'])
</script>

<template>
  <Teleport to="body">
    <Transition name="modal">
      <div
        v-if="open"
        class="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-ink-950/60 p-4 backdrop-blur-md"
        @click.self="emit('close')"
      >
        <div
          class="w-full overflow-hidden rounded-2xl border border-white/60 bg-white shadow-2xl"
          :class="wide ? 'max-w-4xl' : 'max-w-lg'"
        >
          <div class="flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-gold-50/70 to-white px-6 py-4">
            <h3 class="font-display text-xl font-bold text-ink-950">{{ title }}</h3>
            <button
              class="grid h-9 w-9 place-items-center rounded-full text-slate-400 transition hover:rotate-90 hover:bg-slate-100 hover:text-ink-950"
              aria-label="Close"
              @click="emit('close')"
            >
              <X class="h-5 w-5" />
            </button>
          </div>
          <div class="p-6">
            <slot />
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.modal-enter-active, .modal-leave-active { transition: opacity 0.3s ease; }
.modal-enter-active > div, .modal-leave-active > div { transition: transform 0.3s cubic-bezier(0.16, 0.84, 0.44, 1), opacity 0.3s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
.modal-enter-from > div, .modal-leave-to > div { transform: translateY(16px) scale(0.96); opacity: 0; }
</style>
