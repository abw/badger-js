import { defineConfig } from 'vite'
import dts from 'vite-plugin-dts'
import pkg from './package.json' with { type: 'json' }

// Everything in dependencies, plus node built-ins, stays external.
const external = [
  ...Object.keys(pkg.dependencies),
  /^node:/,
]

export default defineConfig({
  plugins: [
    dts({
      include: ['src'],
      entryRoot: 'src',
    })
  ],
  build: {
    sourcemap: true,
    lib: {
      entry: 'src/Badger.js',
      name: '@abw/badger',
      formats: ['es', 'cjs'],
      // Keep the file names used by the rollup build so that main, module
      // and exports in package.json stay the same.
      fileName: format => format === 'es' ? 'badger.esm.js' : 'badger.cjs.js',
    },
    rolldownOptions: {
      external,
      output: {
        exports: 'named',
      },
    },
  },
})
