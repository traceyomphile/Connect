export function displayTime(value: string, timeFormat: '12' | '24') {
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? '' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: timeFormat === '12' })
}

export function calendarDay(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.valueOf()) ? value : `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

export function displayMessageDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.valueOf())) return ''

  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (calendarDay(value) === calendarDay(today.toISOString())) return 'Today'
  if (calendarDay(value) === calendarDay(yesterday.toISOString())) return 'Yesterday'
  return date.toLocaleDateString([], {
    day: 'numeric',
    month: 'long',
    year: date.getFullYear() === today.getFullYear() ? undefined : 'numeric',
  })
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return '0:00'
  }

  const totalSeconds = Math.floor(seconds)
  const minutes = Math.floor(totalSeconds / 60)
  const remainingSeconds = totalSeconds % 60

  return `${minutes}:${String(remainingSeconds).padStart(2, '0')}`
}