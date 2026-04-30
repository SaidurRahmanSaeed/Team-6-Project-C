const SIZE_CLASSES = {
  sm: 'w-4 h-4',
  md: 'w-8 h-8',
  lg: 'w-16 h-16',
}

export default function Spinner({ size = 'md' }) {
  return (
    <span
      data-testid="spinner"
      role="status"
      aria-label="Loading"
      className="inline-flex items-center justify-center"
    >
      <span
        className={`${SIZE_CLASSES[size] ?? SIZE_CLASSES.md} border-2 border-current border-t-transparent rounded-full animate-spin block`}
      />
      <span className="sr-only">Loading…</span>
    </span>
  )
}
