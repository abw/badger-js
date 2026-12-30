import process from 'node:process';
import prompter from 'prompts'
import { Command } from 'commander';
import { color, ColorSpec } from './Color.js';
import { fail, hasValue, splitList } from '@abw/badger-utils';

/**
 * Colours and spacing used for sections and answers.
 */
export type OptionsStyle = {
  titleColor?: ColorSpec,
  underlineColor?: ColorSpec,
  infoColor?: ColorSpec,
  tickColor?: ColorSpec,
  questionColor?: ColorSpec,
  answerColor?: ColorSpec,
  /** add blank lines around sections (default: `true`) */
  newlines?: boolean,
}

/**
 * A command line option, or a section heading if it has a `title` or `info`
 * and no `name`.  Any other properties are passed on to the prompts package.
 */
export type OptionSpec = OptionsStyle & {
  /** long option name, e.g. `database` for `--database` */
  name?: string,
  /** short option, e.g. `d` for `-d` */
  short?: string,
  /** description for the help */
  about?: string,
  /** prompt type (see the prompts package), default `text` */
  type?: string,
  /** argument pattern for the help, e.g. `<path>` (defaults to `<type>`) */
  pattern?: string,
  /** default value */
  default?: unknown,
  /** commander argument handler */
  handler?: (value: string, previous: unknown) => unknown,
  /** set `false` if there is no command line argument for the option */
  arg?: boolean,
  /** question to prompt the user with; no prompt if omitted */
  prompt?: string,
  /** the user must enter a value */
  required?: boolean,
  /** validation function: return `true` or an error message */
  validate?: (value: unknown) => boolean | string | Promise<boolean | string>,
  /** choices for a `select` */
  choices?: prompter.Choice[],
  /** section title */
  title?: string,
  /** section information */
  info?: string,
  [key: string]: unknown,
}

/**
 * A command: e.g. `start` in `script.js start <service>`.
 */
export type CommandSpec = {
  name: string,
  /** short description for the list of commands */
  about?: string,
  /** longer description for the command's own help (defaults to `about`) */
  help?: string,
  type?: string,
  pattern?: string,
  /** named arguments, as an Array or whitespace/comma delimited string */
  arguments?: string | string[],
}

export type OptionsConfig = {
  /** program name for the help */
  name?: string,
  /** program version: adds `-V` / `--version` */
  version?: string,
  /** program description for the help */
  description?: string,
  /** add `-y` / `--yes` to accept default answers */
  yes?: boolean,
  /** add `-v` / `--verbose` */
  verbose?: boolean,
  /** add `-q` / `--quiet` */
  quiet?: boolean,
  /** colour for verbose messages */
  verboseColor?: ColorSpec,
  /** message when a required value is missing */
  invalid?: string,
  options?: OptionSpec[],
  commands?: CommandSpec[],
}

/**
 * The values from the command line, answers and commands.
 */
export type OptionsValues = Record<string, unknown>

export const defaults = {
  verboseColor:     'magenta',
  titleColor:       'bright yellow',
  underlineColor:   'dark yellow',
  infoColor:        'cyan',
  tickColor:        'green',
  questionColor:    'bright white',
  answerColor:      'bright green',
  sectionNewlines:  true
};

export const options = async (config: OptionsConfig): Promise<OptionsValues | undefined> => {
  const vcol = color(config.verboseColor || defaults.verboseColor);
  const command = new Command;

  // set command name, description and version
  if (config.name) {
    command.name(config.name);
  }
  if (config.description) {
    command.description(config.description);
  }
  if (config.version) {
    command.version(config.version);
  }

  // define the -y / -yes and -v / --verbose options
  if (config.yes) {
    command.option('-y, --yes', 'Accept default answers')
  }
  if (config.verbose) {
    command.option('-v, --verbose', 'Verbose output')
  }
  if (config.quiet) {
    command.option('-q, --quiet', 'Quiet output')
  }

  // add in other command line options
  config.options
    ?.filter(
      option => {
        if (hasValue(option.arg) && ! option.arg) {
          // allow arg: false to indicate no command line argument
          return false;
        }
        if (option.title) {
          // section break
          return;
        }
        return hasValue(option.name);
      }
    )
    .forEach(
      option => {
        const name    = option.name;
        const about   = option.about;
        const deflt   = option.default;
        const handler = option.handler;
        const short   = option.short;
        const type    = option.type;
        const pattern = option.pattern || (hasValue(type) ? `<${type}>` : undefined);
        let string    = `--${name}`;
        const args: unknown[] = [];
        if (hasValue(short)) {
          string = `-${short}, ${string}`;
        }
        if (hasValue(pattern)) {
          string = `${string} ${pattern}`;
        }
        args.push(string);
        // arguments are positional, so there must always be a description or the
        // handler or default would be used for it
        args.push(about ?? '');
        if (hasValue(handler)) {
          args.push(handler);
        }
        if (hasValue(deflt)) {
          args.push(deflt);
        }
        (command.option as (...args: unknown[]) => Command)(...args)
      }
    )

  const commands: OptionsValues = { };

  config.commands?.forEach(
    option => {
      const name    = option.name;
      const about   = option.about;
      const help    = option.help;
      const type    = option.type;
      const pattern = option.pattern || (hasValue(type) ? `<${type}>` : undefined);
      const args: string[] = [];
      const string  = name;
      const cmd     = command.command(string)
      if (hasValue(pattern)) {
        cmd.argument(pattern);
      }
      if (hasValue(about)) {
        cmd.summary(about);
      }
      if (hasValue(help) || hasValue(about)) {
        cmd.description((help ?? about) as string);
      }
      if (hasValue(option.arguments)) {
        (splitList(option.arguments) as string[]).forEach(
          argument => {
            args.push(matchArgName(argument));
            cmd.argument(argument)
          }
        )
      }
      cmd.action(
        (...values: unknown[]) => {
          commands[name] = args.length
            ? args.reduce(
              (opts, arg) => {
                opts[arg] = values.shift()
                return opts;
              },
              { } as Record<string, unknown>
            )
            : values[0]
        }
      )
    }
  )

  // parse the command line arguments
  command.parse();
  const cmdline = command.opts();

  // if the -y / --yes option has been specified then accept all
  // default answers automatically
  const yes     = config.yes && cmdline.yes;
  const verbose = config.verbose && cmdline.verbose;
  const quiet   = config.quiet && cmdline.quiet;

  if (yes) {
    if (verbose && ! quiet) {
      process.stdout.write(vcol('Accepting default answers (-y option is set)\n'))
    }
    // an option without a command line argument can have a default too
    const defaults = Object.fromEntries(
      (config.options ?? [ ])
        .filter( option => option.arg === false && hasValue(option.default) )
        .map( option => [option.name, option.default] )
    )
    prompter.override({ ...defaults, ...cmdline });
  }

  // build up the list of prompts for interactive questions
  const prompts: prompter.PromptObject[] = [ ];
  config.options?.forEach(
    option => {
      const type     = option.type || 'text';
      const name     = option.name as string;
      const prompt   = option.prompt;
      const noArg    = hasValue(option.arg) && ! option.arg;
      const validate = option.validate ||
        (option.required
          ? (value: unknown) => (hasValue(value) && String(value).length)
              ? true
              : (config.invalid || `You must enter a value for ${name}`)
          : undefined
        )

      // special process for initial
      // - use cmdline[name]
      // - or if noArg, use option.default
      // - if a select list and not a number, find the index
      let initial = noArg ? option.default : cmdline[name];
      if (type === 'select' && hasValue(initial)) {
        if (! Number.isInteger(initial)) {
          // console.log('looking up select option for [%s]', initial);
          const index = option.choices?.findIndex( i => i.value === initial );
          initial = (index === undefined || index >= 0)
            ? index
            : 0;
        }
      }

      // there's no default answer to accept for an optional value, so leave it out,
      // but we still have to ask for a required one
      if (hasValue(prompt) && yes && ! hasValue(initial) && ! option.required) {
        return;
      }

      if (hasValue(prompt)) {
        prompts.push(
          {
            ...option,
            type: (
              hasValue(initial)
                ? () => {
                    yes && (quiet || answer({ question: prompt, answer: initial }));
                    return type;
                  }
                : type
            ),
            name,
            message: prompt,
            initial: initial,
            validate: validate,
          } as prompter.PromptObject,
        )
      }
      else if (option.title || option.info) {
        prompts.push(
          {
            type: () => {
              quiet || section(option);
              return false;
            }
          } as unknown as prompter.PromptObject
        );
      }
    }
  );

  // prompt the user to answer/confirm questions
  let cancelled = false;
  const answers = await prompter(
    prompts,
    {
      onCancel: () => {
        cancelled = true;
        return false;
      }
    }
  );

  return cancelled
    ? undefined
    : {
        ...cmdline, ...answers, ...commands
      }
}

function matchArgName(argument: string): string {
  const match = argument.match(/(\w+)/);
  if (! match) {
    return fail("Can't parse argument name: ", argument);
  }
  return match[1];
}

export const section = (option: OptionsStyle & { title?: string, info?: string }) => {
  const title = option.title;
  const tcol  = color(option.titleColor || defaults.titleColor);
  const ucol  = color(option.underlineColor || defaults.underlineColor);
  const icol  = color(option.infoColor || defaults.infoColor);
  const nl    = (hasValue(option.newlines) ? option.newlines : defaults.sectionNewlines) ? "\n" : "";

  if (title) {
    const uline = '-'.repeat(title.length);
    process.stdout.write(nl + tcol(title) + "\n" + ucol(uline) + "\n" + nl);
  }

  if (option.info) {
    process.stdout.write(icol(option.info) + "\n" + nl);
  }
}

export const answer = (option: OptionsStyle & { question: string, answer: unknown }) => {
  const tcol  = color(option.tickColor || defaults.tickColor);
  const qcol  = color(option.questionColor || defaults.questionColor);
  const acol  = color(option.answerColor || defaults.answerColor);
  process.stdout.write(tcol("✔ ") + qcol(option.question) + " " + acol(option.answer) + "\n");
}
