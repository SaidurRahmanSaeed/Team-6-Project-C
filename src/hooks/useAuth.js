import { useEffect } from 'react'
import { supabase } from '@/lib/supabaseClient'
import useAuthStore from '@/store/authStore'

async function fetchProfile(userId, setProfile, setError) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    setError(error.message)
    return
  }
  if (data) setProfile(data)
}

export function useAuth() {
  const { user, profile, loading, error, setUser, setProfile, setLoading, setError, logout } =
    useAuthStore()

  useEffect(() => {
    // INITIAL_SESSION fires synchronously when onAuthStateChange registers — use it
    // to hydrate the store so we never miss the first auth state in Supabase v2
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      const sessionUser = session?.user ?? null

      if (event === 'INITIAL_SESSION') {
        setUser(sessionUser)
        if (sessionUser) {
          fetchProfile(sessionUser.id, setProfile, setError).finally(() => setLoading(false))
        } else {
          setLoading(false)
        }
        return
      }

      if (event === 'SIGNED_IN' && sessionUser) {
        setUser(sessionUser)
        // keep loading=true so ProtectedRoute shows spinner while profile re-fetches
        setLoading(true)
        fetchProfile(sessionUser.id, setProfile, setError).finally(() => setLoading(false))
        return
      }

      if (event === 'SIGNED_OUT') {
        setUser(null)
        setProfile(null)
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  // intentionally empty deps — runs once on mount
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { user, profile, loading, error, logout }
}
