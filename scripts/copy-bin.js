// Copies the scripts in bin/ to dist/bin/, rewriting the import of the local
// source to the published package name.  Run after `vite build`.
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'

const srcDir  = new URL('../bin/', import.meta.url)
const destDir = new URL('../dist/bin/', import.meta.url)

await mkdir(destDir, { recursive: true })

for (const name of await readdir(srcDir)) {
  const text = await readFile(new URL(name, srcDir), 'utf8')
  await writeFile(
    new URL(name, destDir),
    text.replace('../src/Badger.js', '@abw/badger')
  )
}
