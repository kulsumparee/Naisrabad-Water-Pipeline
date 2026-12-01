import { useCallback, useEffect, useMemo, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { homePathForRole } from '../utils/constants'
import { AuthContext } from './authContextValue'

async function loadProfile() {
  const { data, error } = await supabase.rpc('my_profile')
  if (error) throw error
  return data
}

export function AuthProvider({ children }) {
  const configured = isSupabaseConfigured()
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(configured)
  const [authError, setAuthError] = useState('')

  const refreshProfile = useCallback(async (nextSession) => {
    if (!configured) {
      setProfile(null)
      return null
    }

    const activeSession = nextSession ?? (await supabase.auth.getSession()).data.session
    if (!activeSession) {
      setProfile(null)
      return null
    }

    const nextProfile = await loadProfile()
    if (!nextProfile || !nextProfile.is_active) {
      await supabase.auth.signOut()
      setProfile(null)
      setAuthError('This account is inactive. Contact the water committee.')
      return null
    }

    setProfile(nextProfile)
    return nextProfile
  }, [configured])

  useEffect(() => {
    if (!configured) return undefined

    let mounted = true

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return
      setSession(data.session)
      try {
        await refreshProfile(data.session)
      } catch {
        setAuthError('Unable to load this account. Sign in again or contact the water committee.')
      } finally {
        if (mounted) setLoading(false)
      }
    })

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      setSession(nextSession)
      if (event === 'TOKEN_REFRESHED') return
      if (event === 'SIGNED_OUT') {
        setProfile(null)
        setLoading(false)
        return
      }
      try {
        await refreshProfile(nextSession)
      } catch {
        setAuthError('Unable to load this account. Sign in again or contact the water committee.')
      } finally {
        setLoading(false)
      }
    })

    return () => {
      mounted = false
      listener.subscription.unsubscribe()
    }
  }, [configured, refreshProfile])

  const signIn = useCallback(async (email, password) => {
    setAuthError('')
    if (!configured) {
      throw new Error('Supabase is not configured on this deployment.')
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error) throw new Error('Invalid email or password.')
    const nextProfile = await refreshProfile(data.session)
    if (!nextProfile) throw new Error('This account is inactive. Contact the water committee.')
    return nextProfile
  }, [configured, refreshProfile])

  const signOut = useCallback(async () => {
    if (configured) await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
  }, [configured])

  const changePassword = useCallback(async (newPassword) => {
    if (!configured) throw new Error('Supabase is not configured on this deployment.')
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw new Error('Unable to update the password. Try a longer unique password.')
    const { error: flagError } = await supabase.rpc('complete_password_change')
    if (flagError) throw new Error('The password was changed. Sign in again if the session did not continue.')
    return refreshProfile()
  }, [configured, refreshProfile])

  const value = useMemo(
    () => ({
      configured,
      loading,
      session,
      profile,
      authError,
      isAuthenticated: Boolean(session && profile),
      role: profile?.role || null,
      mustChangePassword: Boolean(profile?.must_change_password),
      homePath: profile ? homePathForRole(profile.role) : '/login',
      signIn,
      signOut,
      changePassword,
      refreshProfile,
    }),
    [configured, loading, session, profile, authError, signIn, signOut, changePassword, refreshProfile],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
