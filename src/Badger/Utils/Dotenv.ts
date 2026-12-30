// dotenv is still in the dark ages of using require() which causes problems
// when you're in an ESM only environment.  This is a modern async replacement
// which is ESM-only and has some additional features:
//   * looks for the .env file in the directory in which the script is defined
//   * looks for the .env file in the current working directory
//   * walks up through parents of those directories to find it
//   * returns the loaded environment variables as an object
//   * adding to process.env can be disabled
//

import { bin, cwd, dir, file, Directory } from '@abw/badger-filesystem'
import { fail } from '@abw/badger-utils'
import process from 'node:process'

const DOT_ENV = '.env'
const LINE = /(?:^|^)\s*(?:export\s+)?([\w.-]+)(?:\s*=\s*?|:\s+?)(\s*'(?:\\'|[^'])*'|\s*"(?:\\"|[^"])*"|\s*`(?:\\`|[^`])*`|[^#\r\n]+)?\s*(?:#.*)?(?:$|$)/mg

/**
 * Environment variables loaded from a .env file.
 */
export type DotenvVars = Record<string, string>

export type FindDotenvOptions = {
  /** name of the .env file (default: `.env`) */
  filename?: string,
  /** directories to search in (default: the script directory and the current working directory) */
  dirs?: (string | Directory)[],
  /** look in parent directories too (default: `true`) */
  walkup?: boolean,
}

export type DotenvOptions = FindDotenvOptions & {
  /** explicit path to .env file */
  path?: string,
  /** add environment to process.env (default: `true`) */
  addToProcessEnv?: boolean,
  /** replace variables already set in process.env (default: `false`) */
  overwrite?: boolean,
  /** enable debugging messages */
  debug?: boolean,
}

/**
 * The default directories to search: the directory of the running script
 * (if there is one, e.g. not with `node -e` or the REPL) and the current
 * working directory.
 */
const defaultDirs = (): Directory[] =>
  process.argv[1]
    ? [ bin(), cwd() ]
    : [ cwd() ]

/**
 * Locate a .env file.  Looks in the directory of the running script and
 * the current working directory (or the `dirs` specified), and their
 * parent directories unless `walkup` is `false`.
 * @param [options] - configuration options
 * @return the path to the .env file
 */
export async function findDotenv({
  filename = DOT_ENV,
  dirs = defaultDirs(),
  walkup = true
}: FindDotenvOptions = { }): Promise<string> {
  const lookedIn: Record<string, boolean> = { }
  const search = dirs.map(
    d => dir(d)
  )

  while (search.length) {
    const d = search.shift() as Directory

    if (! lookedIn[d.path()]) {
      lookedIn[d.path()] = true
      const dotEnv = d.file(filename)
      const exists = await dotEnv.exists()
      if (exists) {
        return dotEnv.path()
      }
      if (walkup) {
        search.push(d.up())
      }
    }
  }
  const where = walkup ? 'or any parent directory of ' : ''
  return fail(`Cannot locate ${filename} file in ${where}${dirs.join(', ')}`)
}

/**
 * Parse the text of a .env file.
 * @param text - the content of the .env file
 * @return the environment variables defined
 */
export function parseDotenv(text: string | Buffer): DotenvVars {
  const env: DotenvVars = { }

  // Convert buffer to string and standardise line endings
  const lines = text.toString().replace(/\r\n?/mg, '\n')
  let match

  while ((match = LINE.exec(lines)) != null) {
    const key = match[1]

    // Default undefined or null to empty string
    let value = (match[2] ?? '')
    value = value.trim()

    // Check if double quoted
    const maybeQuote = value[0]

    // Remove surrounding quotes
    value = value.replace(/^(['"`])([\s\S]*)\1$/mg, '$2')

    // Expand newlines if double quoted
    if (maybeQuote === '"') {
      value = value.replace(/\\n/g, '\n')
      value = value.replace(/\\r/g, '\r')
    }

    // Add to object
    env[key] = value
  }

  return env
}

/**
 * Quote a value for a .env file, if it needs it, so that `parseDotenv()` (or the
 * dotenv module) returns the same value.  Nothing can be escaped in a .env file,
 * so it uses whichever kind of quote isn't in the value, and fails if they all are.
 * @param value - the value
 * @return the value, with quotes around it if necessary
 */
export function dotenvQuote(value: unknown): string {
  const text = String(value)
  if (! text.match(/[#\r\n]|^[\s'"`]|\s$/)) {
    return text
  }
  // \n and \r in double quotes are converted to newlines
  const usable = (quote: string) =>
    ! text.includes(quote) && ! (quote === '"' && text.match(/\\[nr]/))
  const quote = ['"', "'", '`'].find(usable)
    ?? fail('Cannot quote a value for a .env file which has every kind of quote in it')
  return `${quote}${text}${quote}`
}

/**
 * Modern ESM and async version of the dotenv module.  Looks for a .env
 * file in the source directory of the running script and/or the current
 * working directory, or the closest parent directory of either of those
 * that contains one.
 * @param [options] - configuration options
 * @return the loaded environment variables
 * @example
 * dotenv()
 * @example
 * dotenv({ path: '/path/to/my/.env' })
 * @example
 * dotenv({ filename: '.env-local' })
 * @example
 * dotenv({ dirs: ['/dir/one', '/dir/two'] })
 * @example
 * dotenv({ dirs: ['/dir/one', '/dir/two'], walkup: false })
 * @example
 * const env = dotenv({ addToProcessEnv: false })
 * @example
 * dotenv({ overwrite: true })
 */
export async function dotenv({
  path,
  filename,
  dirs,
  walkup,
  addToProcessEnv=true,
  overwrite=false,
  debug=false
}: DotenvOptions = { }): Promise<DotenvVars> {
  path ||= await findDotenv({ filename, dirs, walkup })
  if (debug) {
    console.log(`Loading environment from ${path}`)
  }
  const f = file(path)
  if (! await f.exists()) {
    fail(`Specified environment file does not exist: ${path}`)
  }
  const text = await f.read<string>()
  const env = parseDotenv(text)

  if (debug) {
    console.log(`Loaded environment:`, env)
  }

  if (addToProcessEnv) {
    for (const [key, value] of Object.entries(env)) {
      if (overwrite || process.env[key] === undefined) {
        process.env[key] = value
      }
    }
    if (debug) {
      console.log(`Added environment to process.env`)
    }
  }

  return env
}
