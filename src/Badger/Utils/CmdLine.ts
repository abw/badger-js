import { fail, hasValue, isArray, splitHash } from '@abw/badger-utils';
import process from 'node:process'
import { prompt } from './Prompt.js';

/**
 * Flags parsed from the command line.  Each flag found is set to `true`;
 * an `on` handler can store anything else in here.
 */
export type CmdLineFlags = Record<string, unknown>

/**
 * Handler for a command line flag.  It is called with the flag name, the
 * flag as it appeared on the command line, the remaining arguments and the
 * flags found so far.  Return a true value if the flag has been handled,
 * or false to treat it as a normal flag.
 */
export type CmdLineFlagHandler = (
  name: string,
  arg: string,
  args: string[],
  flags: CmdLineFlags
) => unknown

export type CmdLineFlagsConfig = {
  /** valid flag names, as an Array, object or whitespace/comma delimited string */
  options?: string | string[] | Record<string, unknown>,
  /** what to do with flags that aren't in `options` (default: `error`) */
  others?: 'collect' | 'remove' | 'keep' | 'error',
  /** short flag aliases, e.g. `{ v: 'verbose' }` */
  short?: Record<string, string>,
  /** handlers for particular flags */
  on?: Record<string, CmdLineFlagHandler>,
}

export type CmdLineFlagsResult = {
  flags: CmdLineFlags,
  args: string[],
}

/**
 * A prompt for a command line argument, as accepted by {@link prompt}.
 */
export type CmdLineArgPrompt = Parameters<typeof prompt>[0]

export const cmdLine = (): string[] => process.argv.slice(2);

export function cmdLineFlags(
  config?: CmdLineFlagsConfig | string[] | null,
  args?: string[]
): CmdLineFlagsResult {
  // allow config and/or args to be undefined, and also allow an array of
  // arguments to be passed as the first argument
  if (! config) {
    config = { }
  }
  else if (isArray(config)) {
    args = config as string[];
    config = { };
  }
  if (! args) {
    args ||= cmdLine()
  }

  const options = config.options
    ? splitHash(config.options) as Record<string, unknown>
    : false;
  const others  = config.others || 'error';
  const short   = config.short || { };
  const on      = config.on || { }
  const flags: CmdLineFlags = { };
  let   done    = false;
  let   n       = 0;

  while (n < args.length) {
    const match: RegExpMatchArray | null = args[n].match(/^-(-)?(.*)/);
    if (args[n] === '--') {
      done = true;
      args.splice(n, 1);
    }
    if (match && ! done) {
      const long: boolean = match[1] === '-';
      const name: string = (! long && hasValue(short[match[2]]))
        ? short[match[2]]
        : match[2];

      if (on[name]) {
        if (on[name](name, args.splice(n, 1)[0], args, flags)) {
          continue;
        }
        else {
          args.splice(n, 0, match[0]);
        }
      }

      if (options && ! options[name]) {
        switch (others) {
          case 'collect':
            break
          case 'remove':
            args.splice(n, 1);
          // eslint-disable-next-line no-fallthrough
          case 'keep':
            n++;
            continue;
          case 'error':
            return fail(`Invalid command line flag: ${match[0]}`);
          default:
            return fail(`Invalid "others" option: ${others}`)
        }
      }

      args.splice(n, 1);
      flags[name] = true;
    }
    else {
      n++;
    }
  }
  return { flags, args }
}

export async function cmdLineArg(
  argPrompt?: CmdLineArgPrompt | null,
  args: string[] = cmdLine()
): Promise<string | undefined> {
  if (args.length) {
    return args.shift();
  }
  else if (argPrompt) {
    return await prompt(argPrompt);
  }
  return undefined;
}

export async function cmdLineArgs(
  argPrompts?: CmdLineArgPrompt[] | null,
  args: string[] = cmdLine()
): Promise<string[] | undefined> {
  const results: string[] = [ ];
  if (argPrompts) {
    for (const argPrompt of argPrompts) {
      const response = await cmdLineArg(argPrompt, args);
      if (! response?.length) {
        return undefined;
      }
      results.push(response);
    }
    return results;
  }
  else {
    return args;
  }
}
