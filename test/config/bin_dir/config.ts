import test from '../../helpers/ava-vitest.js'
import { config } from '../../../src/Badger.js'
import { bin } from '@abw/badger-filesystem'

// current directory where this script is located
const thisDir = bin(import.meta.url);
const cfg = config(thisDir.dir('../config_dir'))

type Animal = { name: string }

test.serial(
  'read the animal config',
  t => cfg.config<Animal>('animal').then(
    data => t.is( data.name, 'Badger' )
  )
);
