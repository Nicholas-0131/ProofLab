import {test} from 'node:test'
import assert from 'node:assert/strict'
import {personalUsage, quotaUsage, reserve} from './oss-quota.mjs'

const db = {bucket: 'fake-quota', accessKeyId: 'fake-id', accessKeySecret: 'fake-secret', securityToken: 'fake-sts'}
const now = Date.parse('2026-12-17T07:45:20Z')
const midnight = Date.parse('2026-12-17T16:00:00Z')
const ip = '192.0.2.19'
const member = 'member-alice'
const key = '/prooflab-quota/2026-12-17.log'
const errorResponse = (status, code) => new Response('<Error><Code>' + code + '</Code></Error>', {status})

// Model sole-writer semantics at a byte position, with each GET returning
// a snapshot. No requests leave this process.
function fakeOSS(t) {
  const originalUsage = process.env.PROOFLAB_PREVIOUS_USAGE
  delete process.env.PROOFLAB_PREVIOUS_USAGE
  t.after(() => {
    if (originalUsage === undefined) delete process.env.PROOFLAB_PREVIOUS_USAGE
    else process.env.PROOFLAB_PREVIOUS_USAGE = originalUsage
  })
  const objects = new Map(), calls = []
  const fake = {objects, calls}
  t.mock.method(globalThis, 'fetch', async (address, options) => {
    const url = new URL(address)
    assert.equal(url.origin, 'https://fake-quota.oss-cn-hongkong.aliyuncs.com')
    assert.match(url.pathname, /^\/prooflab-quota\/\d{4}-\d\d-\d\d\.log$/)
    assert.equal(options.redirect, 'error')
    assert.equal(options.headers['x-oss-security-token'], 'fake-sts')
    calls.push({url, options})
    const challenge = await fake.before?.(url, options)
    if (challenge) return challenge
    const old = objects.get(url.pathname)
    if (options.method === 'GET') {
      assert.equal(url.search, '')
      return old === undefined ? errorResponse(404, 'NoSuchKey') :
        new Response(old, {headers: {'content-length': String(Buffer.byteLength(old))}})
    }
    assert.equal(options.method, 'POST')
    assert.match(url.search, /^\?append&position=\d+$/)
    if (Number(url.searchParams.get('position')) !== Buffer.byteLength(old || ''))
      return errorResponse(409, 'PositionNotEqualToLength')
    const next = (old || '') + options.body
    objects.set(url.pathname, next)
    if (fake.afterAppend) return fake.afterAppend()
    return new Response(null, {headers: {'x-oss-next-append-position': String(Buffer.byteLength(next))}})
  })
  return fake
}

test('SigV4 with STS signs bucket, object, append position, payload MD5 and host', async t => {
  const fake = fakeOSS(t)
  t.mock.timers.enable({apis: ['Date'], now})
  assert.equal(await reserve(db, ip), null)
  assert.equal(fake.objects.get(key), '1797493520000,4542998572295d6d8ce87bb740451f11\n')
  // Independent .NET HMAC-SHA256 calculation of the published V4 algorithm.
  const base = 'OSS4-HMAC-SHA256 Credential=fake-id/20261217/cn-hongkong/oss/aliyun_v4_request,AdditionalHeaders=host,Signature='
  assert.deepEqual(fake.calls.map(c => c.options.headers.authorization), [
    base + '3ae8c64235ac163f4d82803366ea0e702e17f6f84fbfa54ccb0fa3ad9a908dce',
    base + '93cc5f9687340d5c30543b72972fe68cdb1436395a4ba80a258d47570fe24edf'
  ])
  assert.equal(await reserve(db, ip, now + 1), null)
  assert.equal(fake.calls[3].url.search, '?append&position=47')
  assert.ok(!fake.objects.get(key).includes(ip))
})

test('independent concurrent workers cannot share the last daily slot', async t => {
  const fake = fakeOSS(t)
  for (let n = 0; n < 99; n++) assert.equal(await reserve(db, '192.0.2.' + n, now), null)
  const results = await Promise.all(Array.from({length: 25}, (_, n) => reserve({...db}, '198.51.100.' + n, now)))
  assert.equal(results.filter(x => x === null).length, 1)
  assert.equal(results.filter(x => x === 'aiQuota').length, 24)
  assert.equal(fake.objects.get(key).trim().split('\n').length, 100)
  assert.equal(await reserve(db, ip, midnight - 1), 'aiQuota')
  assert.equal(await reserve(db, ip, midnight), null)
  assert.equal(fake.objects.size, 2)
})

test('guest photos consume one total slot each, with both limits atomic across workers', async t => {
  const fake = fakeOSS(t)
  const before = midnight - 10
  const empty = {used: 0, limit: 5, photos: 0, photoLimit: 2}
  async function raceLastSlot(photo, denied) {
    const results = await Promise.all(Array.from({length: 12}, () => reserve({...db}, ip, before, photo)))
    assert.equal(results.filter(x => x === null).length, 1)
    assert.equal(results.filter(x => x === denied).length, 11)
  }
  assert.deepEqual(await personalUsage(db, ip, before), empty)
  assert.equal(fake.objects.size, 0)
  assert.equal(await reserve(db, ip, before, true), null)
  await raceLastSlot(true, 'aiPhotoDaily')
  assert.deepEqual(await personalUsage(db, ip, before), {...empty, used: 2, photos: 2})
  assert.equal(await reserve(db, ip, before), null)
  assert.equal(await reserve(db, ip, before), null)
  await raceLastSlot(false, 'aiDaily')
  assert.deepEqual(await personalUsage(db, ip, before), {...empty, used: 5, photos: 2})
  assert.deepEqual(await quotaUsage(db, before), {used: 5, limit: 100})
  assert.equal(await reserve(db, ip, midnight - 1), 'aiDaily')
  assert.equal(await reserve(db, ip, midnight - 1, true), 'aiDaily')
  assert.deepEqual(await personalUsage(db, '192.0.2.20', before), empty)
  assert.deepEqual(await personalUsage(db, ip, midnight), empty)
  assert.equal(await reserve(db, ip, midnight, true), null)
  assert.equal(await reserve(db, ip, midnight + 59_989, true), 'aiBusy')
  assert.deepEqual(await personalUsage(db, ip, midnight), {...empty, used: 1, photos: 1})
  assert.equal(await reserve(db, ip, midnight + 59_990, true), null)
})

test('member accounts including admins get 50 total requests with no separate photo cap', async t => {
  const fake = fakeOSS(t)
  const admin = 'member-admin'
  const empty = {used: 0, limit: 50, photos: 0, photoLimit: null}
  assert.deepEqual(await personalUsage(db, admin, now), empty)
  for (let n = 0; n < 49; n++) assert.equal(await reserve(db, admin, now + n * 60_000, true), null)
  const last = now + 49 * 60_000
  const results = await Promise.all(Array.from({length: 12}, () => reserve({...db}, admin, last)))
  assert.equal(results.filter(x => x === null).length, 1)
  assert.equal(results.filter(x => x === 'aiDaily').length, 11)
  assert.equal(await reserve(db, admin, midnight - 1, true), 'aiDaily')
  assert.deepEqual(await personalUsage(db, admin, last), {...empty, used: 50, photos: 49})
  assert.deepEqual(await personalUsage(db, member, last), empty)
  assert.equal(await reserve(db, member, last), null)
  assert.deepEqual(await quotaUsage(db, last), {used: 51, limit: 100})
  assert.ok(!fake.objects.get(key).includes(admin))
  assert.deepEqual(await personalUsage(db, admin, midnight), empty)
})

test('legacy rows count for the same identity and combine with new photo rows', async t => {
  const fake = fakeOSS(t)
  fake.objects.set(key, '1797493520000,4542998572295d6d8ce87bb740451f11\n'.repeat(4))
  process.env.PROOFLAB_PREVIOUS_USAGE = '2026-12-17=3'
  const usage = {used: 4, limit: 5, photos: 0, photoLimit: 2}
  assert.deepEqual(await personalUsage(db, ip, now), usage)
  assert.equal(await reserve(db, ip, now, true), null)
  assert.deepEqual(await personalUsage(db, ip, now), {...usage, used: 5, photos: 1})
  assert.deepEqual(await quotaUsage(db, now), {used: 8, limit: 100})
  assert.equal(await reserve(db, ip, now + 60_000), 'aiDaily')
})

test('usage carried over from the old provider counts once on the specified China date', async t => {
  const fake = fakeOSS(t)
  process.env.PROOFLAB_PREVIOUS_USAGE = '2026-12-17=5'
  for (let n = 0; n < 94; n++) assert.equal(await reserve(db, '192.0.2.' + n, now), null)
  const results = await Promise.all(Array.from({length: 12}, (_, n) => reserve(db, '198.51.100.' + n, now)))
  assert.equal(results.filter(x => x === null).length, 1)
  assert.equal(results.filter(x => x === 'aiQuota').length, 11)
  assert.equal(fake.objects.get(key).trim().split('\n').length, 95)
  assert.equal(await reserve(db, ip, midnight - 1), 'aiQuota')
  for (let n = 0; n < 100; n++) assert.equal(await reserve(db, '192.0.2.' + n, midnight), null)
  assert.equal(await reserve(db, ip, midnight), 'aiQuota')
})

test('migration allowance honors zero, exhaustion, prior OSS rows and the per-IP cap', async t => {
  const fake = fakeOSS(t)
  process.env.PROOFLAB_PREVIOUS_USAGE = '2026-12-17=100'
  assert.equal(await reserve(db, ip, now), 'aiQuota')
  assert.equal(fake.calls.length, 0)
  process.env.PROOFLAB_PREVIOUS_USAGE = '2026-12-17=0'
  assert.equal(await reserve(db, ip, now), null)
  process.env.PROOFLAB_PREVIOUS_USAGE = '2026-12-17=93'
  for (let n = 0; n < 4; n++) assert.equal(await reserve(db, ip, now), null)
  assert.equal(await reserve(db, ip, now), 'aiDaily')
  assert.equal(await reserve(db, '192.0.2.20', now), null)
  process.env.PROOFLAB_PREVIOUS_USAGE = '2026-12-17=95'
  assert.equal(await reserve(db, ip, now), 'aiQuota')
  assert.equal(fake.objects.get(key).trim().split('\n').length, 6)
})

test('malformed migration values fail closed, including invalid dates outside today', async t => {
  const fake = fakeOSS(t)
  for (const value of ['', '5', '2026-12-17=', '2026-12-17=-1', '2026-12-17=101', '2026-12-17=00',
    '2026-12-17=1.5', '2026-02-29=1', '2026-13-01=2', '2026-12-17=5 ', '2026-12-17=5,2026-12-18=3']) {
    process.env.PROOFLAB_PREVIOUS_USAGE = value
    await assert.rejects(reserve(db, ip, now))
  }
  assert.equal(fake.calls.length, 0)
  process.env.PROOFLAB_PREVIOUS_USAGE = '2028-02-29=100'
  assert.equal(await reserve(db, ip, now), null)
})

test('rolling minute is enforced across concurrent requests and resets at 60s', async t => {
  fakeOSS(t)
  for (let n = 0; n < 5; n++) assert.equal(await reserve(db, member, now, true), null)
  const results = await Promise.all(Array.from({length: 12}, () => reserve(db, member, now)))
  assert.equal(results.filter(x => x === null).length, 1)
  assert.equal(results.filter(x => x === 'aiBusy').length, 11)
  assert.equal(await reserve(db, member, now + 59999), 'aiBusy')
  assert.equal(await reserve(db, '192.0.2.20', now + 59999), null)
  assert.equal(await reserve(db, member, now + 60000), null)
})

test('a delayed writer racing China midnight cannot bypass the rolling minute', async t => {
  const fake = fakeOSS(t)
  for (let n = 0; n < 5; n++) assert.equal(await reserve(db, member, midnight - 10), null)
  let start, resume
  const blocked = new Promise(done => { start = done })
  const release = new Promise(done => { resume = done })
  fake.before = async (url, {method, body}) => {
    if (url.pathname === key && method === 'POST' && body !== '!\n') {
      start()
      await release
    }
  }
  const pending = reserve(db, member, midnight - 1)
  await blocked
  assert.equal(await reserve(db, member, midnight), null)
  resume()
  assert.equal(await pending, 'aiBusy')
  assert.equal(await reserve(db, member, midnight + 59989), 'aiBusy')
  assert.equal(await reserve(db, member, midnight + 59990), null)
})

test('invalid bucket, missing temporary token and invalid IP fail before any I/O', async t => {
  const fake = fakeOSS(t)
  for (const args of [[{...db, bucket: 'bad.example.com/'}, ip], [{...db, securityToken: ''}, ip], [db, '']]) {
    await assert.rejects(reserve(...args, now))
    await assert.rejects(personalUsage(...args, now))
  }
  await assert.rejects(reserve(db, ip, now, 'false'))
  assert.equal(fake.calls.length, 0)
})

test('unexpected GET or append responses never grant permission or reset a quota', async t => {
  const fake = fakeOSS(t)
  for (const bad of [errorResponse(404, 'NoSuchBucket'), errorResponse(403, 'AccessDenied'),
    new Response(''), new Response('malformed\n'), new Response('x'.repeat(8200)),
    new Response(now + ',' + 'a'.repeat(32) + ',unknown\n'),
    new Response('0,' + 'a'.repeat(32) + '\n'), new Response('!\n', {headers: {'content-length': '11'}})]) {
    fake.before = () => bad
    await assert.rejects(reserve(db, ip, now))
  }
  for (const bad of [errorResponse(409, 'ObjectNotAppendable'), errorResponse(500, 'InternalError'),
    new Response(null), new Response(null, {headers: {'x-oss-next-append-position': '3'}})]) {
    fake.before = (url, opts) => opts.method === 'POST' ? bad : undefined
    await assert.rejects(reserve(db, ip, now))
  }
  assert.equal(fake.objects.size, 0)
})

test('lost acknowledgement consumes a slot without calling through or resubmitting', async t => {
  const fake = fakeOSS(t)
  fake.afterAppend = () => { throw Error('Lost ACK') }
  await assert.rejects(reserve(db, ip, now, true))
  assert.equal(fake.calls.length, 2)
  fake.afterAppend = null
  assert.equal(await reserve(db, ip, now, true), null)
  assert.equal(await reserve(db, ip, now, true), 'aiPhotoDaily')
  for (let n = 0; n < 3; n++) assert.equal(await reserve(db, ip, now), null)
  assert.equal(await reserve(db, ip, now), 'aiDaily')
})
