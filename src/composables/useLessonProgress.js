import { computed, onBeforeUnmount, ref } from 'vue'
import { parseDurationSeconds } from '../utils/progress'

const TICK_MS = 1000
// Firestore writes are batched: every 30s, on completion, and when the tab hides.
const PERSIST_SECONDS = 30

const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

export const useLessonProgress = ({ store, auth, courseId }) => {
  const activeKey = ref('')
  const requiredSeconds = ref(0)
  const elapsedSeconds = ref(0)
  const completed = ref(false)

  let timer = null
  let lastTick = 0
  let lastSaved = 0
  let attached = false

  const percent = computed(() => {
    if (completed.value) return 100
    if (!requiredSeconds.value) return 0
    return Math.min(99, Math.round((elapsedSeconds.value / requiredSeconds.value) * 100))
  })

  const persist = async (force = false) => {
    if (!activeKey.value) return
    const user = auth.user
    if (!user?.id || !courseId.value) return
    if (!force && elapsedSeconds.value - lastSaved < PERSIST_SECONDS && !completed.value) return
    lastSaved = elapsedSeconds.value
    try {
      await store.saveProgress(courseId.value, user.id, activeKey.value, user, {
        seconds: elapsedSeconds.value,
        requiredSeconds: requiredSeconds.value,
        completed: completed.value,
      })
    } catch {
      // The store exposes the error to the page.
    }
  }

  const stopTimer = () => {
    if (timer) {
      clearInterval(timer)
      timer = null
    }
  }

  const tick = () => {
    if (!activeKey.value) return
    const current = nowMs()
    const delta = (current - lastTick) / 1000
    const visible = typeof document === 'undefined' || document.visibilityState === 'visible'
    if (visible && delta > 0 && delta < 5) elapsedSeconds.value += delta
    lastTick = current

    if (!completed.value && requiredSeconds.value > 0 && elapsedSeconds.value >= requiredSeconds.value) {
      elapsedSeconds.value = requiredSeconds.value
      completed.value = true
      stopTimer()
      persist(true)
      return
    }
    if (elapsedSeconds.value - lastSaved >= PERSIST_SECONDS) persist()
  }

  const handleVisibility = () => {
    lastTick = nowMs()
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      persist(true)
    }
  }

  const attach = () => {
    if (attached || typeof document === 'undefined') return
    attached = true
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('focus', handleVisibility)
    window.addEventListener('blur', handleVisibility)
  }

  const detach = () => {
    if (!attached || typeof document === 'undefined') return
    attached = false
    document.removeEventListener('visibilitychange', handleVisibility)
    window.removeEventListener('focus', handleVisibility)
    window.removeEventListener('blur', handleVisibility)
  }

  const startTimer = () => {
    stopTimer()
    lastTick = nowMs()
    timer = setInterval(tick, TICK_MS)
  }

  const reset = () => {
    stopTimer()
    detach()
    activeKey.value = ''
    requiredSeconds.value = 0
    elapsedSeconds.value = 0
    completed.value = false
    lastTick = 0
    lastSaved = 0
  }

  const start = (key, durationValue) => {
    reset()
    if (!key) return
    activeKey.value = key
    requiredSeconds.value = parseDurationSeconds(durationValue)

    const existing = store.progress[key]
    const spent = Math.max(0, Number(existing?.secondsSpent) || 0)
    const alreadyDone = Boolean(existing?.completedAt) || existing?.status === 'completed'

    if (alreadyDone) {
      completed.value = true
      elapsedSeconds.value = requiredSeconds.value || spent
      return
    }

    if (requiredSeconds.value <= 0) {
      completed.value = true
      elapsedSeconds.value = 0
      persist(true)
      return
    }

    elapsedSeconds.value = Math.min(spent, requiredSeconds.value)
    lastSaved = elapsedSeconds.value

    if (elapsedSeconds.value >= requiredSeconds.value) {
      completed.value = true
      elapsedSeconds.value = requiredSeconds.value
      persist(true)
      return
    }

    startTimer()
    attach()
  }

  const stop = async () => {
    if (!activeKey.value) return
    await persist(true)
    reset()
  }

  onBeforeUnmount(() => {
    persist(true)
    reset()
  })

  return {
    activeKey,
    requiredSeconds,
    elapsedSeconds,
    completed,
    percent,
    start,
    stop,
  }
}
