import test from '../helpers/ava-vitest.js'
import prompts from 'prompts'
import process from 'node:process'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runSetup } from '../../src/Badger/Utils/Setup.js'

const setupYaml = `options:
  - name: note
    prompt: Note?
  - name: plain
    prompt: Plain?
`

test(
  'runSetup() quotes .env values containing # or newlines',
  async t => {
    const dir  = await mkdtemp(join(tmpdir(), 'badger-setup-'))
    const argv = process.argv
    try {
      await writeFile(join(dir, 'setup.yaml'), setupYaml)
      process.argv = ['node', join(dir, 'setup.js')]
      prompts.inject(['has # hash', 'simple'])
      await runSetup({
        rootDir:  dir,
        writeEnv: true,
        allDone:  '',
        warning:  () => 'test',
      })
      const env = await readFile(join(dir, '.env'), 'utf8')
      t.true(env.includes('NOTE="has # hash"\n'))
      t.true(env.includes('PLAIN=simple\n'))
    }
    finally {
      process.argv = argv
      await rm(dir, { recursive: true, force: true })
    }
  }
)
