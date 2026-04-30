import { useState } from 'react'

const EMPTY_FORM = {
  title: '',
  description: '',
  location: '',
  start_time: '',
  end_time: '',
  capacity: 1,
  cover_image_url: '',
  event_type: 'open',
}

export default function EventForm({ initialData = {}, onSubmit, isLoading }) {
  const [values, setValues] = useState({ ...EMPTY_FORM, ...initialData })
  const [errors, setErrors] = useState({})

  function set(field, value) {
    setValues((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  function validate() {
    const errs = {}
    if (!values.title.trim()) errs.title = 'Title is required.'
    if (!values.start_time) errs.start_time = 'Start time is required.'
    if (!values.end_time) errs.end_time = 'End time is required.'
    if (values.start_time && values.end_time && values.end_time <= values.start_time) {
      errs.end_time = 'End time must be after start time.'
    }
    if (!values.capacity || Number(values.capacity) < 1) {
      errs.capacity = 'Capacity must be at least 1.'
    }
    return errs
  }

  function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }
    onSubmit({
      ...values,
      capacity: Number(values.capacity),
    })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <div>
        <label htmlFor="ef-title" className="block text-sm font-medium text-gray-700 mb-1">
          Title <span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <input
          id="ef-title"
          type="text"
          required
          value={values.title}
          onChange={(e) => set('title', e.target.value)}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        {errors.title && (
          <p className="mt-1 text-xs text-red-600" role="alert">{errors.title}</p>
        )}
      </div>

      <div>
        <label htmlFor="ef-description" className="block text-sm font-medium text-gray-700 mb-1">
          Description
        </label>
        <textarea
          id="ef-description"
          rows={4}
          value={values.description}
          onChange={(e) => set('description', e.target.value)}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-y"
        />
      </div>

      <div>
        <label htmlFor="ef-location" className="block text-sm font-medium text-gray-700 mb-1">
          Location
        </label>
        <input
          id="ef-location"
          type="text"
          value={values.location}
          onChange={(e) => set('location', e.target.value)}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="ef-start-time" className="block text-sm font-medium text-gray-700 mb-1">
            Start time <span aria-hidden="true" className="text-red-500">*</span>
          </label>
          <input
            id="ef-start-time"
            type="datetime-local"
            required
            value={values.start_time}
            onChange={(e) => set('start_time', e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {errors.start_time && (
            <p className="mt-1 text-xs text-red-600" role="alert">{errors.start_time}</p>
          )}
        </div>

        <div>
          <label htmlFor="ef-end-time" className="block text-sm font-medium text-gray-700 mb-1">
            End time <span aria-hidden="true" className="text-red-500">*</span>
          </label>
          <input
            id="ef-end-time"
            type="datetime-local"
            required
            value={values.end_time}
            onChange={(e) => set('end_time', e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          {errors.end_time && (
            <p className="mt-1 text-xs text-red-600" role="alert">{errors.end_time}</p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="ef-capacity" className="block text-sm font-medium text-gray-700 mb-1">
          Capacity <span aria-hidden="true" className="text-red-500">*</span>
        </label>
        <input
          id="ef-capacity"
          type="number"
          min={1}
          required
          value={values.capacity}
          onChange={(e) => set('capacity', e.target.value)}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
        {errors.capacity && (
          <p className="mt-1 text-xs text-red-600" role="alert">{errors.capacity}</p>
        )}
      </div>

      <div>
        <label htmlFor="ef-cover" className="block text-sm font-medium text-gray-700 mb-1">
          Cover image URL
        </label>
        <input
          id="ef-cover"
          type="url"
          value={values.cover_image_url}
          onChange={(e) => set('cover_image_url', e.target.value)}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <fieldset>
        <legend className="block text-sm font-medium text-gray-700 mb-2">
          Who can request to join?
        </legend>
        <div className="flex gap-6">
          {[
            { value: 'open',         label: 'Open — anyone can request' },
            { value: 'invite_only',  label: 'Invite-only — invited guests only' },
          ].map(({ value, label }) => (
            <label key={value} className="flex items-center gap-2 cursor-pointer text-sm text-gray-700">
              <input
                type="radio"
                name="event_type"
                value={value}
                checked={values.event_type === value}
                onChange={() => set('event_type', value)}
                className="accent-indigo-600"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <button
        type="submit"
        data-testid="event-form-submit"
        disabled={isLoading}
        className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
      >
        {isLoading ? 'Saving…' : 'Save event'}
      </button>
    </form>
  )
}
