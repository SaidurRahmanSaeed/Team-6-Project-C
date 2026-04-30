// TEST CASE TABLE
// ID      | Description                                            | Input                              | Expected Result                         | Type
// IT-001  | signInWithPassword sends correct body to auth endpoint  | { email, password }                | request body matches credentials        | Integration
// IT-002  | On successful sign in, profile is fetched + in store    | mock auth → SIGNED_IN event        | result.current.profile.id === HOST_ID   | Integration
// IT-003  | On failed login, error message is returned              | wrong@example.com credentials      | { data: null, error.message set }       | Integration
// IT-004  | signUp sends correct metadata (full_name, role)         | { email, data: { full_name, role } }| request body.data matches metadata      | Integration
// IT-005  | signOut clears user and profile from store              | sign in then sign out              | user and profile become null            | Integration
// IT-006  | Unauthenticated request to protected resource 401       | MSW returns 401 for events         | { data: null, error not null }          | Integration

import { renderHook, waitFor, act } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest'
import { http, HttpResponse } from 'msw'
import { supabase } from '@/lib/supabaseClient'
import { useAuth } from '@/hooks/useAuth'
import useAuthStore from '@/store/authStore'
import { server, HOST_ID, MOCK_AUTH_RESPONSE } from '../helpers/mswServer.js'

const SUPABASE_URL = 'https://placeholder.supabase.co'

beforeEach(() => {
  useAuthStore.setState({ user: null, profile: null, loading: true, error: null })
  localStorage.clear()
})

afterEach(async () => {
  // sign out silently so internal supabase-js state is reset between tests
  try { await supabase.auth.signOut() } catch { /* ignore */ }
  localStorage.clear()
})

describe('Auth integration', () => {
  it('IT-001: signInWithPassword sends correct credentials to the auth endpoint', async () => {
    let capturedBody = null

    server.use(
      http.post(`${SUPABASE_URL}/auth/v1/token`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json(MOCK_AUTH_RESPONSE)
      }),
    )

    await supabase.auth.signInWithPassword({
      email: 'host@eventflow.test',
      password: 'password123',
    })

    expect(capturedBody).toMatchObject({
      email: 'host@eventflow.test',
      password: 'password123',
    })
  })

  it('IT-002: profile is fetched and stored in Zustand after successful sign in', async () => {
    const { result } = renderHook(() => useAuth())
    await waitFor(() => expect(result.current.loading).toBe(false))

    await act(async () => {
      await supabase.auth.signInWithPassword({
        email: 'host@eventflow.test',
        password: 'password123',
      })
    })

    await waitFor(
      () => {
        expect(result.current.profile).not.toBeNull()
      },
      { timeout: 3000 },
    )
    expect(result.current.profile.id).toBe(HOST_ID)
  })

  it('IT-003: failed login returns an error message from Supabase', async () => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: 'wrong@example.com',
      password: 'bad-password',
    })

    expect(data.user).toBeNull()
    expect(error).not.toBeNull()
    expect(error.message).toMatch(/invalid/i)
  })

  it('IT-004: signUp sends correct metadata fields (full_name, role)', async () => {
    let capturedBody = null

    server.use(
      http.post(`${SUPABASE_URL}/auth/v1/signup`, async ({ request }) => {
        capturedBody = await request.json()
        return HttpResponse.json({
          id: 'new-user-id',
          email: capturedBody.email,
          user_metadata: capturedBody.data || {},
          created_at: new Date().toISOString(),
        })
      }),
    )

    await supabase.auth.signUp({
      email: 'newuser@eventflow.test',
      password: 'securepass',
      options: { data: { full_name: 'New User', role: 'guest' } },
    })

    expect(capturedBody).toMatchObject({
      email: 'newuser@eventflow.test',
      password: 'securepass',
      data: { full_name: 'New User', role: 'guest' },
    })
  })

  it('IT-005: signOut clears user and profile from the Zustand store', async () => {
    // manually set store to simulate a logged-in state
    const mockUser = { id: HOST_ID, email: 'host@eventflow.test' }
    useAuthStore.setState({ user: mockUser, profile: { id: HOST_ID, role: 'host' }, loading: false })

    const { result } = renderHook(() => useAuth())
    await waitFor(() => expect(result.current.user).toEqual(mockUser))

    await act(async () => {
      await result.current.logout()
    })

    await waitFor(() => expect(result.current.user).toBeNull())
    expect(result.current.profile).toBeNull()
  })

  it('IT-006: unauthenticated request to a protected endpoint returns an error', async () => {
    server.use(
      http.get(`${SUPABASE_URL}/rest/v1/events`, () =>
        HttpResponse.json(
          { message: 'JWT expired', hint: '', code: 'PGRST301' },
          { status: 401 },
        ),
      ),
    )

    const { data, error } = await supabase.from('events').select('*')

    expect(data).toBeNull()
    expect(error).not.toBeNull()
  })
})
