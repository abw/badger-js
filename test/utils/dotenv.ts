import test from '../helpers/ava-vitest.js'
import { dotenv, dotenvQuote, findDotenv, parseDotenv } from '../../src/Badger/Utils/Dotenv.js'
import { bin } from '@abw/badger-filesystem'
import process from 'node:process'

const envDir = bin(import.meta.url).dir('dotenv')
const subDir = envDir.dir('sub')

// remove any variables the tests add to process.env
const cleanEnv = () => Object.keys(process.env)
  .filter( key => key.startsWith('BADGER_TEST_') )
  .forEach( key => delete process.env[key] )

//-----------------------------------------------------------------------------
// parseDotenv()
//-----------------------------------------------------------------------------
test(
  'parseDotenv() simple values',
  t => t.deepEqual(
    parseDotenv('A=1\nB = two words  \n'),
    { A: '1', B: 'two words' }
  )
);
test(
  'parseDotenv() ignores comments and blank lines',
  t => t.deepEqual(
    parseDotenv('# a comment\n\nA=1 # trailing comment\n  # indented comment\nB=2'),
    { A: '1', B: '2' }
  )
);
test(
  'parseDotenv() unquoted value stops at #',
  t => t.deepEqual(parseDotenv('A=val#hash'), { A: 'val' })
);
test(
  'parseDotenv() quoted values',
  t => t.deepEqual(
    parseDotenv(`A="double"\nB='single'\nC=\`backtick\`\nD="has # hash"`),
    { A: 'double', B: 'single', C: 'backtick', D: 'has # hash' }
  )
);
test(
  'parseDotenv() expands \\n and \\r in double quotes only',
  t => t.deepEqual(
    parseDotenv(`A="one\\ntwo\\rthree"\nB='one\\ntwo'\nC=one\\ntwo`),
    { A: 'one\ntwo\rthree', B: 'one\\ntwo', C: 'one\\ntwo' }
  )
);
test(
  'parseDotenv() multi-line quoted value',
  t => t.deepEqual(
    parseDotenv('A="one\ntwo"\nB=3'),
    { A: 'one\ntwo', B: '3' }
  )
);
test(
  'parseDotenv() empty value',
  t => t.deepEqual(parseDotenv('A=\nB=2'), { A: '', B: '2' })
);
test(
  'parseDotenv() export prefix',
  t => t.deepEqual(parseDotenv('export A=1'), { A: '1' })
);
test(
  'parseDotenv() colon separator',
  t => t.deepEqual(parseDotenv('A: one\nB: two'), { A: 'one', B: 'two' })
);
test(
  'parseDotenv() keys with dots and dashes',
  t => t.deepEqual(parseDotenv('a.b=1\nc-d=2'), { 'a.b': '1', 'c-d': '2' })
);
test(
  'parseDotenv() CRLF line endings',
  t => t.deepEqual(parseDotenv('A=1\r\nB=2\r\n'), { A: '1', B: '2' })
);
test(
  'parseDotenv() Buffer',
  t => t.deepEqual(parseDotenv(Buffer.from('A=1')), { A: '1' })
);
test(
  'parseDotenv() later values override earlier ones',
  t => t.deepEqual(parseDotenv('A=1\nA=2'), { A: '2' })
);
test(
  'parseDotenv() empty text',
  t => t.deepEqual(parseDotenv(''), { })
);

//-----------------------------------------------------------------------------
// findDotenv()
//-----------------------------------------------------------------------------
test(
  'findDotenv() in a directory',
  async t => t.is(
    await findDotenv({ dirs: [envDir], walkup: false }),
    envDir.file('.env').path()
  )
);
test(
  'findDotenv() with a directory path string',
  async t => t.is(
    await findDotenv({ dirs: [envDir.path()], walkup: false }),
    envDir.file('.env').path()
  )
);
test(
  'findDotenv() walks up to a parent directory',
  async t => t.is(
    await findDotenv({ dirs: [subDir] }),
    envDir.file('.env').path()
  )
);
test(
  'findDotenv() checks each directory in turn',
  async t => t.is(
    await findDotenv({ dirs: [subDir, envDir], walkup: false }),
    envDir.file('.env').path()
  )
);
test(
  'findDotenv() with a filename',
  async t => t.is(
    await findDotenv({ dirs: [subDir], filename: 'other.env', walkup: false }),
    subDir.file('other.env').path()
  )
);
test(
  'findDotenv() not found without walkup',
  async t => {
    const error = await t.throwsAsync(
      () => findDotenv({ dirs: [subDir], walkup: false })
    )
    t.is(error.message, `Cannot locate .env file in ${subDir.path()}`)
  }
);
test(
  'findDotenv() not found with walkup',
  async t => {
    const error = await t.throwsAsync(
      () => findDotenv({ dirs: [subDir], filename: '.badger-test-missing' })
    )
    t.is(
      error.message,
      `Cannot locate .badger-test-missing file in or any parent directory of ${subDir.path()}`
    )
  }
);
test.serial(
  'findDotenv() without a script path (e.g. node -e)',
  async t => {
    const argv = process.argv
    process.argv = argv.slice(0, 1)
    try {
      const error = await t.throwsAsync(
        () => findDotenv({ filename: '.badger-test-missing', walkup: false })
      )
      t.is(error.message, `Cannot locate .badger-test-missing file in ${process.cwd()}`)
    }
    finally {
      process.argv = argv
    }
  }
);

//-----------------------------------------------------------------------------
// dotenv()
//-----------------------------------------------------------------------------
test.serial(
  'dotenv() loads variables and adds them to process.env',
  async t => {
    cleanEnv()
    const env = await dotenv({ dirs: [envDir], walkup: false })
    t.deepEqual(env, { BADGER_TEST_NAME: 'Badger', BADGER_TEST_MESSAGE: 'Hello World' })
    t.is(process.env.BADGER_TEST_NAME, 'Badger')
    t.is(process.env.BADGER_TEST_MESSAGE, 'Hello World')
    cleanEnv()
  }
);
test.serial(
  'dotenv() with addToProcessEnv: false',
  async t => {
    cleanEnv()
    const env = await dotenv({ dirs: [envDir], walkup: false, addToProcessEnv: false })
    t.is(env.BADGER_TEST_NAME, 'Badger')
    t.is(process.env.BADGER_TEST_NAME, undefined)
  }
);
test.serial(
  'dotenv() keeps existing process.env variables by default',
  async t => {
    cleanEnv()
    process.env.BADGER_TEST_NAME = 'Ferret'
    const env = await dotenv({ dirs: [envDir], walkup: false })
    t.is(env.BADGER_TEST_NAME, 'Badger')
    t.is(process.env.BADGER_TEST_NAME, 'Ferret')
    t.is(process.env.BADGER_TEST_MESSAGE, 'Hello World')
    cleanEnv()
  }
);
test.serial(
  'dotenv() with overwrite: true replaces existing process.env variables',
  async t => {
    cleanEnv()
    process.env.BADGER_TEST_NAME = 'Ferret'
    const env = await dotenv({ dirs: [envDir], walkup: false, overwrite: true })
    t.is(env.BADGER_TEST_NAME, 'Badger')
    t.is(process.env.BADGER_TEST_NAME, 'Badger')
    cleanEnv()
  }
);
test.serial(
  'dotenv() keeps variables set to an empty string by default',
  async t => {
    cleanEnv()
    process.env.BADGER_TEST_NAME = ''
    await dotenv({ dirs: [envDir], walkup: false })
    t.is(process.env.BADGER_TEST_NAME, '')
    cleanEnv()
  }
);
test.serial(
  'dotenv() with a path',
  async t => {
    const env = await dotenv({ path: subDir.file('other.env').path(), addToProcessEnv: false })
    t.deepEqual(env, { BADGER_TEST_OTHER: 'other' })
  }
);
test.serial(
  'dotenv() with a filename',
  async t => {
    const env = await dotenv({ dirs: [envDir], filename: '.env.local', addToProcessEnv: false })
    t.deepEqual(env, { BADGER_TEST_LOCAL: 'local' })
  }
);
test.serial(
  'dotenv() walks up by default',
  async t => {
    const env = await dotenv({ dirs: [subDir], addToProcessEnv: false })
    t.is(env.BADGER_TEST_NAME, 'Badger')
  }
);
test.serial(
  'dotenv() passes walkup: false to findDotenv()',
  async t => {
    const error = await t.throwsAsync(
      () => dotenv({ dirs: [subDir], walkup: false, addToProcessEnv: false })
    )
    t.is(error.message, `Cannot locate .env file in ${subDir.path()}`)
  }
);
test.serial(
  'dotenv() with a missing path',
  async t => {
    const path = envDir.file('missing.env').path()
    const error = await t.throwsAsync(
      () => dotenv({ path })
    )
    t.is(error.message, `Specified environment file does not exist: ${path}`)
  }
);

//-----------------------------------------------------------------------------
// dotenvQuote()
//-----------------------------------------------------------------------------
test(
  'dotenvQuote() only quotes a value that needs it',
  t => {
    t.is(dotenvQuote('simple'), 'simple')
    t.is(dotenvQuote('two words'), 'two words')
    t.is(dotenvQuote(`it's "ok"`), `it's "ok"`)
    t.is(dotenvQuote(3306), '3306')
    t.is(dotenvQuote('has # hash'), '"has # hash"')
  }
)
test(
  'dotenvQuote() values are the same when they are parsed',
  t => {
    const values = [
      'a#b"c', `a#b'c`, `a#b"c'd`, 'a#b\\nc', ' spaces ', '"quoted"', `'`, 'two\nlines', 'a=b==', '$x#', 'end#\\'
    ]
    for (const value of values) {
      t.is(parseDotenv(`A=${dotenvQuote(value)}\nB=2\n`).A, value)
      t.is(parseDotenv(`A=${dotenvQuote(value)}\nB=2\n`).B, '2')
    }
  }
)
test(
  'dotenvQuote() fails if every kind of quote is in the value',
  t => {
    t.throws(() => dotenvQuote('#\'"`'))
  }
)
