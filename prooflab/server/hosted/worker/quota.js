// A single conditional write, serialized by D1 across all points of presence.
// Reserving before contacting the provider also covers cancellation and timeout.
const dailyLimit=100
const perMinute=6
const dayMs=86400000
const chinaTime=8*3600000

export async function reserve(db,ip,now=Date.now()){
  const day=Math.floor((now+chinaTime)/dayMs)
  const tag=new TextEncoder().encode(day+'|'+ip)
  const hash=await crypto.subtle.digest('SHA-256',tag)
  const visitor=Array.from(new Uint8Array(hash).slice(0,16),n=>n.toString(16).padStart(2,'0')).join('')
  const [,insert,counts]=await db.batch([
    db.prepare('DELETE FROM proof_requests WHERE day < ?').bind(day),
    db.prepare(`INSERT INTO proof_requests (day, requested, visitor)
      SELECT ?, ?, ?
      WHERE (SELECT COUNT(*) FROM proof_requests WHERE day=?) < ?
        AND (SELECT COUNT(*) FROM proof_requests WHERE visitor=? AND requested>?) < ?`)
      .bind(day,now,visitor,day,dailyLimit,visitor,now-60000,perMinute),
    db.prepare('SELECT COUNT(*) AS total FROM proof_requests WHERE day=?').bind(day)
  ])
  if(insert.meta.changes===1)return null
  return counts.results[0].total>=dailyLimit?'aiQuota':'aiBusy'
}
