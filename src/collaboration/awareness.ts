import { createClient, type RealtimeChannel } from '@supabase/supabase-js'
import { getUserColor } from './user-colors'

export interface RemoteUser {
  userId: string
  userName: string
  color: string
  cursor: { x: number; y: number } | null
  selectedIds: string[]
  lastSeen: number
}

export interface AwarenessState {
  userId: string
  userName: string
  color: string
  cursor: { x: number; y: number } | null
  selectedIds: string[]
}

export interface AwarenessConnection {
  broadcast: (state: Partial<AwarenessState>) => void
  destroy: () => void
}

export function createAwarenessConnection(
  documentId: string,
  localUserId: string,
  localUserName: string,
  onRemoteUpdate: (users: Map<string, RemoteUser>) => void,
): AwarenessConnection {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
  const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY

  if (!supabaseUrl || !supabaseKey) {
    return { broadcast: () => {}, destroy: () => {} }
  }

  const supabase = createClient(supabaseUrl, supabaseKey)
  const remoteUsers = new Map<string, RemoteUser>()
  const localColor = getUserColor(localUserId)

  let localState: AwarenessState = {
    userId: localUserId,
    userName: localUserName,
    color: localColor,
    cursor: null,
    selectedIds: [],
  }

  const channel: RealtimeChannel = supabase.channel(`doc:${documentId}`, {
    config: { broadcast: { self: false } },
  })

  channel
    .on('broadcast', { event: 'awareness' }, ({ payload }) => {
      const data = payload as AwarenessState
      if (data.userId === localUserId) return
      remoteUsers.set(data.userId, {
        ...data,
        color: getUserColor(data.userId),
        lastSeen: Date.now(),
      })
      onRemoteUpdate(new Map(remoteUsers))
    })
    .on('broadcast', { event: 'leave' }, ({ payload }) => {
      const { userId } = payload as { userId: string }
      remoteUsers.delete(userId)
      onRemoteUpdate(new Map(remoteUsers))
    })
    .subscribe()

  const cleanupInterval = setInterval(() => {
    const now = Date.now()
    let changed = false
    for (const [id, user] of remoteUsers) {
      if (now - user.lastSeen > 15000) {
        remoteUsers.delete(id)
        changed = true
      }
    }
    if (changed) onRemoteUpdate(new Map(remoteUsers))
  }, 10000)

  const broadcast = (partial: Partial<AwarenessState>) => {
    localState = { ...localState, ...partial }
    channel.send({ type: 'broadcast', event: 'awareness', payload: localState })
  }

  const heartbeatInterval = setInterval(() => { broadcast({}) }, 3000)

  const destroy = () => {
    clearInterval(cleanupInterval)
    clearInterval(heartbeatInterval)
    channel.send({ type: 'broadcast', event: 'leave', payload: { userId: localUserId } })
    supabase.removeChannel(channel)
  }

  return { broadcast, destroy }
}
