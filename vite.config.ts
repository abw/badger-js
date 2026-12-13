/// <reference types="vitest/config" />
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
      entry: 'src/Badger.ts',
      name: '@abw/badger',
      // ESM only
      formats: ['es'],
      fileName: () => 'badger.esm.js',
    },
    rolldownOptions: {
      external,
    },
  },
  test: {
    include: ['test/**/*.{js,ts}'],
    exclude: [
      'test/helpers/**',
      // fixtures loaded by the tests
      'test/library/test_libs/**',
      'test/workspace/test_space/**',
      'test/config/config_dir/**',
    ],
    // tests share files on disk, so run one file at a time
    fileParallelism: false,
  },
})
