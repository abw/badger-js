import { isArray, isBoolean, isString } from '@abw/badger-utils';
import prompts from 'prompts'

/**
 * Options for {@link prompt}.
 */
export type PromptOptions = {
  /** default value returned if user presses RETURN */
  default?: unknown,
  /** prompt type (see the prompts package), default: `text` */
  type?: prompts.PromptType,
  /** name for the answer (default: `answer`) */
  name?: string,
}

/**
 * Choices for {@link select}: an array of `{ title, value }` objects or an
 * object mapping values to titles.
 */
export type SelectChoices = prompts.Choice[] | Record<string, string>

/**
 * Prompt user to enter a value.
 * @param question - question to prompt user to answer
 * @param [options] - optional options, or a string to use as the default value
 * @return fulfills with response to question or default value
 * @example
 * prompt("What is your name?")
 *   .then( name => console.log(`Hello ${name}`) );
 * @example
 * prompt("What is your name?", { default: 'Mr.Badger' })
 *   .then( name => console.log(`Hello ${name}`) );
 */
export const prompt = async <T = string>(
  question: string,
  options: PromptOptions | string = {}
): Promise<T> => {
  const opts: PromptOptions = isString(options)
    ? { default: options }
    : options;

  const name = opts.name || 'answer';
  const answers = await prompts([
    {
      name,
      type: opts.type || 'text',
      message: question,
      initial: opts.default as prompts.InitialReturnValue,
    },
  ]);
  return answers[name];
}

/**
 * Prompt user to confirm a choice.
 * @param question - question to prompt user to answer
 * @param [options] - optional options, or a boolean to use as the default value
 * @return fulfills with response to question or default value
 * @example
 * confirm("Are you sure?")
 *   .then( yes => console.log('You said "%s"', yes ? 'YES' : 'NO') );
 */
export const confirm = async (
  question: string,
  options: PromptOptions | boolean = {}
): Promise<boolean> => {
  const opts: PromptOptions = isBoolean(options)
    ? { default: options }
    : options;
  return prompt<boolean>(
    question,
    { ...opts, type: 'confirm' });
}

/**
 * Prompt user to select an option.
 * @param message - question to prompt user to answer
 * @param choices - array of title and value or object mapping value to title
 * @param [initial] - index of the initial choice
 * @return fulfills with selected option value
 * @example
 * select("Pick a colour", { red: 'Red', green: 'Green', blue: 'Blue'})
 *   .then( colour => console.log('You chose "%s"', colour) );
 * @example
 * select(
 *   "Pick a colour",
 *   [
 *     { value: 'red':   title: 'Red' },
 *     { value: 'green', title: 'Green' },
 *     { value: 'blue',  title: 'Blue' },
 *   ],
 *   0
 * ).then( colour => console.log('You chose "%s"', colour) );
 */
export const select = async <T = string>(
  message: string,
  choices: SelectChoices,
  initial?: number
): Promise<T> => {
  const choice = await prompts([
    {
      type: 'select',
      name: 'selected',
      message,
      initial,
      choices: isArray(choices)
        ? choices as prompts.Choice[]
        : Object.entries(choices).map(
          ([value, title]) => ({ value, title }),
        )
    }
  ]);
  return choice.selected;
}
