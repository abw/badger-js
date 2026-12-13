import process from 'node:process'
import { brightGreen, brightRed } from './Color.js';

/**
 * Wraps an async application function.  If it returns a message then it is
 * displayed in green with a tick.  If it throws an error then the error
 * message is displayed in red with a cross (or the whole error if the `DEBUG`
 * environment variable is set).
 * @param app - application function
 * @return function returning a promise which fulfills to `true` on success or `false` on error
 */
export const appStatus = <A extends unknown[]>(app: (...args: A) => unknown) =>
  async function(...args: A): Promise<boolean> {
    try {
      const message = await app(...args);
      if (message) {
        console.log(brightGreen(`✓ ${message}`));
      }
      return true;
    }
    catch (error) {
      console.log(
        process.env.DEBUG
          ? error
          : brightRed(`✗ ${(error as Error | undefined)?.message || error}`)
      )
      return false;
    }
  }

export default appStatus
