import { afterEach, beforeEach, expect, test, vi, type MockInstance } from 'vitest'
import { Debugger, addDebug } from '../../src/Badger/Utils/Debug.js'
import { ANSIescape, ANSIreset } from '../../src/Badger/Utils/Color.js'
import { doNothing } from '@abw/badger-utils'

let log: MockInstance<typeof console.log>

beforeEach(() => {
  log = vi.spyOn(console, 'log').mockImplementation(() => undefined)
})

afterEach(() => {
  log.mockRestore()
})

const reset = ANSIreset()

//-----------------------------------------------------------------------------
// Debugger()
//-----------------------------------------------------------------------------
test('Debugger(false) does nothing', () => {
  const debug = Debugger(false, 'Test > ')
  expect(debug).toBe(doNothing)
  debug('Hello')
  expect(log).not.toHaveBeenCalled()
})

test('Debugger(true) without a prefix calls console.log()', () => {
  const debug = Debugger(true)
  debug('id: %s', 42)
  debug({ data: 42 })
  expect(log.mock.calls).toEqual([
    ['id: %s', 42],
    [{ data: 42 }],
  ])
})

test('Debugger() with a prefix and a string', () => {
  const debug = Debugger(true, 'Test > ')
  debug('Hello', 'World')
  expect(log).toHaveBeenCalledWith('%sTest > %sHello', '', reset, 'World')
})

test('Debugger() with a prefix and a format string', () => {
  const debug = Debugger(true, 'Test > ')
  debug('id: %s', 42)
  expect(log).toHaveBeenCalledWith('%sTest > %sid: %s', '', reset, 42)
})

test('Debugger() with a prefix and an object', () => {
  const debug = Debugger(true, 'Test > ')
  const data = { data: 42 }
  debug(data, 'more')
  expect(log).toHaveBeenCalledWith('%sTest > %s', '', reset, data, 'more')
})

test('Debugger() with a prefix and no arguments', () => {
  const debug = Debugger(true, 'Test > ')
  debug()
  expect(log).toHaveBeenCalledWith('%sTest > %s', '', reset)
})

test('Debugger() escapes % in the prefix', () => {
  const debug = Debugger(true, '100% > ')
  debug('Hello')
  expect(log).toHaveBeenCalledWith('%s100%% > %sHello', '', reset)
})

test('Debugger() with a prefix and a color', () => {
  const debug = Debugger(true, 'Test > ', 'blue')
  debug('Hello')
  expect(log).toHaveBeenCalledWith('%sTest > %sHello', ANSIescape('blue'), reset)
})

//-----------------------------------------------------------------------------
// addDebug()
//-----------------------------------------------------------------------------
test('addDebug() adds a debug function to an object', () => {
  const object = { }
  addDebug(object, true, 'Object > ')
  object.debug({ data: 42 })
  expect(log).toHaveBeenCalledWith('%sObject > %s', '', reset, { data: 42 })
})

test('addDebug() with debugging disabled', () => {
  const object = { }
  addDebug(object, false, 'Object > ')
  expect(object.debug).toBe(doNothing)
})
