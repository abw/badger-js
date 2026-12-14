import { ANSIescape, ANSIreset, ColorSpec } from './Color.js'
import { doNothing } from '@abw/badger-utils';

/**
 * A debugging function: takes the same arguments as `console.log`.
 */
export type DebugFunction = (...args: unknown[]) => void

/**
 * Returns a debugging function which is enabled by the first `enabled` argument.
 * If this is `false` then it returns a function which does nothing.  If it is
 * true then it returns a function that forwards all arguments to `console.log`.
 * An optional `prefix` be be specified to prefix each debugging line.  The
 * optional third argument `color` can be used to specify a color for the prefix.
 * @param enabled - is debugging enabled?
 * @param [prefix] - optional prefix for debugging messages
 * @param [color] - a color name or object (see {@link Badger/Utils/Color})
 * @return a debugging function
 * @example
 * const debug = Debugger(true)
 * @example
 * const debug = Debugger(true, 'Debug > ')
 * @example
 * const debug = Debugger(true, 'Debug > ', 'blue')
 * @example
 * const debug = Debugger(true, 'Debug > ', { bg: 'blue', fg: 'bright yellow' })
 * @example
 * // a string first argument can contain printf-style directives, and
 * // any other values are printed as console.log() prints them
 * debug('Loaded %s users', 42)
 * debug({ user })
 */
export function Debugger(enabled?: boolean, prefix: string = '', color?: ColorSpec): DebugFunction {
  if (! enabled) {
    return doNothing
  }
  if (! prefix) {
    return console.log.bind(console)
  }
  // a literal % in the prefix mustn't be treated as a format directive
  const start  = '%s' + prefix.replaceAll('%', '%%') + '%s'
  const escape = color ? ANSIescape(color) : ''
  return (...args: unknown[]) => {
    const [first, ...rest] = args
    return typeof first === 'string'
      // a string can contain printf-style directives, e.g. debug('id: %s', id)
      ? console.log(start + first, escape, ANSIreset(), ...rest)
      // anything else, e.g. debug({ data }), is printed as console.log() would
      : console.log(start, escape, ANSIreset(), ...args)
  }
}

/**
 * Creates a debugging function via {@link Debugger} and attaches it to the object
 * passed as the first argument as the `debug` function.
 * @param obj - the object to receive the `debug` function
 * @param enabled - is debugging enabled?
 * @param [prefix] - optional prefix for debugging messages
 * @param [color] - a color name or object (see {@link Badger/Utils/Color})
 * @example
 * const debug = addDebug(myObject, true)
 * @example
 * const debug = addDebug(myObject, true, 'Debug > ')
 * @example
 * const debug = addDebug(myObject, true, 'Debug > ', 'blue')
 * @example
 * const debug = addDebug(myObject, true, 'Debug > ', { bg: 'blue', fg: 'bright yellow' })
 */
export function addDebug<T extends object>(
  obj: T,
  enabled?: boolean,
  prefix: string = '',
  color?: ColorSpec
): asserts obj is T & { debug: DebugFunction } {
  (obj as T & { debug: DebugFunction }).debug = Debugger(enabled, prefix, color);
}
