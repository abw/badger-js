import { addDebug, DebugFunction } from "./Utils/Debug.js";
import { ColorSpec } from "./Utils/Color.js";
import { Config, ConfigOptions } from "./Config.js";
import { Library, LibraryOptions, LibraryExports } from "./Library.js";
import { Component, ComponentClass, ComponentProps } from "./Component.js";
import { dir as fsDir, Directory, File, PathOptions, PathSource } from "@abw/badger-filesystem";
import { fail, hasValue, splitList } from "@abw/badger-utils";

/**
 * Converts a name, e.g. from snake case to studly caps.
 */
export type CaseConverter = (name: string) => string

export type WorkspaceOptions = {
  /** options for the {@link Config} object, plus the config directory or directories (default: `config`) */
  config?: ConfigOptions & { dir?: PathSource | PathSource[] },
  /** options for the {@link Library} object, plus the library directory or directories (default: `lib library src components`) */
  library?: LibraryOptions & { dir?: PathSource | PathSource[] },
  /** functions to convert component names to config and library file names */
  case?: { config?: CaseConverter, library?: CaseConverter },
  debug?: boolean,
  debugPrefix?: string,
  debugColor?: ColorSpec,
}

export type WorkspaceState = {
  rootDir: Directory,
  configDirs: Directory[],
  config: Config,
  library: Library,
}

/**
 * Configuration for a component, read from its config file.  The optional
 * `component` item names a library and/or export to use instead of the
 * defaults.
 */
export type ComponentConfig = ComponentProps & {
  component?: {
    library?: string,
    export?: string,
  }
}

/**
 * Default configuration options.
 */
const defaults = {
  config: {
    dir: 'config',
  },
  library: {
    dir: 'lib library src components',
  },
  case: {
    // config and/or library case conversion functions
  }
}

/**
 * The Workspace class implements an object which acts as a central repository
 * for your project, providing access to directories, files, configuration files,
 * Javascript libraries and components.
 */
export class Workspace {
  case: { config?: CaseConverter, library?: CaseConverter }
  state: WorkspaceState
  declare debug: DebugFunction

  /**
   * Constructor for Workspace object.
   * @param dir - root directory for the workspace
   * @param [options] - configuration options
   */
  constructor(dir: PathSource, options: WorkspaceOptions = {}) {
    const rootDir = fsDir(dir);
    const cfgDir  = (splitList(options.config?.dir || defaults.config.dir) as PathSource[]).map( dir => rootDir.dir(dir) );
    const cfgOpts = { ...defaults.config, ...(options.config||{}) };
    const config  = new Config(cfgDir, cfgOpts);
    const libDirs = (splitList(options.library?.dir || defaults.library.dir) as PathSource[]).map( dir => rootDir.dir(dir) );
    const libOpts = { ...defaults.library, ...(options.library||{}) };
    const library = new Library(libDirs, libOpts);

    this.case = {
      ...defaults.case,
      ...(options.case||{})
    };

    this.state = {
      rootDir,
      configDirs: cfgDir,
      config,
      library
    }

    addDebug(this, options.debug, options.debugPrefix, options.debugColor);
    this.debug('root dir: ', rootDir.path());
    this.debug('config dir: ', cfgDir.map( d => d.path() ));
    this.debug('libDirs: ', libDirs);
    this.debug('libOpts: ', libOpts);
  }

  /**
   * Fetch a new {@link Directory} object for a sub-directory of the workspace directory.
   * @param [path] - directory path relative to the workspace directory
   * @param [options] - directory configuration options
   * @return a {@link Directory} object, or the workspace directory if no path is specified
   */
  dir(path?: PathSource, options?: PathOptions): Directory {
    this.debug("dir(%s, %o)", path, options);
    return hasValue(path)
      ? this.state.rootDir.dir(path, options)
      : this.state.rootDir;
  }

  /**
   * Fetch a new {@link File} object for a file in the workspace.
   * @param path - file path relative to the workspace directory
   * @param [options] - file configuration options
   * @return a {@link File} object
   */
  file(path: PathSource, options?: PathOptions): File {
    this.debug("file(%s, %o)", path, options);
    return this.state.rootDir.file(path, options)
  }

  /**
   * Read the content of a file in the workspace.
   * @param path - file path relative to the workspace directory
   * @param [options] - file configuration options, e.g. `codec`
   * @return fulfills with the file content; the type parameter `T` lets the
   * caller say what that is
   * @example
   * file('myfile.txt').read().then( text => console.log(text) );
   * @example
   * file('myfile.json', { codec: 'json' }).read().then( data => console.log(data) );
   * @example
   * file('myfile.json').read({ codec: 'json' }).then( data => console.log(data) );
   */
  read<T = unknown>(path: PathSource, options?: PathOptions): Promise<T> {
    this.debug("read(%s, %o)", path, options);
    return this.file(path, options).read<T>();
  }

  /**
   * Writes content to a file.  If a `codec` has been specified then the content will be encoded.
   * @param path - file path relative to the workspace directory
   * @param data - data to write
   * @param [options] - file configuration options, e.g. `codec`
   * @return fulfills with the file object
   * @example
   * file('myfile.txt').write('Hello World');
   * @example
   * file('myfile.json', { codec: 'json' }).write({ message: 'Hello World' });
   * @example
   * file('myfile.json').write({ message: 'Hello World' }, { codec: 'json' });
   */
  write(path: PathSource, data: unknown, options?: PathOptions): Promise<File> {
    this.debug("write(%s, %o, %o)", path, data, options);
    return this.file(path, options).write(data);
  }

  /**
   * Fetch the configuration directory or a directory relative to it.  If
   * there is more than one configuration directory then the first is used.
   * @param [path] - directory path relative to the configuration directory
   * @param [options] - directory configuration options
   * @return a {@link Directory} object
   */
  configDir(path?: PathSource, options?: PathOptions): Directory {
    this.debug("configDir(%s, %o)", path, options);
    const configDir = this.state.configDirs[0];
    return hasValue(path)
      ? configDir.dir(path, options)
      : configDir;
  }

  /**
   * Fetches configuration data from a file in the configuration directory or returns the
   * {@link Config} object itself if no file uri is specified.
   * @param [uri] - file path relative to the configuration directory
   * @param [defaults] - default configuration options if file isn't found
   * @return fulfills to the configuration data read from the file
   * @example
   * workspace.config('myfile').then(
   *   config => console.log("Loaded myfile config: ", config)
   * );
   */
  async config(): Promise<Config>
  async config<T = unknown>(uri: string, defaults?: T): Promise<T>
  async config<T = unknown>(uri?: string, defaults?: T): Promise<T | Config> {
    this.debug("config(%s, %o)", uri, defaults);
    return hasValue(uri)
      ? this.state.config.config<T>(uri, defaults)
      : this.state.config;
  }

  /**
   * Loads a Javscript library from the library directory or returns the
   * {@link Library} object itself if no file uri is specified.
   * @param [uri] - file path relative to the library directory
   * @return fulfills to the exports from the library
   * @example
   * workspace.library('mylib').then(
   *   exports => console.log("Loaded mylib exports: ", exports)
   * );
   */
  async library(): Promise<Library>
  async library<T = LibraryExports>(uri: string): Promise<T>
  async library<T = LibraryExports>(uri?: string): Promise<T | Library> {
    this.debug("library(%s, %o)", uri);
    return hasValue(uri)
      ? this.state.library.library<T>(uri)
      : this.state.library;
  }

  /**
   * Loads a Javscript library from the library directory and instantiates a
   * component.
   * @param uri - component base name, with an optional `#export` name
   * @param [props] - optional configuration properties
   * @return fulfills to a newly instantiated component
   * @example
   * workspace.component('mycomp').then(
   *   component => console.log("Created component: ", component)
   * );
   */
  async component<C extends Component = Component>(uri: string, props?: ComponentProps): Promise<C> {
    const [base, fragment] = uri.split('#', 2);
    const cfgname = this.convertCase('config', base);
    const config  = await this.config<ComponentConfig>(cfgname, {});
    const libname = config.component?.library || this.convertCase('library', base);
    const lib     = await this.library(libname);
    const exp     = fragment || config.component?.export || 'default';
    const compcls = (lib[exp] || fail("No '", exp, "' export from component library: ", uri)) as ComponentClass<C>;
    const comp    = new compcls(this, { ...config, ...props });
    return comp;
  }

  convertCase(type: 'config' | 'library', uri: string): string {
    const fn = this.case[type];
    return fn
      ? fn(uri)
      : uri;
  }
}

export const workspace = (dir: PathSource, options?: WorkspaceOptions) => new Workspace(dir, options);

export default Workspace;
