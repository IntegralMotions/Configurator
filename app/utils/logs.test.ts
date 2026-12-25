import { describe, expect, test } from 'bun:test'
import { encode, decode } from '@msgpack/msgpack'
import { READ_LOGS_REQUEST } from '../../shared/types/messages'
import { classifyLogMessage, formatBootTime, formatLogEntry, logLevelName } from './logs'

describe('board log protocol', () => {
  test('maps firmware log levels and preserves unknown values', () => {
    expect([0, 1, 2, 3, 4, 5].map(logLevelName)).toEqual(['Trace', 'Debug', 'Information', 'Warning', 'Error', 'Critical'])
    expect(logLevelName(9)).toBe('Unknown (9)')
  })
  test('encodes the request fields in firmware order', () => {
    expect(Object.keys(decode(encode(READ_LOGS_REQUEST)) as object)).toEqual(['msgType', 'opCode', 'payload'])
    expect(decode(encode(READ_LOGS_REQUEST))).toEqual({ msgType: 'request', opCode: 'read.logs', payload: null })
  })

  test('distinguishes history statuses, entries and live events', () => {
    const payload = { level: 2, timestamp: 12345, format: 'Temperature: {}', values: [['i8', 42]] }
    for (const state of ['start', 'end', 'error']) {
      expect(classifyLogMessage({ msgType: 'response', opCode: 'read.logs', payload: { state, result: state === 'error' ? 9 : 0 } })?.kind).toBe('status')
    }
    expect(classifyLogMessage({ msgType: 'response', opCode: 'read.logs', payload })).toEqual({ kind: 'entry', entry: payload })
    expect(classifyLogMessage({ msgType: 'event', opCode: 'write.logStream', payload })?.kind).toBe('entry')
    expect(classifyLogMessage({ msgType: 'event', opCode: 'read.logs', payload })).toBeNull()
    expect(classifyLogMessage({ msgType: 'response', opCode: 'read.logs', payload: { level: 2 } })).toBeNull()
  })

  test('formats arguments without losing 64-bit precision or unused values', () => {
    expect(formatLogEntry({ level: 2, timestamp: 0, format: '{{{}}} {}', values: [['u64', 18446744073709551615n], ['bool', true], ['i8', 42]] }))
      .toBe('{18446744073709551615} true [i8: 42]')
    expect(formatLogEntry({ level: 0, timestamp: 0, format: '{} {}', values: [['i8', 1]] })).toBe('1 {}')
    expect(formatBootTime(12345)).toBe('00:00:12.345')
  })
})
