import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useEvents } from '@/hooks/useEvents'
import EventForm from '@/components/events/EventForm'

export default function EventFormPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { fetchEventById, createEvent, updateEvent } = useEvents()

  const [initialData, setInitialData] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const isEdit = Boolean(id)

  useEffect(() => {
    if (!isEdit) return
    fetchEventById(id).then(({ data, error: fetchErr }) => {
      if (fetchErr) { setError(fetchErr.message); return }
      // convert timestamptz to datetime-local format for the form inputs
      setInitialData({
        ...data,
        start_time: data.start_time?.slice(0, 16) ?? '',
        end_time:   data.end_time?.slice(0, 16)   ?? '',
      })
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function handleSubmit(payload) {
    setIsLoading(true)
    setError(null)
    const { data, error: saveErr } = isEdit
      ? await updateEvent(id, payload)
      : await createEvent(payload)

    setIsLoading(false)
    if (saveErr) { setError(saveErr.message); return }
    navigate(`/events/${data.id}`)
  }

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">
        {isEdit ? 'Edit Event' : 'Create Event'}
      </h1>

      {error && (
        <div role="alert" className="rounded-md bg-red-50 border border-red-300 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {isEdit && !initialData ? (
        <p className="text-sm text-gray-400">Loading event…</p>
      ) : (
        <EventForm
          initialData={initialData ?? {}}
          onSubmit={handleSubmit}
          isLoading={isLoading}
        />
      )}
    </div>
  )
}
