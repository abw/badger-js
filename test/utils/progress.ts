import test from '../helpers/ava-vitest.js'
import { formatElapsed } from '../../src/Badger/Utils/Progress.js'

test(
  'formatElapsed() under a minute',
  t => t.is(formatElapsed(59), '00:00:59')
)

test(
  'formatElapsed() under an hour',
  t => t.is(formatElapsed(61), '00:01:01')
)

test(
  'formatElapsed() over an hour wraps minutes',
  t => t.is(formatElapsed(3661), '01:01:01')
)
