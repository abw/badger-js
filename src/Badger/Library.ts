import { DirPath, DirPathSource, DirPathState, PathSource } from "@abw/badger-filesystem";
import { addDebug, DebugFunction } from "./Utils/Debug.js";
import { ColorSpec } from "./Utils/Color.js";
import { dataPath } from "./Utils/DataPath.js";
import { fail, splitList } from "@abw/badger-utils";

/**
 * Options for a {@link Library} object.
 */
export type LibraryOptions = {
  /** Array or comma/whitespace delimited string of Javascript file extensions (default: `js mjs`) */
  jsExt?: string | string[],
  debug?: boolean,
  debugPrefix?: string,
  debugColor?: ColorSpec,
}

export type LibraryState = DirPathState & {
  exts: string[],
}

/**
 * The exports of a module loaded by a {@link Library}.
 */
export type LibraryExports = Record<string, unknown>

/**
 * Default configuration options.
 */
const defaults = {
  jsExt: 'js mjs',
}

/**
 * The Library class implements an object which can load Javascript files
 * from one or more library directories.  Files can be Javascript files
 * (with `.js` or `.mjs` extensions by default)
 */
export class Library extends DirPath {
  declare state: LibraryState
  declare debug: DebugFunction

  /**
   * Constructor for Library object.
   * @param dir - one or more directories that contain Javascript libraries
   * @param [options] - configuration options
   */
  constructor(dir: DirPathSource | PathSource, options: LibraryOptions = {}) {
    super(dir as DirPathSource);
    const params = { ...defaults, ...options };
    const exts = (splitList(params.jsExt) as string[]).map( ext => ext.replace(/^\./, '') ); // remove leading '.'
    this.state.exts = exts;
    addDebug(this, options.debug, options.debugPrefix, options.debugColor);
    this.debug("state: ", this.state)
  }

  /**
   * Method to load a Javascript library in one of the library directories and with one of the `jsExt` extensions (`.js` or `.mjs` by default).
   * Returns the exports from the library if found or throws an error if not.
   * A `#fragment` on the uri is a {@link dataPath} into the exports.
   * @param uri - base part of filename, with an optional `#fragment`
   * @return the exports from the loaded library; the type parameter `T` lets
   * the caller say what they are
   */
  async library<T = LibraryExports>(uri: string): Promise<T> {
    const [base, fragment] = uri.split('#', 2);
    const dirs = await this.dirs();
    const exts = this.state.exts;
    for (const dir of dirs) {
      for (const ext of exts) {
        const file = dir.file(base + '.' + ext);
        this.debug('looking for module %s as', base, file.path());
        const exists = await file.exists();
        if (exists) {
          const load = await import(file.path());
          this.debug('loaded %s as', file.path());
          return fragment
            ? dataPath<T>(load, fragment)
            : load;
        }
      }
    }
    return fail("Library not found: ", uri);
  }
}

/**
 * Function to create a new Library object
 * @param dir - directory or directories containing Javascript libraries
 * @param [options] - configuration options
 * @return the Library object
 */
export const library = (dir: DirPathSource | PathSource, options?: LibraryOptions) => new Library(dir, options);

export default library;
