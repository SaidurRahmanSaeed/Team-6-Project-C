import { format, isPast, differenceInMinutes } from 'date-fns'

export function formatEventDate(dateStr) {
  return format(new Date(dateStr), 'dd MMM yyyy, HH:mm')
}

export function isEventPast(endTime) {
  return isPast(new Date(endTime))
}

export function getEventDuration(start, end) {
  const total = differenceInMinutes(new Date(end), new Date(start))
  const hours = Math.floor(total / 60)
  const minutes = total % 60

  if (hours === 0) return `${minutes} minute${minutes !== 1 ? 's' : ''}`
  if (minutes === 0) return `${hours} hour${hours !== 1 ? 's' : ''}`
  return `${hours} hour${hours !== 1 ? 's' : ''} ${minutes} minute${minutes !== 1 ? 's' : ''}`
}

export function hasScheduleConflict(events, newStart, newEnd) {
  const start = new Date(newStart)
  const end = new Date(newEnd)
  return events.some((event) => {
    const eStart = new Date(event.start_time)
    const eEnd = new Date(event.end_time)
    // standard interval overlap: they overlap if start < eEnd AND end > eStart
    return start < eEnd && end > eStart
  })
}
