import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import {
  configureSupabaseKeys,
  clearSupabaseCustomKeys,
  getCurrentUser,
  getSupabaseClient,
  isSupabaseConfigured,
  signInWithEmail,
  signUpWithEmail,
  signOut,
  resetPassword,
  SUPABASE_URL,
} from '../lib/supabase'
import { performFullSync, subscribeSyncStatus, type SyncStatus } from '../lib/supabaseSync'

export function SupabaseAuthCard() {
  const [configured, setConfigured] = useState(isSupabaseConfigured())
  const [user, setUser] = useState<User | null>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [authMode, setAuthMode] = useState<'signin' | 'signup' | 'forgot'>('signin')
  const [authBusy, setAuthBusy] = useState(false)
  const [authMessage, setAuthMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  // Custom Key Configuration
  const [showConfigModal, setShowConfigModal] = useState(false)
  const [customUrl, setCustomUrl] = useState(SUPABASE_URL || '')
  const [customAnonKey, setCustomAnonKey] = useState('')

  // Sync state
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    isSyncing: false,
    lastSyncedAt: null,
    error: null,
  })

  useEffect(() => {
    const unsub = subscribeSyncStatus(setSyncStatus)
    return unsub
  }, [])

  useEffect(() => {
    async function checkAuth() {
      setConfigured(isSupabaseConfigured())
      const currentUser = await getCurrentUser()
      setUser(currentUser)
      if (currentUser) {
        // Initial sync check
        void performFullSync()
      }
    }
    void checkAuth()

    const client = getSupabaseClient()
    if (client) {
      const { data: { subscription } } = client.auth.onAuthStateChange(async (_event, session) => {
        setUser(session?.user ?? null)
        if (session?.user) {
          void performFullSync()
        }
      })
      return () => {
        subscription.unsubscribe()
      }
    }
  }, [configured])

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault()
    setAuthBusy(true)
    setAuthMessage(null)

    try {
      if (authMode === 'signin') {
        const { error } = await signInWithEmail(email, password)
        if (error) throw error
        setAuthMessage({ type: 'success', text: 'Signed in successfully! Syncing your data...' })
        setEmail('')
        setPassword('')
      } else if (authMode === 'signup') {
        const { error, data } = await signUpWithEmail(email, password)
        if (error) throw error
        if (data.session) {
          setAuthMessage({ type: 'success', text: 'Account created and signed in! Syncing...' })
        } else {
          setAuthMessage({
            type: 'success',
            text: 'Account created! Please check your email to confirm your account.',
          })
        }
        setEmail('')
        setPassword('')
      } else if (authMode === 'forgot') {
        const { error } = await resetPassword(email)
        if (error) throw error
        setAuthMessage({ type: 'success', text: 'Password reset link sent to your email.' })
      }
    } catch (err: any) {
      setAuthMessage({
        type: 'error',
        text: err?.message || 'Authentication failed. Please check your credentials.',
      })
    } finally {
      setAuthBusy(false)
    }
  }

  async function handleSignOut() {
    setAuthBusy(true)
    try {
      await signOut()
      setUser(null)
      setAuthMessage({ type: 'success', text: 'Signed out.' })
    } catch (err: any) {
      setAuthMessage({ type: 'error', text: err?.message || 'Failed to sign out.' })
    } finally {
      setAuthBusy(false)
    }
  }

  async function handleManualSync() {
    setAuthMessage(null)
    const success = await performFullSync()
    if (success) {
      setAuthMessage({ type: 'success', text: 'All tracking data synced with cloud!' })
    }
  }

  function handleSaveCustomKeys(e: React.FormEvent) {
    e.preventDefault()
    if (!customUrl || !customAnonKey) {
      setAuthMessage({ type: 'error', text: 'Please fill in both Supabase URL and Anon Key.' })
      return
    }
    const ok = configureSupabaseKeys(customUrl, customAnonKey)
    if (ok) {
      setConfigured(true)
      setShowConfigModal(false)
      setAuthMessage({ type: 'success', text: 'Supabase credentials saved successfully.' })
    }
  }

  function handleDisconnect() {
    clearSupabaseCustomKeys()
    setConfigured(false)
    setUser(null)
    setShowConfigModal(false)
    setAuthMessage({ type: 'success', text: 'Custom Supabase credentials cleared.' })
  }

  return (
    <section className="setting-section">
      <div className="setting-section-header">
        <h2 style={{ fontSize: 16, fontWeight: 600, margin: 0 }}>Flooo Cloud &amp; Sync</h2>
        {configured ? (
          <span style={{ fontSize: 12, color: 'var(--sage-700, #2f6f4f)', background: 'var(--sage-100, #e8f5e9)', padding: '2px 8px', borderRadius: 12, fontWeight: 500 }}>
            Connected
          </span>
        ) : (
          <button
            type="button"
            className="muted"
            onClick={() => setShowConfigModal(true)}
            style={{ fontSize: 12, border: 'none', background: 'transparent', color: 'var(--rose-600)', cursor: 'pointer' }}
          >
            Setup Keys
          </button>
        )}
      </div>

      {authMessage && (
        <div
          style={{
            padding: '10px 14px',
            margin: '8px 0',
            borderRadius: '10px',
            fontSize: 13,
            backgroundColor: authMessage.type === 'success' ? '#e8f5e9' : '#ffebee',
            color: authMessage.type === 'success' ? '#2e7d32' : '#c62828',
            border: `1px solid ${authMessage.type === 'success' ? '#c8e6c9' : '#ffcdd2'}`,
          }}
        >
          {authMessage.text}
        </div>
      )}

      {/* Show custom credentials modal/form if requested */}
      {showConfigModal && (
        <form onSubmit={handleSaveCustomKeys} style={{ background: 'var(--surface-sunken, #f9f9f9)', padding: 14, borderRadius: 12, marginBottom: 12 }}>
          <h3 style={{ fontSize: 14, margin: '0 0 8px 0' }}>Supabase Project Keys</h3>
          <p style={{ fontSize: 12, color: 'var(--text-muted, #666)', margin: '0 0 10px 0' }}>
            Enter your Supabase URL and Anon Key to enable cloud sync:
          </p>
          <input
            type="url"
            placeholder="https://your-project.supabase.co"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            required
            style={{ width: '100%', padding: '8px 10px', marginBottom: 8, borderRadius: 8, border: '1px solid #ccc', boxSizing: 'border-box' }}
          />
          <input
            type="text"
            placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
            value={customAnonKey}
            onChange={(e) => setCustomAnonKey(e.target.value)}
            required
            style={{ width: '100%', padding: '8px 10px', marginBottom: 10, borderRadius: 8, border: '1px solid #ccc', boxSizing: 'border-box' }}
          />
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="submit"
              className="button button-primary"
              style={{ flex: 1, padding: '8px 12px', fontSize: 13, borderRadius: 8, background: 'var(--rose-500, #f35f7f)', color: '#fff', border: 'none', cursor: 'pointer' }}
            >
              Save Credentials
            </button>
            <button
              type="button"
              onClick={() => setShowConfigModal(false)}
              style={{ padding: '8px 12px', fontSize: 13, borderRadius: 8, background: '#eee', border: 'none', cursor: 'pointer' }}
            >
              Cancel
            </button>
            {configured && (
              <button
                type="button"
                onClick={handleDisconnect}
                style={{ padding: '8px 12px', fontSize: 13, borderRadius: 8, background: '#ffcdd2', color: '#b71c1c', border: 'none', cursor: 'pointer' }}
              >
                Clear
              </button>
            )}
          </div>
        </form>
      )}

      {user ? (
        /* Logged In State */
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="setting-row static-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 500 }}>Active User</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted, #777)' }}>{user.email}</div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={authBusy}
              style={{
                background: 'transparent',
                border: '1px solid #ddd',
                padding: '6px 12px',
                borderRadius: 8,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              Sign Out
            </button>
          </div>

          <div className="setting-row static-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 500 }}>Cloud Memory &amp; Sync</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted, #777)' }}>
                {syncStatus.isSyncing
                  ? 'Syncing data...'
                  : syncStatus.lastSyncedAt
                  ? `Last synced at ${syncStatus.lastSyncedAt}`
                  : 'Ready to sync'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleManualSync}
              disabled={syncStatus.isSyncing}
              style={{
                background: 'var(--rose-500, #f35f7f)',
                color: '#fff',
                border: 'none',
                padding: '6px 14px',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 500,
                cursor: syncStatus.isSyncing ? 'not-allowed' : 'pointer',
                opacity: syncStatus.isSyncing ? 0.7 : 1,
              }}
            >
              {syncStatus.isSyncing ? 'Syncing…' : 'Sync Now'}
            </button>
          </div>
        </div>
      ) : configured ? (
        /* Configured but Not Logged In */
        <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', gap: 12, borderBottom: '1px solid #eee', paddingBottom: 8 }}>
            <button
              type="button"
              onClick={() => setAuthMode('signin')}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: 14,
                fontWeight: authMode === 'signin' ? 600 : 400,
                color: authMode === 'signin' ? 'var(--rose-500, #f35f7f)' : '#888',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('signup')}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: 14,
                fontWeight: authMode === 'signup' ? 600 : 400,
                color: authMode === 'signup' ? 'var(--rose-500, #f35f7f)' : '#888',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Create Account
            </button>
            <button
              type="button"
              onClick={() => setAuthMode('forgot')}
              style={{
                background: 'transparent',
                border: 'none',
                fontSize: 14,
                fontWeight: authMode === 'forgot' ? 600 : 400,
                color: authMode === 'forgot' ? 'var(--rose-500, #f35f7f)' : '#888',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              Forgot Password
            </button>
          </div>

          <input
            type="email"
            placeholder="Email address"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            style={{
              padding: '10px 12px',
              borderRadius: 8,
              border: '1px solid #ddd',
              fontSize: 14,
              boxSizing: 'border-box',
            }}
          />

          {authMode !== 'forgot' && (
            <input
              type="password"
              placeholder="Password (min 6 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={6}
              style={{
                padding: '10px 12px',
                borderRadius: 8,
                border: '1px solid #ddd',
                fontSize: 14,
                boxSizing: 'border-box',
              }}
            />
          )}

          <button
            type="submit"
            disabled={authBusy}
            style={{
              background: 'var(--rose-500, #f35f7f)',
              color: '#fff',
              border: 'none',
              padding: '11px',
              borderRadius: 8,
              fontSize: 14,
              fontWeight: 600,
              cursor: authBusy ? 'not-allowed' : 'pointer',
              opacity: authBusy ? 0.7 : 1,
            }}
          >
            {authBusy
              ? 'Please wait…'
              : authMode === 'signin'
              ? 'Sign In & Sync'
              : authMode === 'signup'
              ? 'Create Flooo Account'
              : 'Send Reset Link'}
          </button>
        </form>
      ) : (
        /* Not Configured */
        <div style={{ textAlign: 'center', padding: '12px 0' }}>
          <p style={{ fontSize: 13, color: 'var(--text-muted, #666)', margin: '0 0 10px 0' }}>
            Connect Supabase to keep all your cycle logs, profiles, and symptoms synced across your devices and remembered automatically.
          </p>
          <button
            type="button"
            onClick={() => setShowConfigModal(true)}
            style={{
              background: 'var(--rose-500, #f35f7f)',
              color: '#fff',
              border: 'none',
              padding: '9px 18px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            Configure Supabase Keys
          </button>
        </div>
      )}
    </section>
  )
}
