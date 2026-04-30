// TEST CASE TABLE
// ID      | Description                                           | Input                               | Expected Result                          | Type
// IT-007  | fetchEvents returns array of published events         | GET /events?status=published        | array of 2 published events              | Integration
// IT-008  | fetchHostEvents returns only events for given hostId  | GET /events?host_id=HOST_ID         | array filtered to HOST_ID events         | Integration
// IT-009  | createEvent inserts event with correct host_id        | payload without host_id             | inserted event has user.id as host_id    | Integration
// IT-010  | updateEvent sends partial payload to PATCH endpoint   | { title: 'Updated' }                | returned event has updated title         | Integration
// IT-011  | deleteEvent gets a 204 response (no error)            | id of existing event                | { data: null, error: null }              | Integration
// IT-012  | publishEvent updates status to 'published'            | event id                            | returned status === 'published'          | Integration
// IT-013  | fetchEventById returns event with RSVP count nested   | EVENT_1_ID                          | data.rsvps is an array                   | Integration
// IT-014  | createEvent with end_time before start_time rejected  | end < start                         | { data: null, error.message set }        | Integration

import { renderHook } from '@testing-library/react'
import { describe, it, expect, beforeEach } from 'vitest'
import { useEvents } from '@/hooks/useEvents'
import useAuthStore from '@/store/authStore'
import { HOST_ID, EVENT_1_ID } from '../helpers/mswServer.js'

const MOCK_USER = { id: HOST_ID, email: 'host@eventflow.test' }

beforeEach(() => {
  useAuthStore.setState({ user: MOCK_USER, profile: null, loading: false, error: null })
})

describe('Events integration', () => {
  it('IT-007: fetchEvents returns an array of published events', async () => {
    const { result } = renderHook(() => useEvents())
    const { data, error } = await result.current.fetchEvents()

    expect(error).toBeNull()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBeGreaterThan(0)
    data.forEach((e) => expect(e.status).toBe('published'))
  })

  it('IT-008: fetchHostEvents returns only events belonging to the given host', async () => {
    const { result } = renderHook(() => useEvents())
    const { data, error } = await result.current.fetchHostEvents(HOST_ID)

    expect(error).toBeNull()
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBeGreaterThan(0)
    data.forEach((e) => expect(e.host_id).toBe(HOST_ID))
  })

  it('IT-009: createEvent inserts the event with the authenticated user as host_id', async () => {
    const { result } = renderHook(() => useEvents())
    const { data, error } = await result.current.createEvent({
      title: 'New Event',
      start_time: '2026-09-01T10:00:00',
      end_time: '2026-09-01T12:00:00',
      capacity: 30,
    })

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.host_id).toBe(HOST_ID)
    expect(data.title).toBe('New Event')
  })

  it('IT-010: updateEvent sends only the provided fields and returns updated event', async () => {
    const { result } = renderHook(() => useEvents())
    const { data, error } = await result.current.updateEvent(EVENT_1_ID, { title: 'Updated Title' })

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.title).toBe('Updated Title')
    // other fields are still present (MSW merges base + patch)
    expect(data.id).toBe(EVENT_1_ID)
  })

  it('IT-011: deleteEvent completes without error (204 response)', async () => {
    const { result } = renderHook(() => useEvents())
    const { data, error } = await result.current.deleteEvent(EVENT_1_ID)

    expect(error).toBeNull()
  })

  it('IT-012: publishEvent updates the event status to published', async () => {
    const { result } = renderHook(() => useEvents())
    const { data, error } = await result.current.publishEvent(EVENT_1_ID)

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.status).toBe('published')
  })

  it('IT-013: fetchEventById returns the event with a nested rsvps count array', async () => {
    const { result } = renderHook(() => useEvents())
    const { data, error } = await result.current.fetchEventById(EVENT_1_ID)

    expect(error).toBeNull()
    expect(data).not.toBeNull()
    expect(data.id).toBe(EVENT_1_ID)
    expect(Array.isArray(data.rsvps)).toBe(true)
  })

  it('IT-014: createEvent returns an error when end_time is before start_time', async () => {
    const { result } = renderHook(() => useEvents())
    const { data, error } = await result.current.createEvent({
      title: 'Bad Times Event',
      start_time: '2026-09-01T14:00:00',
      end_time:   '2026-09-01T10:00:00', // before start
      capacity: 10,
    })

    expect(data).toBeNull()
    expect(error).not.toBeNull()
    expect(error.message).toMatch(/end time must be after start time/i)
  })
})
