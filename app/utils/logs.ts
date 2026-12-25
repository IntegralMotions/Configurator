import type { LogEntry } from '../../shared/types/types'

export type LogStreamState = 'disconnected' | 'waiting' | 'history' | 'live' | 'error'

export const LOG_LEVEL_NAMES = ['Trace', 'Debug', 'Information', 'Warning', 'Error', 'Critical'] as const

export function logLevelName(level: number): string {
  return LOG_LEVEL_NAMES[level] ?? `Unknown (${level})`
}

export function classifyLogMessage(message: any):
  | { kind: 'status', state: 'start' | 'end' | 'error', result: number }
  | { kind: 'entry', entry: LogEntry }
  | null {
  const payload = message?.payload
  if (!payload || typeof payload !== 'object') return null
  if (message.msgType === 'response' && message.opCode === 'read.logs' && 'state' in payload) {
    if (['start', 'end', 'error'].includes(payload.state) && typeof payload.result === 'number') {
      return { kind: 'status', state: payload.state, result: payload.result }
    }
    return null
  }
  if (!((message.msgType === 'response' && message.opCode === 'read.logs') ||
    (message.msgType === 'event' && message.opCode === 'write.logStream'))) return null
  if (typeof payload.level !== 'number' || typeof payload.timestamp !== 'number' ||
      typeof payload.format !== 'string' || !Array.isArray(payload.values) ||
      !payload.values.every((value: unknown) => Array.isArray(value) && value.length === 2 &&
        typeof value[0] === 'string' && ['boolean', 'number', 'bigint'].includes(typeof value[1]))) return null
  return { kind: 'entry', entry: payload as LogEntry }
}

export function formatLogEntry(entry: LogEntry): string {
  let index = 0
  const formatted = entry.format.replace(/\{\}|\{\{|\}\}/g, token => {
    if (token === '{{') return '{'
    if (token === '}}') return '}'
    const value = entry.values[index]
    if (!value) return token
    index++
    return String(value[1])
  })
  // Preserve extra arguments, including their types, instead of silently losing them.
  const extra = entry.values.slice(index).map(([type, value]) => `${type}: ${String(value)}`)
  return extra.length ? `${formatted} [${extra.join(', ')}]` : formatted
}

export function formatBootTime(timestamp: number): string {
  const hours = Math.floor(timestamp / 3600000)
  const minutes = Math.floor(timestamp / 60000) % 60
  const seconds = Math.floor(timestamp / 1000) % 60
  const millis = timestamp % 1000
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`
}
