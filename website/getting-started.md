# Getting Started

## Installation

Use your favourite package manager to install the module
from `@abw/badger`, along with the
[`@abw/badger-filesystem`](filesystem) module which provides the
filesystem functions used in many of the examples.

::: code-group
```shell [npm]
npm add @abw/badger @abw/badger-filesystem
```
```shell [pnpm]
pnpm add @abw/badger @abw/badger-filesystem
```
```shell [yarn]
yarn add @abw/badger @abw/badger-filesystem
```
:::

## Basic Use

You should now be able to import any of the functions using ESM syntax.

```js
import { workspace, progress, quit } from '@abw/badger'
```

The module is only published in ESM format.  If you're still using Common JS
then you can load it via `require()` in recent versions of Node.js (v20.19 or
later, or v22.12 or later) which support requiring ES modules.

```js
const { workspace, progress, quit } = require('@abw/badger')
```

## TypeScript

The module is written in TypeScript and comes with its own type
declarations, so there's nothing extra to install.  Import it in the
same way and your editor and the TypeScript compiler will pick up the
types automatically.

```ts
import { workspace, Workspace } from '@abw/badger'
import { bin } from '@abw/badger-filesystem'

const mySpace: Workspace = workspace(bin().parent())
```

## Do the Happy Badger Dance

You are now ready to go and may want to take a moment to do the Happy Badger
Dance.

<img src="/images/happy_badger_dance.gif" width="100%"/>