// TEST CASE TABLE
// ID      | Description                                          | Input                          | Expected Result                              | Type
// UT-031  | loading is true on initial render                    | getSession never resolves      | result.current.loading === true              | Unit
// UT-032  | user is set when INITIAL_SESSION fires with a user   | INITIAL_SESSION with user      | result.current.user equals mock user         | Unit
// UT-033  | profile is fetched from DB after SIGNED_IN event     | fire SIGNED_IN with user       | supabase.from('profiles') called             | Unit
// UT-034  | user and profile cleared on SIGNED_OUT event         | fire SIGNED_OUT                | user and profile become null                 | Unit
// UT-035  | logout calls supabase.auth.signOut                   | call result.current.logout()   | mockSignOut called once                      | Unit

import { renderHook, waitFor, act } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { useAuth } from '@/hooks/useAuth'
import useAuthStore from '@/store/authStore'

const mockGetSession = vi.hoisted(() => vi.fn())
const mockOnAuthStateChange = vi.hoisted(() => vi.fn())
const mockSignOut = vi.hoisted(() => vi.fn())
const mockSingle = vi.hoisted(() => vi.fn())
const mockFrom = vi.hoisted(() => vi.fn())

vi.mock('@/lib/supabaseClient', () => ({
  supabase: {
    auth: {
      getSession: mockGetSession,
      onAuthStateChange: mockOnAuthStateChange,
      signOut: mockSignOut,
    },
    from: mockFrom,
  },
}))

function makeProfileChain() {
  return {
    select: vi.fn().mockReturnValue({
      eq: vi.fn().mockReturnValue({ single: mockSingle, maybeSingle: mockSingle }),
    }),
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.setState({ user: null, profile: null, loading: true, error: null })
  mockOnAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  })
  mockSingle.mockResolvedValue({ data: null, error: null })
  mockFrom.mockReturnValue(makeProfileChain())
})

describe('useAuth', () => {
  it('UT-031: loading is true on initial render before getSession resolves', () => {
    mockGetSession.mockReturnValue(new Promise(() => {}))
    const { result } = renderHook(() => useAuth())
    expect(result.current.loading).toBe(true)
  })

  it('UT-032: user is set in store when INITIAL_SESSION fires with a session user', async () => {
    const mockUser = { id: 'u1', email: 'host@example.com' }
    mockOnAuthStateChange.mockImplementation((cb) => {
      Promise.resolve().then(() => cb('INITIAL_SESSION', { user: mockUser }))
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    })
    mockSingle.mockResolvedValue({ data: { id: 'u1', role: 'host' }, error: null })

    const { result } = renderHook(() => useAuth())
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.user).toEqual(mockUser)
  })

  it('UT-033: profile is fetched from profiles table after a SIGNED_IN event', async () => {
    let capturedCallback
    mockOnAuthStateChange.mockImplementation((cb) => {
      capturedCallback = cb
      Promise.resolve().then(() => cb('INITIAL_SESSION', null))
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    })
    mockSingle.mockResolvedValue({ data: { id: 'u1', role: 'guest' }, error: null })

    const { result } = renderHook(() => useAuth())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      capturedCallback('SIGNED_IN', { user: { id: 'u1' } })
    })

    await waitFor(() => expect(mockFrom).toHaveBeenCalledWith('profiles'))
  })

  it('UT-034: user and profile are set to null on SIGNED_OUT event', async () => {
    const mockUser = { id: 'u1' }
    let capturedCallback
    mockOnAuthStateChange.mockImplementation((cb) => {
      capturedCallback = cb
      Promise.resolve().then(() => cb('INITIAL_SESSION', { user: mockUser }))
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    })
    mockSingle.mockResolvedValue({ data: { id: 'u1', role: 'host' }, error: null })

    const { result } = renderHook(() => useAuth())
    await waitFor(() => expect(result.current.user).toEqual(mockUser))

    await act(async () => {
      capturedCallback('SIGNED_OUT', null)
    })

    await waitFor(() => expect(result.current.user).toBeNull())
    expect(result.current.profile).toBeNull()
  })

  it('UT-035: logout calls supabase.auth.signOut once', async () => {
    mockOnAuthStateChange.mockImplementation((cb) => {
      Promise.resolve().then(() => cb('INITIAL_SESSION', null))
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    })
    mockSignOut.mockResolvedValue({})

    const { result } = renderHook(() => useAuth())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await result.current.logout()
    })

    expect(mockSignOut).toHaveBeenCalledOnce()
  })
})
