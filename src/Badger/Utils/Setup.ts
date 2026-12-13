import process from 'node:process'
import { options, OptionsConfig, OptionSpec, OptionsValues } from './Options.js';
import { cwd, dir, Directory, File } from '@abw/badger-filesystem';
import { extract, fail, hasValue, isBoolean, splitLines, splitList } from '@abw/badger-utils';
import { brightGreen, brightRed } from './Color.js';
import { now } from '@abw/badger-timestamp';
import { quit } from './Exit.js';
import { appStatus } from './AppStatus.js';
import { dotenv, DotenvVars } from './Dotenv.js';

/**
 * An option in a setup file: an {@link OptionSpec} with extra items for
 * saving the value in the environment file.
 */
export type SetupOption = OptionSpec & {
  /** name of the environment variable (default: the upper case name, with any prefix) */
  env_var?: string,
  /** set by runSetup() from env_var or the default name */
  envvar?: string,
  /** prefix for the environment variable, or `false` for none */
  env_prefix?: string | boolean,
  /** don't add a prefix to the environment variable */
  no_prefix?: boolean,
  /** set `false` to not save the value in the data or environment file */
  save?: boolean,
  /** set `false` to not save the value in the environment file */
  save_env?: boolean,
  /** look for one of these programs in the PATH for the default value */
  program?: string | string[],
}

/**
 * The contents of a setup file.
 */
export type SetupFile = OptionsConfig & {
  options: SetupOption[],
}

export type SetupConfig = {
  /** root directory for the project (default: the current working directory) */
  rootDir?: string,
  /** program name (default: the running script) */
  name?: string,
  version?: string,
  description?: string,
  /** setup file to use */
  configFile?: string,
  /** setup files to look for if `configFile` isn't set */
  configFiles?: string[],
  /** file to save the answers in (default: `.env.yaml`) */
  dataFile?: string,
  /** environment file (default: `.env`) */
  envFile?: string,
  /** prefix for environment variable names */
  envPrefix?: string,
  /** file to append to the generated environment file */
  envExtra?: string,
  /** add comments to the environment file (default: `true`) */
  envComments?: boolean,
  /** add section headings to the environment file (default: `true`) */
  envSections?: boolean,
  /** write the data file (default: `true`) */
  writeData?: boolean,
  /** write the environment file (default: `false`) */
  writeEnv?: boolean,
  /** no blank lines in the environment file (default: `false`) */
  compact?: boolean,
  /** script name used in the environment file warning */
  scriptName?: string,
  /** message if setup is cancelled */
  cancelled?: string,
  /** message when setup is done; empty for none */
  allDone?: string,
  /** returns the warning comment at the top of the environment file */
  warning?: (config: SetupConfig) => string,
  /** default values for options */
  values?: Record<string, unknown>,
  /** function called with the setup file contents before it's used */
  preprocess?: (setup: SetupFile) => unknown,
}

type FullSetupConfig = SetupConfig & Required<Pick<SetupConfig,
  'description' | 'configFiles' | 'dataFile' | 'envFile' | 'envComments' |
  'envSections' | 'writeData' | 'writeEnv' | 'compact' | 'scriptName' |
  'cancelled' | 'allDone' | 'warning'
>>

const defaults: FullSetupConfig = {
  description:  'Project setup script.',
  configFiles:  [
    'config/setup.yaml', 'config/setup.json',
    'setup.yaml', 'setup.json',
    '.setup.yaml', '.setup.json'
  ],
  dataFile:     '.env.yaml',
  envFile:      '.env',
  envComments:  true,
  envSections:  true,
  writeData:    true,
  writeEnv:     false,
  compact:      false,
  scriptName:   'scaffolding',
  cancelled:    'Setup cancelled',
  allDone:      'All configuration options have been set',
  warning:      config => `
#=============================================================================
# WARNING: This file is generated automatically when the ${config.scriptName}
# script is run.  Any changes made here may be lost.
#
# Generated: ${now()}
#=============================================================================

`
}

export const setup = appStatus(
  async (config: SetupConfig) => {
    await runSetup(config)
  }
)

export async function runSetup(props: SetupConfig): Promise<OptionsValues> {
  const config: FullSetupConfig = { ...defaults, ...props };
  const rootDir = config.rootDir
    ? dir(config.rootDir)
    : cwd();

  // read the environment file (.env) if it exists
  const envFile = rootDir.file(config.envFile);
  const env: DotenvVars = (await envFile.exists())
    ? await dotenv({ path: envFile.path() })
    : { };

  // read the data file (.env.yaml) if it exists
  const dataFile = rootDir.file(config.dataFile, { codec: 'auto' });
  const data = (await dataFile.exists())
    ? await dataFile.read<Record<string, unknown>>()
    : { };

  // look for a setup file - if it's provided as configFile then it's treated
  // as definitive, otherwise we look for the first of configFiles
  const configFile = config.configFile
    ? rootDir.file(config.configFile, { codec: 'auto' })
    : await findFirstFile(rootDir, config.configFiles);

  // read the setup file
  const setup = await configFile.read<SetupFile>();

  setup.name        ||= config.name
                    ||  process.argv[1]?.replace(rootDir.path() + '/', '');
  setup.version     ||= config.version;
  setup.description ||= config.description;

  // hack to allow setup configuration to be pre-processed by a function
  if (props.preprocess) {
    await props.preprocess(setup)
  }

  // caller may have provided us with some values
  const values: Record<string, unknown> = {
    root: rootDir.path(),
    ...(config.values || { })
  };
  const nonsave: Record<string, boolean> = {
    quiet:    true,
    verbose:  true,
    yes:      true
  }

  // process the options
  for (const option of setup.options) {
    const { name, save } = option;

    // make an index of options we don't want saved in .env or .env.yaml
    if (name && isBoolean(save) && ! save) {
      nonsave[name] = true
    }

    // section headings don't have names
    if (! name) {
      continue;
    }

    // if there's a pattern specified then the type can default to text
    if (option.pattern) {
      option.type ||= 'text';
    }

    // look to see if we've got a value in the environment or data file
    const noPrefix = option.no_prefix || (isBoolean(option.env_prefix) && ! option.env_prefix)
    const prefix = noPrefix
      ? ''
      : (option.env_prefix ?? config.envPrefix ?? '')
    const envVar = option.envvar ??= option.env_var ?? `${prefix}${name.toUpperCase()}`

    if (hasValue(env[envVar])) {
      // set the value from the environment
      option.default = env[envVar];
    }
    else if (hasValue(data[name])) {
      // set the value from the data file
      option.default = data[name];
    }
    else if (hasValue(values[name])) {
      // set the value from the provided values
      option.default = values[name];
    }
    else if (option.program) {
      // look for a program in the path
      option.default = await findProgram(option.program)
      option.pattern ||= '<path>'
    }
  }

  // Read command line arguments or prompt user to enter values
  const answers = await options(setup);
  if (! answers) {
    quit('\n👎 ' + brightRed(config.cancelled));
  }

  // extract the options that shouldn't be preserved
  const { debug, verbose, quiet } = answers;

  if (config.writeData) {
    await dataFile.write(
      extract(
        answers,
        key => ! nonsave[key]
      )
    );
    if (verbose) {
      console.log(brightGreen(`✓ Wrote data file: ${dataFile}`));
    }
  }

  if (config.writeEnv) {
    await envFile.write(
      await envFileText(rootDir, config, setup, answers)
    )
    if (verbose) {
      console.log(brightGreen(`✓ Wrote .env file: ${envFile}`));
    }
  }

  if (debug) {
    console.log('\nGenerated configuration:', answers);
  }
  if (config.allDone && ! quiet) {
    console.log('\n👍 ', brightGreen(config.allDone), '\n');
  }

  return answers;
}

export async function findFirstFile(root: Directory, names: string[] = []): Promise<File> {
  for (const name of names) {
    const file = root.file(name, { codec: 'auto' });
    if (await file.exists()) {
      return file;
    }
  }
  return fail("Can't find a configFile: ", names.join(', '));
}

export async function findProgram(names: string | string[]): Promise<string | undefined> {
  const paths = (process.env.PATH ?? '').split(':').filter(Boolean)
  for (const name of splitList(names) as string[]) {
    for (const path of paths) {
      const file   = dir(path).file(name);
      const exists = await file.exists();
      if (exists) {
        return file.path();
      }
    }
  }
}

async function envFileText(
  rootDir: Directory,
  config: FullSetupConfig,
  setup: SetupFile,
  answers: OptionsValues
): Promise<string> {
  const { compact, envComments, envSections, envPrefix='' } = config;
  const gap = compact ? '' : "\n";
  const output = [
    comment(config.warning(config))
  ];
  const line  = '#' + '-'.repeat(77)
  const line2 = '#' + '='.repeat(77)
  for (const option of setup.options) {
    const { name, envvar, env_var, title, about, save, save_env } = option
    // belt and braces - we remove these above but it's possible this function
    // is being called independently
    if (name && isBoolean(save) && ! save) {
      continue;
    }
    if (isBoolean(save_env) && ! save_env) {
      continue;
    }
    if (title && envSections) {
      output.push(
        `${gap}\n${line}\n${comment(title)}\n${line}`
      )
      continue;
    }
    if (! compact) {
      output.push("");
    }
    if (about && envComments) {
      output.push(`${comment(about)}`)
    }
    if (name) {
      const value = answers[name];
      if (hasValue(value)) {
        const safe = String(value).match(/[#\r\n]/) ? `"${value}"` : value;
        const no_prefix = option.no_prefix || (isBoolean(option.env_prefix) && ! option.env_prefix)
        const prefix = no_prefix
          ? ''
          : (option.env_prefix ?? envPrefix)
        const envName = envvar ?? env_var ?? `${prefix}${name.toUpperCase()}`
        output.push(`${envName}=${safe}`)
      }
      else {
        output.push(comment(`No value for ${envvar || name.toUpperCase()}`))
      }
    }
  }
  if (config.envExtra) {
    const extraFile = rootDir.file(config.envExtra);
    if (! await extraFile.exists()) {
      fail(`Cannot find envExtra file: ${config.envExtra}`);
    }
    if (envSections) {
      output.push(
        "\n",
        line2,
        comment(` Additional configuration copied from ${config.envExtra}`),
        line2,
        "",
      )
    }
    output.push(await extraFile.read<string>())
  }
  return output.join("\n") + "\n";
}

function comment(text: string): string {
  return splitLines(text.trim())
    .map( line => line.match(/^#/) ? line : `# ${line}` )
    .join("\n");
}