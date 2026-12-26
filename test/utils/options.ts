import test from '../helpers/ava-vitest.js'
import process from 'node:process'
import { vi } from 'vitest'
import { options } from '../../src/Badger.js'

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
