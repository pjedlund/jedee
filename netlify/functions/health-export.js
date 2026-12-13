// Health Auto Export posts a workout here; it is turned into Micropub properties and handed to the Micropub handler in-process (same auth, same commit). `?mode=manual` on the URL skips the activity-type filter, for one-off activities.

import matter from 'gray-matter'
import GitHubStore from '@benjifs/github-store'
import { buildEndpoint, workoutFile, deriveWorkoutTitle, CONTENT_DIR } from './micropub.js'

const { GITHUB_TOKEN, GITHUB_USER, GITHUB_REPO, GITHUB_BRANCH } = process.env

// ponytail: seeded from Apple's HealthKit workout names, not yet checked against a real Health Auto Export payload.
const ALLOWED_ACTIVITY_SUBSTRINGS = [
  'running',
  'traditional strength training',
  'functional strength training',
  'core training'
]

export const isAllowedActivity = (name = '', mode = 'auto') => {
  if (mode === 'manual') return true
  const lower = String(name).toLowerCase()
  return ALLOWED_ACTIVITY_SUBSTRINGS.some((s) => lower.includes(s))
}

// Health Auto Export sends "2026-06-29 08:30:00 +0200", which new Date() parses differently across engines, so rebuild it as real ISO 8601.
const HEALTH_EXPORT_DATE_RE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2}) ([+-]\d{2})(\d{2})$/

export const healthExportDateToIso = (s = '') => {
  const m = String(s).match(HEALTH_EXPORT_DATE_RE)
  if (!m) return null
  const [, y, mo, d, h, mi, sec, offH, offM] = m
  return `${y}-${mo}-${d}T${h}:${mi}:${sec}${offH}:${offM}`
}

// Distance arrives as { qty, units } and `distanceKm` has no unit field, so convert here; 2 decimals, like the older posts.
export const normalizeDistanceKm = ({ qty, units } = {}) => {
  const n = Number(qty)
  if (Number.isNaN(n)) return null
  if (units === 'mi') return Math.round(n * 1.609344 * 100) / 100
  if (units === 'm') return Math.round((n / 1000) * 100) / 100
  return Math.round(n * 100) / 100 // km, or an unrecognized unit passed through as-is
}

// Maps Apple's workout names ("Running") to the site's short ones ("run"); ⚠ without it the pace line silently disappears. Unknown names pass through, to relabel by hand.
const ACTIVITY_LABEL = {
  running: 'run',
  trailrunning: 'trailrun',
  walking: 'walk',
  hiking: 'hike'
}

export const toActivityLabel = (name = '') =>
  ACTIVITY_LABEL[String(name).replace(/\s+/g, '').toLowerCase()] ?? name

// The path the post will get (workoutFile from micropub.js), so the handler can check for a collision before forwarding; only the source path's folder matters.
const predictWorkoutPath = (activityType, distanceKm, date) => {
  const title = deriveWorkoutTitle(activityType, distanceKm)
  const { finalName } = workoutFile(`${CONTENT_DIR}/notes/precheck.md`, { title, date })
  return finalName
}

// One workout as the flat Micropub properties WORKOUT_KEY reads, plus what the handler needs to post and dedupe it; null when required fields are missing.
export const mapWorkout = (workout = {}) => {
  const { name, start, id } = workout
  if (!name || !start || !id) return null
  const date = healthExportDateToIso(start)
  if (!date) return null
  const activity = toActivityLabel(name)
  const distanceKm = workout.distance?.qty != null ? normalizeDistanceKm(workout.distance) : null

  const props = {
    h: 'entry',
    activity,
    date,
    visibility: 'private',
    'health-export-id': id
  }
  if (typeof workout.duration === 'number') props.duration = String(Math.round(workout.duration))
  if (distanceKm != null) props.distance = String(distanceKm)
  if (workout.avgHeartRate?.qty != null) props['heart-rate'] = String(Math.round(workout.avgHeartRate.qty))
  if (workout.maxHeartRate?.qty != null) props['max-heart-rate'] = String(Math.round(workout.maxHeartRate.qty))
  if (workout.activeEnergyBurned?.qty != null) props.energy = String(Math.round(workout.activeEnergyBurned.qty))
  if (workout.elevationUp?.qty != null) props['elevation-gain'] = String(Math.round(workout.elevationUp.qty))
  if (workout.elevationDown?.qty != null) props['elevation-loss'] = String(Math.round(workout.elevationDown.qty))

  return { props, predictedPath: predictWorkoutPath(activity, distanceKm, date), healthExportId: id }
}

// --- handler ------------------------------------------------------------

export default async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 })

  try {
    const auth = req.headers.get('authorization') || ''
    const mode = new URL(req.url).searchParams.get('mode') === 'manual' ? 'manual' : 'auto'

    let body
    try {
      body = await req.json()
    } catch {
      return new Response('bad json', { status: 400 })
    }
    const workouts = body?.data?.workouts || []
    if (!workouts.length) return new Response('no workouts', { status: 200 })

    const store = new GitHubStore({
      token: GITHUB_TOKEN,
      user: GITHUB_USER,
      repo: GITHUB_REPO,
      ...(GITHUB_BRANCH && { branch: GITHUB_BRANCH })
    })
    const endpoint = buildEndpoint(() => {})

    for (const workout of workouts) {
      if (!isAllowedActivity(workout.name, mode)) {
        console.log(`health-export: skipping "${workout.name}" (not on the allow-list, mode=${mode})`)
        continue
      }

      const mapped = mapWorkout(workout)
      if (!mapped) {
        console.warn('health-export: could not map workout', workout?.id)
        continue
      }

      const existing = await store.getFile(mapped.predictedPath)
      if (existing) {
        const parsed = matter(existing.content)
        if (parsed.data.healthExportId === mapped.healthExportId) {
          console.log(`health-export: already posted, skipping (${mapped.predictedPath})`)
        } else {
          console.warn(
            `health-export: slug collision at ${mapped.predictedPath} with a different workout - skipping, add by hand if needed`
          )
        }
        continue
      }

      const mpReq = new Request('https://internal.invalid/api/micropub', {
        method: 'POST',
        headers: {
          authorization: auth,
          'content-type': 'application/x-www-form-urlencoded'
        },
        body: new URLSearchParams(mapped.props).toString()
      })
      const res = await endpoint.micropubHandler(mpReq)
      if (res.status !== 201) {
        console.error(`health-export: micropub rejected workout ${workout.id}`, res.status, await res.text().catch(() => ''))
      }
    }

    return new Response('ok', { status: 200 })
  } catch (err) {
    console.error('health-export: unhandled error', err)
    return new Response('error', { status: 500 })
  }
}

// Netlify Functions v2 native route — no redirect needed.
export const config = { path: '/api/health-export' }
