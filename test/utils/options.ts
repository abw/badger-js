import test from '../helpers/ava-vitest.js'
import process from 'node:process'
import prompts from 'prompts'
import { vi } from 'vitest'
import { options } from '../../src/Badger.js'
import type { OptionSpec } from '../../src/Badger/Utils/Options.js'

// returns the help that's displayed for some command line arguments
const helpFor = async (...args: string[]) => {
  const argv  = process.argv
  let output  = ''
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(
    text => { output += text; return true }
  )
  const exit  = vi.spyOn(process, 'exit').mockImplementation(
    () => { throw new Error('exit') }
  )
  try {
    process.argv = ['node', 'commands.js', ...args]
    await options({
      name: 'commands.js',
      commands: [
        { name: 'start', about: 'Start a service' },
        { name: 'stop',  about: 'Stop a service', help: 'Stop it.\n\nIt waits first.' },
        { name: 'pause', help: 'Pause it for a while.' },
      ]
    })
  }
  catch (error) {
    if ((error as Error).message !== 'exit') {
      throw error
    }
  }
  finally {
    process.argv = argv
    write.mockRestore()
    exit.mockRestore()
  }
  return output
}

test(
  'the list of commands has the about text',
  async t => {
    const help = await helpFor('--help')
    t.true(/start +Start a service\n/.test(help))
    t.true(/stop +Stop a service\n/.test(help))
    t.false(help.includes('It waits first'))
  }
)

test(
  'the help for a command has the help text instead of about',
  async t => {
    const help = await helpFor('help', 'stop')
    t.true(help.includes('Stop it.\n\nIt waits first.\n'))
    t.false(help.includes('Stop a service'))
  }
)

test(
  'the help for a command defaults to the about text',
  async t => {
    t.true((await helpFor('help', 'start')).includes('Start a service\n'))
  }
)

test(
  'a command can have help without about',
  async t => {
    t.true((await helpFor('help', 'pause')).includes('Pause it for a while.\n'))
    t.true(/pause +Pause it for a while\.\n/.test(await helpFor('--help')))
  }
)

// returns the values of some options for some command line arguments.  The
// answers are those that the user would give, if they were asked.
const valuesFor = async (specs: OptionSpec[], args: string[], answers: unknown[] = [ ]) => {
  const argv  = process.argv
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true)
  try {
    process.argv = ['node', 'options.js', ...args]
    prompts.inject(answers)
    return await options({ yes: true, quiet: true, options: specs })
  }
  finally {
    process.argv = argv
    prompts.override({ })
    // inject() adds to any answers that weren't used, so remove them
    delete (prompts as { _injected?: unknown[] })._injected
    write.mockRestore()
  }
}

test(
  '-y accepts the defaults and leaves out an optional value without one',
  async t => {
    const specs = [
      { name: 'host',  type: 'text', prompt: 'Host?', default: 'localhost' },
      { name: 'key',   type: 'text', prompt: 'Key?' },
      { name: 'local', type: 'text', prompt: 'Local?', default: 'yes', arg: false },
    ]
    // it would get these answers if it asked
    const asked = ['ASKED', 'ASKED', 'ASKED']
    t.deepEqual(
      await valuesFor(specs, ['-y', '-q'], asked),
      { yes: true, quiet: true, host: 'localhost', local: 'yes' }
    )
    t.is((await valuesFor(specs, ['-y', '-q', '--key', 'abc'], asked))?.key, 'abc')
  }
)

test(
  '-y still asks for a required value without a default',
  async t => {
    const specs = [{ name: 'password', type: 'text', prompt: 'Password?', required: true }]
    t.is((await valuesFor(specs, ['-y', '-q'], ['secret']))?.password, 'secret')
  }
)

test(
  'an optional value is asked for without -y',
  async t => {
    const specs = [{ name: 'key', type: 'text', prompt: 'Key?' }]
    t.is((await valuesFor(specs, ['-q'], ['abc']))?.key, 'abc')
  }
)

test(
  'an option without about has its default and handler',
  async t => {
    const specs = [
      { name: 'host', type: 'text', default: 'localhost' },
      { name: 'port', type: 'text', default: 80, handler: (value: string) => Number(value) },
    ]
    t.deepEqual(await valuesFor(specs, [ ]), { host: 'localhost', port: 80 })
    t.is((await valuesFor(specs, ['--port', '81']))?.port, 81)
  }
)
