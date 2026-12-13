import test from '../helpers/ava-vitest'
import { formatElapsed } from '../../src/Badger/Utils/Progress'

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
