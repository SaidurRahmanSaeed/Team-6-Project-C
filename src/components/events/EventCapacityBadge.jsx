export default function EventCapacityBadge({ confirmed, capacity }) {
  const isFull = confirmed >= capacity
  const isNearFull = confirmed >= capacity * 0.8

  let colorClasses
  let label

  if (isFull) {
    colorClasses = 'bg-red-100 text-red-700'
    label = 'Full'
  } else if (isNearFull) {
    colorClasses = 'bg-amber-100 text-amber-700'
    label = `${confirmed} / ${capacity} attending`
  } else {
    colorClasses = 'bg-green-100 text-green-700'
    label = `${confirmed} / ${capacity} attending`
  }

  return (
    <span
      data-testid="capacity-badge"
      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${colorClasses}`}
    >
      {label}
    </span>
  )
}
