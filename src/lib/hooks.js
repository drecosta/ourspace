import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { auth, listen, setPresence } from '../firebase/app'
import { onAuthStateChanged } from 'firebase/auth'
import { toList } from './utils'

export const AuthContext = createContext(null)

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('Auth context is unavailable')
  return value
}

const COLLECTIONS = [
  'members', 'calendar', 'notes', 'transactions', 'budgets',
  'tasks', 'savings', 'notifications', 'activity', 'presence', 'questions',
]

export function useHouseholdData(householdId) {
  const [data, setData] = useState({})
  const [loading, setLoading] = useState(Boolean(householdId))
  const [error, setError] = useState('')

  useEffect(() => {
    if (!householdId) {
      setData({})
      setLoading(false)
      return undefined
    }
    setLoading(true)
    setError('')
    const unsubscribes = COLLECTIONS.map((key) =>
      listen(`households/${householdId}/${key}`, (snapshot) => {
        setData((previous) => ({ ...previous, [key]: toList(snapshot) }))
      }, (err) => setError(err?.message || 'Unable to sync household data'))
    )
    const timer = setTimeout(() => setLoading(false), 1200)
    return () => {
      unsubscribes.forEach((unsubscribe) => unsubscribe())
      clearTimeout(timer)
    }
  }, [householdId])

  return useMemo(() => ({ data, loading, error }), [data, loading, error])
}

export function usePresence(householdId, uid) {
  useEffect(() => {
    if (!householdId || !uid) return undefined
    let detach = () => {}
    let active = true
    setPresence(householdId, uid).then((fn) => {
      if (active) detach = fn
      else fn()
    }).catch(() => {})
    return () => { active = false; detach() }
  }, [householdId, uid])
}

export function useAuthProfile() {
  const [session, setSession] = useState({ user: null, profile: null, loading: true })
  const [error, setError] = useState('')
  const cleanup = useRef(null)

  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      cleanup.current?.()
      cleanup.current = null
      if (!user) {
        setSession({ user: null, profile: null, loading: false })
        return
      }
      setSession({ user, profile: null, loading: true })
      cleanup.current = listen(`users/${user.uid}`, (snapshot) => {
        setSession({ user, profile: snapshot.val() || null, loading: false })
      }, (err) => {
        setError(err?.message || 'Unable to load profile')
        setSession({ user, profile: null, loading: false })
      })
    }, (err) => {
      setError(err?.message || 'Authentication failed')
      setSession({ user: null, profile: null, loading: false })
    })
    return () => { unsubscribeAuth(); cleanup.current?.() }
  }, [])

  return { ...session, error }
}
