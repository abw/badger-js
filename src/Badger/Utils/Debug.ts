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
 */
export function Debugger(enabled?: boolean, prefix: string = '', color?: ColorSpec): DebugFunction {
  return enabled
    ? prefix
      ? (format, ...args) =>
          console.log(
            '%s' + prefix + '%s' + format,
            color ? ANSIescape(color) : '',
            ANSIreset(),
            ...args,
          )
      : console.log.bind(console)
    : doNothing;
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
