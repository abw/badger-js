import { fail, isArray, noValue } from "@abw/badger-utils";

/**
 * Options for a data path part: `maybe` (a leading `?`) returns the data
 * so far if the part has no value, `optional` (a trailing `?`) returns
 * `undefined`.
 */
export type DataPathOptions = {
  maybe?: boolean,
  optional?: boolean,
}

/**
 * A part of a data path: a key, or a key with options.
 */
export type DataPathPart = string | [string, DataPathOptions]

/**
 * Characters that can be escaped in quoted strings.
 */
const quotedEscapes: Record<string, string> = {
  b: "\b",
  f: "\f",
  n: "\n",
  r: "\r",
  t: "\t",
  v: "\v",
  '"': '"',
  "'": "'",
  '\\': '\\',
}

/**
 * Match a double quoted string and expand escaped characters
 * @param string - the string to match
 */
export const matchDoubleQuotedString = (string: string): string | null => {
  const regex = /^"((?:\\[\\"bfnrtv]|.)*?)"$/
  const match = string.match(regex);
  return match
    ? match[1].replace(/\\([\\"bfnrtv])/g, (all, one) => quotedEscapes[one] || `\\${one}`)
    : null;
}

/**
 * Match a single quoted string and expand escaped characters
 * @param string - the string to match
 */
export const matchSingleQuotedString = (string: string): string | null => {
  const regex = /^'((?:\\[\\'bfnrtv]|.)*?)'$/
  const match = string.match(regex);
  return match
    ? match[1].replace(/\\([\\'bfnrtv])/g, (all, one) => quotedEscapes[one] || `\\${one}`)
    : null;
}

/**
 * Split a data path into component parts
 * @param path - the path to split
 */
export const splitDataPath = (path: string): DataPathPart[] => {
  const parts: DataPathPart[] = [ ];
  let part: string;
  let match: RegExpMatchArray | null;

  while (path.length) {
    let maybe;
    let optional;

    // match and ignore any slashes
    if ((match = path.match(/^(\/+)/))) {
      path = path.slice(match[1].length)
      continue
    }

    // look for leading ?
    if (path.match(/^(\?)/)) {
      path = path.slice(1)
      maybe = true;
    }

    if ((match = path.match(/^('((\\[\\'bfnrtv]|.)*?)')/))) {
      // matched a single quoted string
      path = path.slice(match[1].length)
      part = match[2].replace(/\\([\\'bfnrtv])/g, (all, one) => quotedEscapes[one] || `\\${one}`);
    }
    else if ((match = path.match(/^("((\\[\\"bfnrtv]|.)*?)")/))) {
      // matched a double quoted string
      path = path.slice(match[1].length)
      part = match[2].replace(/\\([\\"bfnrtv])/g, (all, one) => quotedEscapes[one] || `\\${one}`);
    }
    else if ((match = path.match(/^([^/?]+)/))) {
      // matched an unquoted string
      part = match[1]
      path = path.slice(part.length)
    }
    else {
      return fail(`Can't parse data path: ${path}`);
    }

    if (path.match(/^(\?)/)) {
      path = path.slice(1)
      optional = true;
    }

    if (maybe) {
      parts.push([part, { maybe: true }])
    }
    else if (optional) {
      parts.push([part, { optional: true }])
    }
    else {
      parts.push(part)
    }
  }
  return parts;
}

/**
 * Traverse a data structure using a path.
 * @param data - the data to traverse
 * @param path - the data path
 * @return the value at the end of the path; the type parameter `T` lets
 * the caller say what that is
 */
export const dataPath = <T = unknown>(data: unknown, path: string): T => {
  let root  = data;
  const parts = splitDataPath(path);
  const done: string[] = [ ];

  for (const part of parts) {
    const [word, opts] = isArray(part) ? part : [part, {} as DataPathOptions];
    const next = (root as Record<string, unknown>)[word]
    done.push(word);
    if (noValue(next)) {
      if (opts.maybe) {
        return root as T;
      }
      if (opts.optional) {
        return undefined as T;
      }
      fail("No value for data at path: ", done.join('/'));
    }
    root = next
  }
  return root as T;
}
