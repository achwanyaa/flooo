import { db, getHealthProfile, putHealthProfile, type DailyLog, type Cycle, type Setting, type ContentBookmark } from '../db/schema'
import type { RegimenRecord, MissedDoseEvent } from '../db/regimen'
import { getSupabaseClient, getCurrentUser } from './supabase'

export interface SyncStatus {
  isSyncing: boolean
  lastSyncedAt: string | null
  error: string | null
}

let syncStatusListeners: ((status: SyncStatus) => void)[] = []
let currentStatus: SyncStatus = {
  isSyncing: false,
  lastSyncedAt: typeof window !== 'undefined' ? localStorage.getItem('flooo_last_synced') : null,
  error: null,
}

function updateStatus(patch: Partial<SyncStatus>) {
  currentStatus = { ...currentStatus, ...patch }
  if (patch.lastSyncedAt && typeof window !== 'undefined') {
    localStorage.setItem('flooo_last_synced', patch.lastSyncedAt)
  }
  syncStatusListeners.forEach((l) => l(currentStatus))
}

export function subscribeSyncStatus(listener: (status: SyncStatus) => void) {
  syncStatusListeners.push(listener)
  listener(currentStatus)
  return () => {
    syncStatusListeners = syncStatusListeners.filter((l) => l !== listener)
  }
}

export function getSyncStatus(): SyncStatus {
  return currentStatus
}

/**
 * Pull all data from Supabase into local Dexie IndexedDB
 */
export async function syncFromCloud(): Promise<{ logsCount: number; success: boolean }> {
  const client = getSupabaseClient()
  if (!client) return { logsCount: 0, success: false }

  const user = await getCurrentUser()
  if (!user) return { logsCount: 0, success: false }

  try {
    // 1. Health Profile
    const { data: profileRow } = await client
      .from('health_profiles')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()

    if (profileRow) {
      await putHealthProfile({
        displayName: profileRow.display_name,
        birthYear: profileRow.birth_year,
        primaryGoal: profileRow.primary_goal,
        goals: profileRow.goals ?? ['cycle'],
        cycle: profileRow.cycle ?? {},
        reproductive: profileRow.reproductive ?? {},
        conditions: profileRow.conditions ?? [],
        wellbeing: profileRow.wellbeing ?? {},
        biometrics: profileRow.biometrics ?? {},
        permissions: profileRow.permissions ?? {},
        privacy: profileRow.privacy ?? {},
      })
    }

    // 2. Daily Logs
    const { data: cloudLogs } = await client
      .from('daily_logs')
      .select('*')
      .eq('user_id', user.id)

    if (cloudLogs && cloudLogs.length > 0) {
      const formattedLogs: DailyLog[] = cloudLogs.map((row) => ({
        date: row.date,
        checkInComplete: row.check_in_complete,
        flow: row.flow,
        periodStart: row.period_start,
        symptoms: row.symptoms,
        symptomRatings: row.symptom_ratings,
        moods: row.moods,
        events: row.events,
        discharge: row.discharge,
        sex: row.sex,
        intimacyEvents: row.intimacy_events,
        pregnancyTest: row.pregnancy_test,
        digestion: row.digestion,
        activities: row.activities,
        lifestyle: row.lifestyle,
        bbt: row.bbt,
        opk: row.opk,
        weightKg: row.weight_kg ? Number(row.weight_kg) : undefined,
        waterMl: row.water_ml,
        sleepMinutes: row.sleep_minutes,
        steps: row.steps,
        notes: row.notes,
        healthImports: row.health_imports,
      }))
      await db.dailyLogs.bulkPut(formattedLogs)
    }

    // 3. Cycles
    const { data: cloudCycles } = await client
      .from('cycles')
      .select('*')
      .eq('user_id', user.id)

    if (cloudCycles && cloudCycles.length > 0) {
      const formattedCycles: Cycle[] = cloudCycles.map((c) => ({
        startDate: c.start_date,
        endDate: c.end_date ?? undefined,
      }))
      await db.cycles.bulkPut(formattedCycles)
    }

    // 4. User Settings
    const { data: cloudSettings } = await client
      .from('user_settings')
      .select('*')
      .eq('user_id', user.id)

    if (cloudSettings && cloudSettings.length > 0) {
      const formattedSettings: Setting[] = cloudSettings.map((s) => ({
        key: s.key,
        value: s.value,
      }))
      await db.settings.bulkPut(formattedSettings)
    }

    // 5. Regimen Records
    const { data: cloudRegimens } = await client
      .from('regimen_records')
      .select('*')
      .eq('user_id', user.id)

    if (cloudRegimens && cloudRegimens.length > 0) {
      const formattedRegimens: RegimenRecord[] = cloudRegimens.map((r) => ({
        id: r.id,
        method: r.method,
        startDate: r.start_date,
        endDate: r.end_date ?? undefined,
        ...(r.data || {}),
      }))
      await db.regimenRecords.bulkPut(formattedRegimens)
    }

    // 6. Missed Dose Events
    const { data: cloudDoses } = await client
      .from('missed_dose_events')
      .select('*')
      .eq('user_id', user.id)

    if (cloudDoses && cloudDoses.length > 0) {
      const formattedDoses: MissedDoseEvent[] = cloudDoses.map((m) => ({
        id: m.id,
        regimenId: m.regimen_id,
        date: m.date,
        ...(m.data || {}),
      }))
      await db.missedDoseEvents.bulkPut(formattedDoses)
    }

    // 7. Content Bookmarks
    const { data: cloudBookmarks } = await client
      .from('content_bookmarks')
      .select('*')
      .eq('user_id', user.id)

    if (cloudBookmarks && cloudBookmarks.length > 0) {
      const formattedBookmarks: ContentBookmark[] = cloudBookmarks.map((b) => ({
        slug: b.slug,
        savedAt: b.saved_at,
      }))
      await db.contentBookmarks.bulkPut(formattedBookmarks)
    }

    return { logsCount: cloudLogs?.length ?? 0, success: true }
  } catch (err) {
    console.error('[Supabase syncFromCloud failed]:', err)
    return { logsCount: 0, success: false }
  }
}

/**
 * Push all local Dexie records up to Supabase
 */
export async function syncToCloud(): Promise<boolean> {
  const client = getSupabaseClient()
  if (!client) return false

  const user = await getCurrentUser()
  if (!user) return false

  try {
    // 1. Health Profile
    const profile = await getHealthProfile()
    if (profile) {
      await client.from('health_profiles').upsert(
        {
          user_id: user.id,
          schema_version: profile.schemaVersion,
          display_name: profile.displayName ?? null,
          birth_year: profile.birthYear ?? null,
          primary_goal: profile.primaryGoal,
          goals: profile.goals,
          cycle: profile.cycle,
          reproductive: profile.reproductive,
          conditions: profile.conditions,
          wellbeing: profile.wellbeing,
          biometrics: profile.biometrics,
          permissions: profile.permissions,
          privacy: profile.privacy,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      )
    }

    // 2. Daily Logs
    const localLogs = await db.dailyLogs.toArray()
    if (localLogs.length > 0) {
      const payload = localLogs.map((log) => ({
        user_id: user.id,
        date: log.date,
        check_in_complete: log.checkInComplete ?? false,
        flow: log.flow ?? null,
        period_start: log.periodStart ?? false,
        symptoms: log.symptoms ?? [],
        symptom_ratings: log.symptomRatings ?? {},
        moods: log.moods ?? [],
        events: log.events ?? [],
        discharge: log.discharge ?? null,
        sex: log.sex ?? null,
        intimacy_events: log.intimacyEvents ?? [],
        pregnancy_test: log.pregnancyTest ?? null,
        digestion: log.digestion ?? [],
        activities: log.activities ?? [],
        lifestyle: log.lifestyle ?? [],
        bbt: log.bbt ?? null,
        opk: log.opk ?? null,
        weight_kg: log.weightKg ?? null,
        water_ml: log.waterMl ?? null,
        sleep_minutes: log.sleepMinutes ?? null,
        steps: log.steps ?? null,
        notes: log.notes ?? null,
        health_imports: log.healthImports ?? null,
        updated_at: new Date().toISOString(),
      }))
      await client.from('daily_logs').upsert(payload, { onConflict: 'user_id,date' })
    }

    // 3. Cycles
    const localCycles = await db.cycles.toArray()
    if (localCycles.length > 0) {
      const cyclePayload = localCycles.map((c) => ({
        user_id: user.id,
        start_date: c.startDate,
        end_date: c.endDate ?? null,
        updated_at: new Date().toISOString(),
      }))
      await client.from('cycles').upsert(cyclePayload, { onConflict: 'user_id,start_date' })
    }

    // 4. Settings
    const localSettings = await db.settings.toArray()
    if (localSettings.length > 0) {
      const settingsPayload = localSettings.map((s) => ({
        user_id: user.id,
        key: s.key,
        value: s.value,
        updated_at: new Date().toISOString(),
      }))
      await client.from('user_settings').upsert(settingsPayload, { onConflict: 'user_id,key' })
    }

    // 5. Regimens
    const localRegimens = await db.regimenRecords.toArray()
    if (localRegimens.length > 0) {
      const regimenPayload = localRegimens.map((r) => {
        const { id, method, startDate, endDate, ...rest } = r
        return {
          user_id: user.id,
          id,
          method,
          start_date: startDate,
          end_date: endDate ?? null,
          data: rest,
          updated_at: new Date().toISOString(),
        }
      })
      await client.from('regimen_records').upsert(regimenPayload, { onConflict: 'user_id,id' })
    }

    // 6. Missed Doses
    const localMissed = await db.missedDoseEvents.toArray()
    if (localMissed.length > 0) {
      const missedPayload = localMissed.map((m) => {
        const { id, regimenId, date, ...rest } = m
        return {
          user_id: user.id,
          id,
          regimen_id: regimenId,
          date,
          data: rest,
          updated_at: new Date().toISOString(),
        }
      })
      await client.from('missed_dose_events').upsert(missedPayload, { onConflict: 'user_id,id' })
    }

    // 7. Bookmarks
    const localBookmarks = await db.contentBookmarks.toArray()
    if (localBookmarks.length > 0) {
      const bookmarkPayload = localBookmarks.map((b) => ({
        user_id: user.id,
        slug: b.slug,
        saved_at: b.savedAt,
      }))
      await client.from('content_bookmarks').upsert(bookmarkPayload, { onConflict: 'user_id,slug' })
    }

    return true
  } catch (err) {
    console.error('[Supabase syncToCloud failed]:', err)
    return false
  }
}

/**
 * Complete two-way sync between Local Dexie and Supabase
 */
export async function performFullSync(): Promise<boolean> {
  const client = getSupabaseClient()
  if (!client) return false

  const user = await getCurrentUser()
  if (!user) return false

  updateStatus({ isSyncing: true, error: null })

  try {
    // 1. Pull changes down first to preserve remote updates
    await syncFromCloud()
    // 2. Push any local additions / changes up
    const pushed = await syncToCloud()

    if (pushed) {
      const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      updateStatus({
        isSyncing: false,
        lastSyncedAt: nowStr,
        error: null,
      })
      return true
    } else {
      updateStatus({
        isSyncing: false,
        error: 'Sync completed with warnings.',
      })
      return false
    }
  } catch (err: any) {
    console.error('[Supabase performFullSync error]:', err)
    updateStatus({
      isSyncing: false,
      error: err?.message || 'Sync failed. Please check your connection.',
    })
    return false
  }
}
