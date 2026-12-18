import {createHash, createHmac} from 'node:crypto'
import {setTimeout as pause} from 'node:timers/promises'

const region = 'cn-hongkong'
const limit = 100, burst = 6, minute = 60_000, day = 86_400_000, offset = 8 * 3_600_000
const dayOf = ms => Math.floor((ms + offset) / day)
const dayLabel = n => new Date(n * day).toISOString().slice(0, 10)
const digest = text => createHash('sha256').update(text).digest('hex')
const mac = (key, text) => createHmac('sha256', key).update(text).digest()
const fail = () => { throw Error('Quota storage unavailable') }

// On migration, keep YYYY-MM-DD=count identical across all active instances
// until the next China midnight. Only requests outside this log count here.
function previousUsage(n) {
  const value = process.env.PROOFLAB_PREVIOUS_USAGE
  if (value === undefined) return 0
  const match = /^(\d{4}-\d\d-\d\d)=(0|[1-9]\d?|100)$/.exec(value)
  if (!match) fail()
  const date = Date.parse(match[1] + 'T00:00:00Z')
  if (!Number.isFinite(date) || dayLabel(date / day) !== match[1]) fail()
  return dayLabel(n) === match[1] ? Number(match[2]) : 0
}

// OSS V4. All path and query components here are generated locally and
// contain only unreserved characters, separators and the append subresource.
async function request(db, n, signal, position, body) {
  const path = '/prooflab-quota/' + dayLabel(n) + '.log'
  return ossRequest(db, path, body?'POST':'GET', body?'append&position='+position:'', body, signal)
}

export async function quotaUsage(db, now=Date.now()){
  const today=dayOf(now), log=await readLog(db,today,AbortSignal.timeout(7000))
  return {used:Math.min(limit,previousUsage(today)+log.rows.length),limit}
}

export async function ossRequest(db,path,method,query,body,signal) {
  const {bucket, accessKeyId, accessKeySecret, securityToken} = db
  const host = bucket + '.oss-' + region + '.aliyuncs.com'
  const timestamp = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '')
  const scope = [timestamp.slice(0, 8), region, 'oss', 'aliyun_v4_request']
  const headers = {
    'x-oss-content-sha256': 'UNSIGNED-PAYLOAD',
    'x-oss-date': timestamp,
    'x-oss-security-token': securityToken
  }
  if (body) {
    headers['content-type'] = 'application/octet-stream'
    headers['content-md5'] = createHash('md5').update(body).digest('base64')
  }
  const signed = {...headers, host}
  const canonicalHeaders = Object.keys(signed).sort().map(k => k + ':' + signed[k] + '\n').join('')
  const canonical = [method, '/' + bucket + path, query, canonicalHeaders, 'host', 'UNSIGNED-PAYLOAD'].join('\n')
  const algorithm = 'OSS4-HMAC-SHA256'
  const toSign = [algorithm, timestamp, scope.join('/'), digest(canonical)].join('\n')
  const signingKey = scope.reduce(mac, 'aliyun_v4' + accessKeySecret)
  headers.authorization = algorithm + ' Credential=' + accessKeyId + '/' + scope.join('/') +
    ',AdditionalHeaders=host,Signature=' + mac(signingKey, toSign).toString('hex')
  return fetch('https://' + host + path + (query ? '?' + query : ''), {
    method, headers, body, signal, redirect: 'error', cache: 'no-store'
  })
}

// The original two-column rows count towards the daily total. Only new
// photo requests have a third column. A sealed log ends with its own "!".
async function readLog(db, n, signal) {
  const response = await request(db, n, signal)
  const length = response.headers.get('content-length')
  if (Number(length) > 8192) {
    await response.body?.cancel()
    fail()
  }
  const bytes = Buffer.from(await response.arrayBuffer())
  const text = bytes.toString('utf8')
  if (response.status === 404 && /<Code>NoSuchKey<\/Code>/.test(text))
    return {position: 0, sealed: false, rows: []}
  if (response.status !== 200 || !bytes.length || bytes.length > 8192 ||
      (length !== null && length !== String(bytes.length)) || !text.endsWith('\n')) fail()
  const lines = text.slice(0, -1).split('\n')
  const sealed = lines.at(-1) === '!'
  if (sealed) lines.pop()
  if (lines.length > limit) fail()
  const rows = lines.map(line => {
    if (!/^\d{1,15},[0-9a-f]{32}(?:,p)?$/.test(line)) fail()
    const [ms, visitor, kind] = line.split(',')
    if (dayOf(Number(ms)) !== n) fail()
    return {ms: Number(ms), visitor, photo: kind === 'p'}
  })
  return {position: bytes.length, sealed, rows}
}

// Position is a compare-and-swap on the whole log. Only a definitive
// position conflict can be retried. A lost acknowledgement consumes a slot
// without calling the model, which is preferable to double spending it.
async function append(db, n, signal, position, line) {
  const response = await request(db, n, signal, position, line)
  if (response.status === 409 && (await response.text()).includes('<Code>PositionNotEqualToLength</Code>'))
    return false
  await response.body?.cancel()
  if (response.status !== 200 ||
      response.headers.get('x-oss-next-append-position') !== String(position + Buffer.byteLength(line))) fail()
  return true
}

function subject(db, identity, now) {
  if (!db || typeof db.bucket !== 'string' || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(db.bucket) ||
      ![db.accessKeyId, db.accessKeySecret, db.securityToken].every(s => typeof s === 'string' && /^\S+$/.test(s)) ||
      !Number.isSafeInteger(now) || now < 0 || typeof identity !== 'string' || !identity.trim()) fail()
  // The handler supplies either a verified account tag or the platform IP.
  const id = identity.trim().toLowerCase()
  const tag = n => digest(n + '|' + id).slice(0, 32)
  return {today: dayOf(now), tag, member: id.startsWith('member-')}
}

function countUsage(log, visitor, member) {
  const mine = log.rows.filter(row => row.visitor === visitor)
  return {
    used: mine.length, limit: member ? 50 : 5,
    photos: mine.filter(row => row.photo).length, photoLimit: member ? null : 2
  }
}

export async function personalUsage(db, identity, now = Date.now()) {
  const {today, tag, member} = subject(db, identity, now)
  const log = await readLog(db, today, AbortSignal.timeout(7000))
  return countUsage(log, tag(today), member)
}

export async function reserve(db, identity, now = Date.now(), photo = false) {
  const {today, tag, member} = subject(db, identity, now)
  if (typeof photo !== 'boolean') fail()
  const remaining = limit - previousUsage(today)
  if (remaining === 0) return 'aiQuota'
  const signal = AbortSignal.timeout(7000)
  const visitor = tag(today)
  const line = now + ',' + visitor + (photo ? ',p\n' : '\n')
  const recent = (log, who) => log.rows.filter(r => r.visitor === who && r.ms > now - minute).length
  let carried = 0
  for (let attempt = 0; attempt < 10; attempt++) {
    if (attempt) await pause(Math.random() * Math.min(160, 8 << attempt), undefined, {signal})
    if ((now + offset) % day < minute) {
      // Freeze yesterday's tail before counting it. A delayed pre-midnight
      // writer must lose its CAS if it raced the new day's first request.
      const previous = await readLog(db, today - 1, signal)
      if (!previous.sealed && !(await append(db, today - 1, signal, previous.position, '!\n'))) continue
      carried = recent(previous, tag(today - 1))
    }
    const log = await readLog(db, today, signal)
    if (log.sealed) return 'aiBusy'
    if (log.rows.length >= remaining) return 'aiQuota'
    const usage = countUsage(log, visitor, member)
    if (usage.used >= usage.limit) return 'aiDaily'
    if (photo && usage.photoLimit !== null && usage.photos >= usage.photoLimit) return 'aiPhotoDaily'
    if (carried + recent(log, visitor) >= burst) return 'aiBusy'
    if (await append(db, today, signal, log.position, line)) return null
  }
  return 'aiBusy'
}
