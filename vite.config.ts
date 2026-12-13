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
      // The CommonJS build must have a .cjs extension: with "type": "module"
      // in package.json, Node treats any .js file as an ES module.
      fileName: format => format === 'es' ? 'badger.esm.js' : 'badger.cjs',
    },
    rolldownOptions: {
      external,
      output: {
        exports: 'named',
      },
    },
  },
})
