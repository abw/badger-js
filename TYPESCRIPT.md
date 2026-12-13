# TypeScript conversion plan — `ts` branch

## Goal

Convert `@abw/badger` (≈2,300 lines across 20 files in `src/`) to TypeScript.
Ship `.d.ts` files without changing the runtime API. Match the tooling already
used by the sibling packages (`badger-utils`, `badger-filesystem-js`, etc.), so
all the badger packages are built, tested and linted the same way.

## Current state

| Area      | Now                                                         | Siblings use                              |
|-----------|-------------------------------------------------------------|-------------------------------------------|
| Build     | rollup + terser → `dist/badger.{esm,cjs}.js` (CJS never loaded) | `tsc` (decls) + `vite build` + `vite-plugin-dts` |
| Tests     | ava 5, `--serial`, 9 files                                  | vitest                                    |
| Lint      | eslint 8, `.eslintrc.json`                                  | eslint 9 flat config + `typescript-eslint` |
| Types     | none shipped                                                | `dist/index.d.ts` via `exports.import.types` |
| Docs      | vitepress `1.0.0-rc.44`                                     | vitepress `1.5.0`                         |

All four `@abw/badger-*` dependencies already ship types, so most external
types (e.g. `Directory`, `File`, `DirPath`, `splitList`, `fail`) are available.

## Issues found during the survey

These need fixing as part of the conversion. The first two are real bugs today.

1. **`Workspace.configDir()` is broken.** It reads `this.state.configDir`, but
   the constructor never sets it (only `rootDir`, `config` and `library`). It
   always returns `undefined` or throws. Fix: store `cfgDir` in state. Note
   that it's an *array* of directories, so decide what `configDir(path)` should
   return.
2. **`options()` reads the wrong variable.** In `Utils/Options.js` the code
   `color(options.verboseColor || …)` reads a property of the `options`
   *function*, not `config`, so a user's `verboseColor` is ignored.
3. **Broken types in `@abw/badger-filesystem` 1.3.0.** `dist/DirPath.d.ts` has
   `import … from '../src/Directory.js'`, but `src/` isn't published. Under
   `skipLibCheck` this silently makes `Directory` resolve to `any` for every
   `DirPath` method. Fix it upstream in `badger-filesystem-js` (a path alias or
   a `vite-plugin-dts` setting is leaking `src/`), publish 1.3.1, then bump the
   dependency here. Do this first: `Config` and `Library` both extend `DirPath`.
4. **`addDebug(obj, …)` adds `obj.debug` at runtime.** TypeScript can't see
   it. Every class that uses it (`Workspace`, `Config`, `Library`, `Component`,
   probably `Progress`/`Watch`) needs a declared `debug: Logger` field.
5. **`Config` and `Library` add keys to the inherited `this.state`**
   (`codec`, `jsExt`, `exts`). Give each class its own state type,
   e.g. `declare state: DirPathState & { codec: string[]; jsExt: string[] }`.
6. **`Config.file(uri)` overrides `DirPath.file(path, options)`** with
   different meaning (searches codec extensions). The signature is compatible
   (fewer params, same `Promise<File | undefined>`), so it compiles. Still,
   document the override.
7. **Test fixtures are plain `.js` and import `../../../../src/Badger.js`.**
   `Library` and `Config` load them at runtime with `import(path)`. After the
   rename that path no longer exists. See *Tests* below.
8. **Examples import from `../src/...js`** (e.g. `examples/*.js` →
   `../src/Badger/Utils/Options.js`) and are run with plain `node`. They'll
   break once `src` is TypeScript.

## Key decisions (recommendations)

- **Toolchain: copy the siblings.** Use `tsc` for type-checking and
  declarations, `vite` in library mode for bundling, `vite-plugin-dts` for the
  `.d.ts` rollup, and vitest. Keeping one toolchain across the badger packages
  is worth more than keeping rollup here.
- **ESM only.** Build just `dist/badger.esm.js` (same file name as before),
  and add `types`. The CommonJS build is dropped: `require('@abw/badger')` has
  failed in every release since the package became `"type": "module"`, so no
  one depends on it. Recent Node can still `require()` the ESM build. With
  that, this can ship as **1.4.0**, not 2.0.0.
- **Strictness: start with `strict: true`.** The siblings use
  `strict: false`, but this codebase is small. The point of the exercise is
  useful types for consumers, and loosening `strict` later is easier than
  tightening it. Escape hatch: `// @ts-expect-error` with a comment, never `any`
  without one.
- **Use `allowJs` during the migration.** This lets files be converted one at a
  time with the build green at every commit. Remove it at the end.
- **Keep the `.js` extensions in import specifiers** (`'./Utils/Debug.js'`),
  with `moduleResolution: "bundler"`. That's the least-churn option, and it
  stays valid if we ever emit with plain `tsc`.

## Phases

Each phase is one or a few commits on `ts`, and tests pass at the end of each.

### Phase 0 — Prerequisites (outside this repo)
- Fix the `badger-filesystem` `.d.ts` leak (issue 3) and publish.
- Optionally, check the other three `@abw/badger-*` packages for the same leak:
  `grep -rn "src/" node_modules/@abw/*/dist/*.d.ts`.

### Phase 1 — Tooling, no source changes
- Add dev deps: `typescript`, `vite`, `vite-plugin-dts`, `vitest`, `@types/node`,
  `@types/prompts`, `eslint@9`, `typescript-eslint`, `globals`.
- `tsconfig.json`: `strict`, `allowJs`, `checkJs: false`, `target ES2022`,
  `module ESNext`, `moduleResolution bundler`, `declaration`,
  `emitDeclarationOnly`, `skipLibCheck`, and `include: ["src"]`. Add a
  `tsconfig.test.json` or a `paths` alias `@/src/*` for tests.
- `vite.config.ts`:
  - Library entry `src/Badger.ts` (still `.js` at this point), ES format
    only, and the file name above.
  - Externalise all `dependencies` and `node:*` modules.
  - Keep the terser minification only if it was deliberate. Source maps are
    already shipped, so unminified output costs little.
- `bin/watch.js`: replace the `rollup-plugin-copy` step with a small
  `postbuild` script (or `vite-plugin-static-copy`). It copies the file to
  `dist/bin/` and rewrites the import to `@abw/badger`, as now.
- `package.json`:
  - Scripts: `build` = `tsc && vite build`, `test` = `vitest run`, `lint` = `eslint`.
  - Add `"types": "./dist/badger.d.ts"` and the `exports["."].types` condition.
- Port `.eslintrc.json` to `eslint.config.js`, keeping the 2-space,
  `offsetTernaryExpressions` and unix-linebreak rules.
- Remove rollup, the rollup plugins and `ava.config.js` once vite reproduces
  the old `dist/` output. Diff the export names of old and new bundles to check:
  `node -e "import('./dist/badger.esm.js').then(m=>console.log(Object.keys(m).sort()))"`.

### Phase 2 — Move tests to vitest (still JS)
**Done.** What was actually done:
- Instead of rewriting ~180 assertions, tests import an Ava-style adapter,
  `test/helpers/ava-vitest.ts` (the same approach as `badger-codecs`). It
  supports `is`, `deepEqual`, `true`, `throws` and `throwsAsync`. Like Ava,
  `throws` and `throwsAsync` fail if nothing is thrown, and async tests are
  awaited. Both were checked with deliberately failing tests.
- `fileParallelism: false` keeps ava's `--serial` behaviour, because the tests
  share files on disk.
- Test fixtures (issue 7): vitest does process `Library`'s runtime
  `import(absPath)`, so fixtures get the same `Component` class as the tests
  (checked with `instanceof`). Their imports are now extensionless
  (`../../../../src/Badger`), so they keep working after `Badger.js` becomes
  `.ts`.
- All 10 test files (125 tests) pass, the same counts as under ava. `lint`
  now covers `test/` too.

### Phase 3 — Convert leaf utilities (no internal deps)
`Misc`, `Exit`, `AppStatus`, `Color`, `DataPath`, `Params`, `CmdLine`.

**Done.** What was actually done:
- `Color`:
  - `ColorString` covers named colours, their `bright …` and `dark …`
    variants, and any other string (hex, `r,g,b`). Editors suggest the names,
    and any string is still accepted.
  - `ColorSpec` is a `ColorString` or `{ fg?, bg? }`.
  - New `ColorFunction` type; `palette()` is generic over its keys.
- `DataPath`: `dataPath<T = unknown>(data, path): T`, so callers can name the
  result type. Also exports `DataPathPart` and `DataPathOptions`.
- `Params`: `requiredParam<T = unknown>()`, plus `Params` and `ParamNames`
  types.
- `CmdLine`: `CmdLineFlagsConfig` (with `others` as a union of the four
  modes), `CmdLineFlags`, `CmdLineFlagHandler` and `CmdLineFlagsResult`.
- `Exit`: `exit`, `quit` and `abort` return `never`.
- Behaviour check: 86 calls across these functions give the same results
  with the old rollup build and the new one.

### Phase 4 — Debug and the interactive utilities
`Debug`, `Prompt`, `Progress`, `Dotenv`, `Options`, `Watch`, `Setup`.

**Done**, in two commits: the type conversion with no behaviour change, then
the bug fixes.
- Types:
  - `Debug`: `DebugFunction`, the same shape as badger-filesystem's `Logger`.
    `addDebug()` asserts that the object has `debug()`.
  - `Prompt`: `prompt<T>()` and `select<T>()`, plus `PromptOptions` and
    `SelectChoices`.
  - `Dotenv`: `DotenvOptions`, `FindDotenvOptions` and `DotenvVars`.
  - `Progress`: `ProgressOptions`, `ProgressPicture` and `ProgressColours`.
  - `Options`: `OptionsConfig`, `OptionSpec`, `CommandSpec`, `OptionsStyle`
    and `OptionsValues`.
  - `Watch`: `WatchOptions`, `WatchConfig`, `WatchColors` and `WatchCmdLine`.
  - `Setup`: `SetupConfig`, `SetupFile` and `SetupOption`.
- Fixes (with tests for the first two):
  - Issue 2: `verboseColor` and `invalid` were read from the `options()`
    function instead of the config.
  - `.env` values containing `#` or a newline were written as the literal
    text `"$value"`.
  - Elapsed time minutes didn't wrap at 60 (`01:61:01`).
  - `Watch` crashed at import if `process.argv[1]` was missing (`node -e`,
    REPL).
  - No crash if `process.argv[1]` or `PATH` is missing in `runSetup()` or
    `findProgram()`.
- Behaviour check: 36 cases run against the old and new builds. They covered
  debug output, .env parsing and loading, progress output, help and status
  text, `options()` with injected answers and commands, and `runSetup()` in
  temporary directories. The only difference was the intended `.env` fix.
- Note: `options()` sets a `prompts` override when `-y` is given, and that
  override is global, so it carries into later `options()` calls in the same
  process. This is existing behaviour and hasn't been changed.

### Phase 5 — Core classes
`Component`, `Config`, `Library`, `Workspace`.

- Add `debug!: Logger` (or `declare debug: Logger`) fields (issue 4) and typed
  `state` (issue 5).
- `Config.config<T = unknown>(uri, defaults?: T): Promise<T>` and
  `Library.library<T = Record<string, unknown>>(uri): Promise<T>`: callers
  choose the type, and the default stays honest.
- `Workspace` options type:
  `WorkspaceOptions { config?: ConfigOptions; library?: LibraryOptions; case?: { config?: (s: string) => string; library?: … }; debug?; debugPrefix?; debugColor? }`.
- `Workspace.component()`: define
  `type ComponentClass = new (ws: Workspace, props: Record<string, unknown>) => Component`
  and give `Component` a generic props parameter: `Component<P = Record<string, unknown>>`.
- Fix issue 1 (`configDir`) in its own commit, with a test.
- Remove the duplicate `export * from './Params.js'` in `Utils/index`.

### Phase 6 — Entry point, clean-up and release
- Rename `src/Badger.js` → `src/Badger.ts`. Make sure the re-exports of
  `@abw/badger-filesystem` and `@abw/badger-codecs` also re-export their types.
- Remove `allowJs`; turn on `noUnusedLocals` and `noUnusedParameters`.
- Convert tests to `.ts` (optional, but this type-checks the public API from a
  consumer's point of view). Fixtures stay `.js`, because `Library` loads
  `jsExt` files only.
- Examples (issue 8): change imports to `@abw/badger` (package
  self-reference). They then run against `dist/` after `pnpm build`.
- Delete the JSDoc type annotations that the signatures now duplicate
  (`@param {String}`, etc.). Keep the prose and `@example` blocks.
- Docs: bump vitepress to match siblings. Add a short "TypeScript" note to
  `website/getting-started.md`.
- Check what consumers see:
  - `npm pack --dry-run` lists `dist/*.d.ts`.
  - A scratch TS project importing `@abw/badger` type-checks.
  - `badger-watch` still runs.
- Bump to 1.4.0. Merge to `master`.

## Effort estimate

Roughly 1–2 focused days. Phases 1–2 (tooling and the test runner) carry most
of the risk, the fixture dynamic-import question in particular. Phases 3–5 are
mostly mechanical except for `Options` and `Setup`, whose config types take the
most thought.

## Out of scope

- Allowing `.ts` files as config or library modules (`jsExt: 'ts'`). That
  needs a runtime loader and is a separate feature.
- Removing the deprecated re-exports of `badger-filesystem` and
  `badger-codecs`. That's a breaking change for 2.0.
