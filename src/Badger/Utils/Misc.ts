import process from "node:process"

/**
 * Returns an array of the `process.argv` array from offset 2 onwards,
 * i.e. removing the node path and script name.
 * @param argv - list of arguments, defaults to `process.argv`
 * @return array of arguments excluding the first two
 */
export function args(argv: string[] = process.argv): string[] {
  return argv.slice(2);
}
