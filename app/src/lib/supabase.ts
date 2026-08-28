import { createClient, type SupabaseClient, type User, type Session } from '@supabase/supabase-js'

// Try reading from environment variables
const envUrl = import.meta.env.VITE_SUPABASE_URL || ''
const envAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || ''

// Also support dynamic fallback keys stored in localStorage if user inputs them in UI
const storedUrl = typeof window !== 'undefined' ? localStorage.getItem('flooo_supabase_url') || '' : ''
const storedAnonKey = typeof window !== 'undefined' ? localStorage.getItem('flooo_supabase_key') || '' : ''

export const SUPABASE_URL = envUrl || storedUrl
export const SUPABASE_ANON_KEY = envAnonKey || storedAnonKey

export function isSupabaseConfigured(): boolean {
  return Boolean(
    (envUrl && envAnonKey && !envUrl.includes('placeholder')) ||
    (storedUrl && storedAnonKey)
  )
}

let supabaseInstance: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null
  if (!supabaseInstance) {
    const url = envUrl || storedUrl
    const key = envAnonKey || storedAnonKey
    supabaseInstance = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  }
  return supabaseInstance
}

export function configureSupabaseKeys(url: string, anonKey: string): boolean {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem('flooo_supabase_url', url.trim())
      localStorage.setItem('flooo_supabase_key', anonKey.trim())
      supabaseInstance = createClient(url.trim(), anonKey.trim(), {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    }
    return true
  } catch (err) {
    console.error('Failed to configure Supabase keys:', err)
    return false
  }
}

export function clearSupabaseCustomKeys(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem('flooo_supabase_url')
    localStorage.removeItem('flooo_supabase_key')
  }
  supabaseInstance = null
}

export async function getCurrentUser(): Promise<User | null> {
  const client = getSupabaseClient()
  if (!client) return null
  const { data: { user } } = await client.auth.getUser()
  return user
}

export async function getCurrentSession(): Promise<Session | null> {
  const client = getSupabaseClient()
  if (!client) return null
  const { data: { session } } = await client.auth.getSession()
  return session
}

export async function signInWithEmail(email: string, password: string) {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase is not configured yet. Please add your Supabase URL & Anon Key.')
  return await client.auth.signInWithPassword({ email, password })
}

export async function signUpWithEmail(email: string, password: string) {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase is not configured yet. Please add your Supabase URL & Anon Key.')
  return await client.auth.signUp({ email, password })
}

export async function signOut() {
  const client = getSupabaseClient()
  if (!client) return
  return await client.auth.signOut()
}

export async function resetPassword(email: string) {
  const client = getSupabaseClient()
  if (!client) throw new Error('Supabase is not configured yet.')
  return await client.auth.resetPasswordForEmail(email)
}
