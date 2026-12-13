#!/usr/bin/env node
import { cmdLineFlags } from '@abw/badger';

const { flags, args } = cmdLineFlags();
console.log('flags:', flags);
console.log('args:', args);
