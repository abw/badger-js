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

const valuesYaml = `options:
  - title: Questions
  - name: domain
    prompt: Domain?
  - title: Settings
  - name: node_env
    about: What to run as
    value: production
  - name: url
  - name: api_url
  - name: missing
  - title: Private
  - name: secret
    default: hidden
    save_env: false
`

test(
  'runSetup() writes the options with a value without asking for them',
  async t => {
    const dir  = await mkdtemp(join(tmpdir(), 'badger-setup-'))
    const argv = process.argv
    const log  = process.stdout.write
    let output = ''
    try {
      await writeFile(join(dir, 'setup.yaml'), valuesYaml)
      // the values replace any that are there already
      await writeFile(join(dir, '.env'), 'NODE_ENV=old\nURL=old\n')
      process.argv = ['node', join(dir, 'setup.js')]
      prompts.inject(['example.com'])
      process.stdout.write = (text: string | Uint8Array) => { output += text; return true }
      const answers = await runSetup({
        rootDir:  dir,
        writeEnv: true,
        allDone:  '',
        warning:  () => 'test',
        preprocess: ({ options }) => {
          for (const option of options) {
            if (option.name === 'url') {
              option.value = ({ domain }: Record<string, unknown>) => `https://${domain}`
            }
            if (option.name === 'api_url') {
              option.value = async ({ url }: Record<string, unknown>) => `${url}/api`
            }
            if (option.name === 'missing') {
              option.value = undefined
            }
          }
        }
      })
      process.stdout.write = log
      const env = await readFile(join(dir, '.env'), 'utf8')
      t.true(env.includes('DOMAIN=example.com\n'))
      t.true(env.includes('# Settings\n'))
      t.true(env.includes('# What to run as\nNODE_ENV=production\n'))
      t.true(env.includes('\nURL=https://example.com\n'))
      t.true(env.includes('API_URL=https://example.com/api\n'))
      t.true(env.includes('# No value for MISSING\n'))
      t.is(answers.api_url, 'https://example.com/api')
      // there's no heading for a section with nothing in the file
      t.false(env.includes('SECRET'))
      t.false(env.includes('Private'))
      // they're not saved as answers
      const data = await readFile(join(dir, '.env.yaml'), 'utf8')
      t.true(data.includes('domain: example.com\n'))
      t.true(data.includes('secret: hidden\n'))
      t.false(data.includes('production'))
      t.false(data.includes('url'))
      // and there's no heading for a section with nothing to ask
      t.true(output.includes('Questions'))
      t.false(output.includes('Settings'))
    }
    finally {
      process.stdout.write = log
      process.argv = argv
      await rm(dir, { recursive: true, force: true })
    }
  }
)
