import { DirPath, DirPathSource, DirPathState, File, PathOptions, PathSource } from '@abw/badger-filesystem';
import { addDebug, DebugFunction } from './Utils/Debug.js';
import { ColorSpec } from './Utils/Color.js';
import { dataPath } from './Utils/DataPath.js';
import { fail, splitList } from '@abw/badger-utils';

/**
 * Options for a {@link Config} object.
 */
export type ConfigOptions = {
  /** Array or comma/whitespace delimited string of codec names (default: `yaml json`) */
  codec?: string | string[],
  /** Array or comma/whitespace delimited string of Javascript file extensions (default: `js mjs`) */
  jsExt?: string | string[],
  debug?: boolean,
  debugPrefix?: string,
  debugColor?: ColorSpec,
}

export type ConfigState = DirPathState & {
  codec: string[],
  jsExt: string[],
}

/**
 * Default configuration options.
 */
const defaults = {
  codec: ['yaml', 'json'],
  jsExt: ['js', 'mjs'],
};

/**
 * The Config class implements an object which can load configuration
 * files from a configuration directory.  Files can be Javascript files
 * (with `.js` or `.mjs` extensions by default) or data files using any
 * of the standard codecs (`.yaml` or `.json` by default).
 */
export class Config extends DirPath {
  declare state: ConfigState
  declare debug: DebugFunction

  /**
   * Constructor for Config object.
   * @param dir - one or more directories that contain configuration files
   * @param [options] - configuration options
   */
  constructor(dir: DirPathSource | PathSource, options: ConfigOptions = {}) {
    super(dir as DirPathSource);
    const params = { ...defaults, ...options };
    this.state.codec = splitList(params.codec) as string[];
    this.state.jsExt = splitList(params.jsExt) as string[];
    addDebug(this, options.debug, options.debugPrefix, options.debugColor);
  }

  /**
   * Internal method to locate the first config file with one of a number of file extensions.
   * @param uri - base part of filename
   * @param exts - array of possible extensions
   * @param [makeOptions] - optional function to generate options for a {@link File} object
   * @return the {@link File} object if it exists or `undefined` if not
   */
  async firstFileWithExt(
    uri: string,
    exts: string[],
    makeOptions: (uri: string, ext: string) => PathOptions | undefined = () => undefined
  ): Promise<File | undefined> {
    const dirs = await this.dirs();

    for (const dir of dirs) {
      for (const ext of exts) {
        const path = uri + '.' + ext;
        const file = dir.file(path, makeOptions(uri, ext));
        this.debug('looking for config file: ', file.path());
        if (await file.exists()) {
          this.debug('config file exists: ', file.path());
          return file;
        }
      }
    }
    return undefined;
  }

  /**
   * Internal method to locate a Javascript configuration file with one of the `jsExt` extensions (`.js` or `.mjs` by default)
   * @param uri - base part of filename
   * @return the {@link File} object if it exists or `undefined` if not
   */
  async jsFile(uri: string): Promise<File | undefined> {
    return await this.firstFileWithExt(uri, this.state.jsExt);
  }

  /**
   * Internal method to locate a configuration file with one of the `codec` extensions (`.yaml` or `.json` by default)
   * @param uri - base part of filename
   * @return the {@link File} object if it exists or `undefined` if not
   */
  async file(uri: string): Promise<File | undefined> {
    return await this.firstFileWithExt(uri, this.state.codec, (uri, codec) => ({ codec }));
  }

  /**
   * Method to fetch configuration data from a file.  The file can be a Javascript file, which
   * returns the module's exports, or a YAML (`.yaml`) or JSON (`.json`) file.
   * If the file isn't found then the method returns the `defaults` data if provided, or throws an
   * error if not.  A `#fragment` on the uri is a {@link dataPath} into the data.
   * @param uri - base part of filename, with an optional `#fragment`
   * @param [defaults] - default configuration options to be used if a file isn't found
   * @return the configuration data loaded from the file; the type parameter `T`
   * lets the caller say what that is
   */
  async config<T = unknown>(uri: string, defaults?: T): Promise<T> {
    const [base, fragment] = uri.split('#', 2);
    let jsFile, file, data;

    // first look for a JS file, e.g. <uri>.js, <uri>.mjs
    if ((jsFile = await this.jsFile(base))) {
      data = await import(jsFile.path());
    }
    // then for a config file with a codec extension, e.g. <uri>.yaml, <uri>.yaml
    else if ((file = await this.file(base))) {
      data = await file.read();
    }
    // failing that use any default value
    else if (defaults) {
      data = defaults;
    }
    // anything else is a big pile of fail
    else {
      return fail("No configuration file for " + base);
    }
    // resolve any data path in a #fragment
    return fragment
      ? dataPath<T>(data, fragment)
      : data as T;
  }
}

/**
 * Function to create a new Config object
 * @param dir - directory or directories containing configuration files
 * @param [options] - configuration options
 * @return the Config object
 */
export const config = (dir: DirPathSource | PathSource, options?: ConfigOptions) => new Config(dir, options)

export default Config
