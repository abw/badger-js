#!/usr/bin/env node
import { bin } from '@abw/badger-filesystem';
import { setup } from '@abw/badger'

await setup({
  rootDir: bin().up(),
  writeEnv: true,
  // envExtra: '.env.extra',
  // Other options:
  //   configFile:   'config/setup.yaml',
  //   dataFile:     '.env.yaml',
  //   writeData:    true,
  //   envFile:      '.env',
  //   envPrefix: 'MY_PUBLIC_',
  //   writeEnv:     false,
  //   envComments:  true,
  //   envSections:  true,
  //   compact:      false,
  //   allDone:      'All configuration options have been set'
});
