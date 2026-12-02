export const parseDurationSeconds = (value) => {
  const text = String(value || '').trim().toLowerCase()
  if (!text) return 0

  const clock = text.match(/^(\d+):(\d{1,2})(?::(\d{1,2}))?$/)
  if (clock) {
    const first = Number(clock[1])
    const second = Number(clock[2])
    const third = clock[3] == null ? null : Number(clock[3])
    return third == null
      ? first * 60 + second
      : first * 3600 + second * 60 + third
  }

  const hours = text.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)\b/)
  const minutes = text.match(/(\d+(?:\.\d+)?)\s*(?:minutes?|mins?|m)\b/)
  const seconds = text.match(/(\d+(?:\.\d+)?)\s*(?:seconds?|secs?|s)\b/)

  let total = 0
  if (hours) total += Number(hours[1]) * 3600
  if (minutes) total += Number(minutes[1]) * 60
  if (seconds) total += Number(seconds[1])

  if (!total && /^\d+(?:\.\d+)?$/.test(text)) total = Number(text) * 60
  return Math.max(0, Math.round(total))
}

export const formatSeconds = (value) => {
  const total = Math.max(0, Math.round(Number(value) || 0))
  if (total >= 3600) {
    const hours = Math.floor(total / 3600)
    const minutes = Math.floor((total % 3600) / 60)
    return `${hours}h ${minutes}m`
  }
  if (total >= 60) {
    const minutes = Math.floor(total / 60)
    const seconds = total % 60
    return `${minutes}m ${seconds}s`
  }
  return `${total}s`
}

export const materialProgressKey = (chapterId, sectionId, materialId) =>
  `material:${chapterId}:${sectionId}:${materialId}`

export const lessonProgressKey = (lessonId) => `lesson:${lessonId}`

export const progressPercent = (progress, duration) => {
  if (!progress) return 0
  if (progress.completedAt || progress.status === 'completed') return 100
  const required = Number(progress.requiredSeconds) || parseDurationSeconds(duration)
  if (!required) return 0
  const spent = Number(progress.secondsSpent) || 0
  return Math.min(99, Math.max(0, Math.round((spent / required) * 100)))
}
