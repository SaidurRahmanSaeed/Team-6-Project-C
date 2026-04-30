// TEST CASE TABLE
// ID      | Description                                          | Input                               | Expected Result                               | Type
// UT-036  | All required fields render with correct labels       | render()                            | all labelled inputs in document               | Unit
// UT-037  | Shows error if end_time is before start_time         | end < start, submit                 | 'End time must be after start time.' shown    | Unit
// UT-038  | Shows error if capacity is less than 1               | capacity=0, submit                  | 'Capacity must be at least 1.' shown          | Unit
// UT-039  | onSubmit not called when required fields are missing | submit with empty title             | onSubmit never called                         | Unit
// UT-040  | onSubmit called with correct payload on valid submit  | fill all fields, submit             | onSubmit called with typed values             | Unit
// UT-041  | Fields are pre-filled when initialData prop provided | initialData with known values       | input values match initialData                | Unit
// UT-042  | Submit button shows Saving text when isLoading=true  | isLoading=true                      | button text 'Saving…', button disabled        | Unit

import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { vi, describe, it, expect } from 'vitest'
import EventForm from '@/components/events/EventForm'

const VALID = {
  title: 'Annual Gala',
  start_time: '2026-06-01T10:00',
  end_time: '2026-06-01T12:00',
  capacity: '50',
}

function renderForm(props = {}) {
  const onSubmit = props.onSubmit ?? vi.fn()
  render(<EventForm onSubmit={onSubmit} {...props} />)
  return { onSubmit }
}

function fillValid() {
  fireEvent.change(screen.getByLabelText(/title/i), { target: { value: VALID.title } })
  fireEvent.change(screen.getByLabelText(/start time/i), { target: { value: VALID.start_time } })
  fireEvent.change(screen.getByLabelText(/end time/i), { target: { value: VALID.end_time } })
  fireEvent.change(screen.getByLabelText(/capacity/i), { target: { value: VALID.capacity } })
}

describe('EventForm', () => {
  it('UT-036: all form fields render with correct label associations', () => {
    renderForm()
    expect(screen.getByLabelText(/title/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/description/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/location/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/start time/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/end time/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/capacity/i)).toBeInTheDocument()
  })

  it('UT-037: shows error when end_time is earlier than start_time', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    fireEvent.change(screen.getByLabelText(/title/i), { target: { value: 'My Event' } })
    fireEvent.change(screen.getByLabelText(/start time/i), { target: { value: '2026-06-01T12:00' } })
    fireEvent.change(screen.getByLabelText(/end time/i), { target: { value: '2026-06-01T10:00' } })
    fireEvent.change(screen.getByLabelText(/capacity/i), { target: { value: '10' } })

    await user.click(screen.getByTestId('event-form-submit'))

    await waitFor(() => {
      expect(screen.getByText(/end time must be after start time/i)).toBeInTheDocument()
    })
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('UT-038: shows error when capacity is less than 1', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    fillValid()
    fireEvent.change(screen.getByLabelText(/capacity/i), { target: { value: '0' } })

    await user.click(screen.getByTestId('event-form-submit'))

    await waitFor(() => {
      expect(screen.getByText(/capacity must be at least 1/i)).toBeInTheDocument()
    })
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('UT-039: onSubmit is not called when required fields are missing', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    // title is empty — form is invalid
    await user.click(screen.getByTestId('event-form-submit'))

    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('UT-040: onSubmit is called with correct payload on a valid submit', async () => {
    const user = userEvent.setup()
    const { onSubmit } = renderForm()

    fillValid()
    await user.click(screen.getByTestId('event-form-submit'))

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: VALID.title,
          start_time: VALID.start_time,
          end_time: VALID.end_time,
          capacity: 50,
        }),
      )
    })
  })

  it('UT-041: fields are pre-filled when initialData prop is provided', () => {
    const initialData = {
      title: 'Pre-filled Event',
      description: 'A test description',
      location: 'Room 101',
      start_time: '2026-05-01T09:00',
      end_time: '2026-05-01T11:00',
      capacity: 30,
    }
    renderForm({ initialData })

    expect(screen.getByLabelText(/title/i)).toHaveValue('Pre-filled Event')
    expect(screen.getByLabelText(/description/i)).toHaveValue('A test description')
    expect(screen.getByLabelText(/capacity/i)).toHaveValue(30)
  })

  it('UT-042: submit button shows Saving text and is disabled when isLoading is true', () => {
    renderForm({ isLoading: true })
    const btn = screen.getByTestId('event-form-submit')
    expect(btn).toHaveTextContent('Saving…')
    expect(btn).toBeDisabled()
  })
})
