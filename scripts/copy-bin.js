// Copies the scripts in bin/ to dist/bin/.  Run after `vite build`.
// The scripts import '@abw/badger', which resolves to the package itself.
import { cp } from 'node:fs/promises'

await cp(
  new URL('../bin/', import.meta.url),
  new URL('../dist/bin/', import.meta.url),
  { recursive: true }
)
