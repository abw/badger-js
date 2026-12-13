import { joinListOr, splitList, hasValue, fail } from "@abw/badger-utils";

/**
 * An object of named parameters.
 */
export type Params = Record<string, unknown>

/**
 * Parameter names: an Array or whitespace/comma delimited string.
 */
export type ParamNames = string | string[]

/**
 * Assert that a parameter object contains an item with a defined/non-null value
 * @param params - parameters object
 * @param name - parameter that must be included
 * @return the parameter value
 * @throws {Error} if the parameter is not defined or null
 * @example
 * const foo = requiredParam({ foo: 10 }, 'foo');
 */
export function requiredParam<T = unknown>(params: Params = {}, name: string): T {
  const value = params[name];
  if (hasValue(value)) {
    return value as T;
  }
  else {
    return fail("Missing value for required parameter: ", name);
  }
}

/**
 * Assert that a parameter object contains all specified item with a defined/non-null value
 * @param params - parameters object
 * @param names - parameters that must be included, as an Array or whitespace/comma delimited string (see {@link splitList})
 * @return the parameter values
 * @throws {Error} if any parameter is not defined or null
 * @example
 * const [foo, bar] = requiredParams({ foo: 10, bar: 20 }, 'foo bar');
 */
export function requiredParams(params: Params = {}, names: ParamNames): unknown[] {
  return (splitList(names) as string[]).map( name => requiredParam(params, name) );
}

/**
 * An alias for {@link requiredParams} for people who don't like typing long names (and for symmetry with {@link anyParams}))
 */
export const allParams=requiredParams;

/**
 * Assert that a parameter object contains any of the specified items with a defined/non-null value
 * @param params - parameters object
 * @param names - parameters of which at least one must be included, as an Array or whitespace/comma delimited string (see {@link splitList})
 * @return the parameter values
 * @throws {Error} if any parameter is not defined or null
 * @example
 * const [foo, bar] = anyParams({ foo: 10, wiz: 99 }, 'foo bar');
 */
export function anyParams(params: Params, names: ParamNames): unknown[] {
  let found = false;
  const nlist  = splitList(names) as string[];
  const values = nlist.map(
    name => {
      const value = params[name];
      if (hasValue(value)) {
        found = true;
      }
      return value;
    }
  );
  return found
    ? values
    : fail("Missing value for one of: ", joinListOr(nlist));
}
