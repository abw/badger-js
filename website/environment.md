---
outline: deep
---
# Environment Files

The `dotenv()` function loads environment variables from a `.env` file.
It's a modern, async, ESM-only replacement for the
[dotenv](https://www.npmjs.com/package/dotenv) module, with a few extra
features:

* it looks for the `.env` file in the directory of the script you're
  running and in the current working directory
* it walks up through the parent directories of those to find it
* it returns the variables it loaded as an object
* adding them to `process.env` can be disabled

## dotenv()

Call `dotenv()` near the start of your script.  It returns a promise which
fulfills with an object containing the variables defined in the `.env` file.
They are also added to `process.env`.

```js
import { dotenv } from '@abw/badger'

const env = await dotenv()

console.log(env.DB_NAME)
console.log(process.env.DB_NAME)
```

Environment variables that are already set keep their values, so you can
set them on the command line to override the values in the `.env` file.
Set the [`overwrite`](#options) option to `true` to replace them with the
values from the `.env` file instead.

```sh
$ DB_NAME=test node my-script.js
```

It looks for the `.env` file in these places, using the first that it finds:

1. the directory of the script you're running (`process.argv[1]`)
2. the current working directory
3. the parent directories of those, working up to the root directory

If there's no script, e.g. when using `node -e` or the Node.js REPL, then it
starts with the current working directory.

If it can't find a `.env` file then the promise is rejected with an error.

### Options

The function accepts an object of configuration options.

|Option|Description|Default|
|-|-|-|
|path|The path to the `.env` file. If set then no search is made.||
|filename|The name of the file to look for|`.env`|
|dirs|An array of directories to look in, as paths or [`Directory`](filesystem) objects|The script directory and the current working directory|
|walkup|Look in the parent directories too|`true`|
|addToProcessEnv|Add the variables to `process.env`|`true`|
|overwrite|Replace variables that are already set in `process.env`|`false`|
|debug|Print messages showing what it's doing|`false`|

For example, to load a specific file:

```js
const env = await dotenv({ path: '/path/to/my/.env' })
```

To look for a file with a different name:

```js
const env = await dotenv({ filename: '.env.local' })
```

To look only in some specific directories, and not their parents:

```js
const env = await dotenv({
  dirs:   ['/dir/one', '/dir/two'],
  walkup: false
})
```

To load the variables without changing `process.env`:

```js
const env = await dotenv({ addToProcessEnv: false })
```

To replace any environment variables that are already set with the values
from the `.env` file:

```js
const env = await dotenv({ overwrite: true })
```

The object returned always contains the values read from the `.env` file,
whether or not they were added to `process.env`.

## File Format

The `.env` file contains one `NAME=value` definition on each line.  For
example:

```sh
# Database settings
DB_NAME=badger
DB_USER=brian
DB_PASS="secret # with a hash"
export DB_HOST=localhost
MESSAGE="Hello\nWorld"
```

* Blank lines and comments starting with `#` are ignored.
* Spaces around the `=` and around the value are removed.
* A colon can be used in place of `=`, e.g. `NAME: value`.
* Lines can start with `export`, so the file can also be used by a shell.
* Values can be quoted with double quotes, single quotes or backticks.
  The quotes are removed.
* An unquoted value ends at a `#`, which starts a comment.  Quote the value
  if it contains a `#`.
* `\n` and `\r` in double quoted values are expanded to newline and carriage
  return characters.  They're left as they are in other values.
* Quoted values can span several lines.
* If a name is defined more than once then the last value is used.

The [project setup](setup) functions can be used to generate a `.env` file
by prompting the user to enter values.

## findDotenv()

The `findDotenv()` function is used by `dotenv()` to locate the `.env`
file.  It accepts the `filename`, `dirs` and `walkup` options and returns
a promise which fulfills with the path of the file.

```js
import { findDotenv } from '@abw/badger'

const path = await findDotenv()
```

## parseDotenv()

The `parseDotenv()` function is used by `dotenv()` to parse the text of a
`.env` file, and returns an object containing the variables defined.  It
accepts a string or a `Buffer`.

```js
import { parseDotenv } from '@abw/badger'

const env = parseDotenv('NAME=Badger\nMESSAGE="Hello World"')
// { NAME: 'Badger', MESSAGE: 'Hello World' }
```
