'use client'
// One agent's day on Google Maps: where they started, the trail they walked,
// every payment and "no payment" visit in order, and where they ended.
// Opens on Satellite (with street names); the Map/Satellite switch and Street View are Google's own.
import { useEffect, useRef, useState } from 'react'
import type { AgentDay } from '../../lib/field'
import { clock, naira } from '../../lib/field'

const OTA = { lat: 6.6804, lng: 3.2356 }
type LatLng = { lat: number; lng: number }

// ---- load Google's script once per page ----
let loading: Promise<void> | null = null
let authFailed = false
const failListeners = new Set<() => void>()
function loadGoogle(key: string): Promise<void> {
  const w = window as unknown as Record<string, unknown> & { google?: { maps?: { Map?: unknown } } }
  if (w.google?.maps?.Map) return Promise.resolve()
  if (!loading) {
    loading = new Promise<void>((resolve, reject) => {
      // Google calls this when the key is refused (wrong website, billing off, API not enabled).
      w.gm_authFailure = () => {
        authFailed = true
        failListeners.forEach((f) => f())
      }
      w.__owodeGmapsReady = () => resolve()
      const s = document.createElement('script')
      s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly&loading=async&callback=__owodeGmapsReady`
      s.async = true
      s.onerror = () => {
        loading = null
        reject(new Error('Google Maps did not load'))
      }
      document.head.appendChild(s)
    })
  }
  return loading
}

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const badge = (text: string, bg: string, fg: string, ring = '#fff', shape = '50%') =>
  `<div style="width:100%;height:100%;box-sizing:border-box;border-radius:${shape};background:${bg};color:${fg};border:2px solid ${ring};box-shadow:0 1px 5px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font:700 12px/1 Arial,Helvetica,sans-serif">${esc(text)}</div>`

const savedType = (): 'hybrid' | 'roadmap' => {
  try {
    return localStorage.getItem('owode_gmap_type') === 'roadmap' ? 'roadmap' : 'hybrid'
  } catch {
    return 'hybrid'
  }
}

export default function GoogleDayMap({ data, focus, className, apiKey, onFail }: {
  data: AgentDay; focus: number | null; className?: string; apiKey: string; onFail: () => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<google.maps.Map | null>(null)
  const info = useRef<google.maps.InfoWindow | null>(null)
  const stops = useRef<Map<number, { pos: LatLng; html: string }>>(new Map())
  const [ready, setReady] = useState(false)

  // Create the map once.
  useEffect(() => {
    let live = true
    const fail = () => live && onFail()
    failListeners.add(fail)
    if (authFailed) fail()
    loadGoogle(apiKey)
      .then(() => {
        if (!live || !box.current) return
        const m = new google.maps.Map(box.current, {
          center: OTA,
          zoom: 14,
          mapTypeId: savedType(),
          mapTypeControl: true,
          mapTypeControlOptions: { mapTypeIds: ['roadmap', 'hybrid'], position: google.maps.ControlPosition.TOP_RIGHT },
          streetViewControl: true,
          fullscreenControl: true,
          gestureHandling: 'cooperative',
          clickableIcons: false,
        })
        m.addListener('maptypeid_changed', () => {
          try {
            localStorage.setItem('owode_gmap_type', m.getMapTypeId() === 'roadmap' ? 'roadmap' : 'hybrid')
          } catch {}
        })
        info.current = new google.maps.InfoWindow()
        map.current = m
        setReady(true)
      })
      .catch(fail)
    return () => {
      live = false
      failListeners.delete(fail)
    }
  }, [apiKey, onFail])

  // Draw the day: trail, start, stops, end.
  useEffect(() => {
    const m = map.current
    if (!ready || !m) return
    const g = google.maps

    class HtmlMarker extends g.OverlayView {
      el: HTMLDivElement
      constructor(private pos: LatLng, html: string, private size: number, label: string, onOpen: () => void, z: number) {
        super()
        const el = document.createElement('div')
        el.innerHTML = html
        el.setAttribute('role', 'button')
        el.setAttribute('tabindex', '0')
        el.setAttribute('aria-label', label)
        el.style.cssText = `position:absolute;width:${size}px;height:${size}px;cursor:pointer;z-index:${z}`
        el.addEventListener('click', (e) => {
          e.stopPropagation()
          onOpen()
        })
        el.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onOpen()
          }
        })
        this.el = el
      }
      onAdd() {
        this.getPanes()?.overlayMouseTarget.appendChild(this.el)
      }
      draw() {
        const p = this.getProjection()?.fromLatLngToDivPixel(this.pos)
        if (!p) return
        this.el.style.left = `${p.x - this.size / 2}px`
        this.el.style.top = `${p.y - this.size / 2}px`
      }
      onRemove() {
        this.el.remove()
      }
    }

    const open = (pos: LatLng, html: string) => {
      info.current?.setContent(`<div style="font:14px/1.45 Arial,Helvetica,sans-serif;color:#18233A;padding:2px 4px">${html}</div>`)
      info.current?.setPosition(pos)
      info.current?.open({ map: m })
    }

    const drawn: { setMap: (m: google.maps.Map | null) => void }[] = []
    const bounds = new g.LatLngBounds()
    stops.current = new Map()

    const trail = data.trail.map((p) => ({ lat: p.latitude, lng: p.longitude }))
    if (trail.length > 1) {
      drawn.push(new g.Polyline({ path: trail, map: m, strokeColor: '#ffffff', strokeOpacity: 0.95, strokeWeight: 8, clickable: false, zIndex: 1 }))
      drawn.push(new g.Polyline({ path: trail, map: m, strokeColor: '#1E3A8A', strokeOpacity: 1, strokeWeight: 4, clickable: false, zIndex: 2 }))
    }
    trail.forEach((p) => bounds.extend(p))

    const add = (pos: LatLng, html: string, size: number, label: string, popup: string, z: number) => {
      const mk = new HtmlMarker(pos, html, size, label, () => open(pos, popup), z)
      mk.setMap(m)
      drawn.push(mk)
      bounds.extend(pos)
    }

    const sh = data.shift
    if (sh?.start) {
      add({ lat: sh.start.latitude, lng: sh.start.longitude }, badge('S', '#059669', '#fff'), 30, 'Start of the day',
        `<b>Started the day</b><br>${esc(clock(sh.startedAt))}${sh.start.accuracy ? `<br><span style="color:#5E6A80">within ${Math.round(sh.start.accuracy)} m</span>` : ''}`, 30)
    }
    data.stops.forEach((s, i) => {
      if (s.latitude == null || s.longitude == null) return
      const pos = { lat: s.latitude, lng: s.longitude }
      const pay = s.kind === 'payment'
      const bad = s.status === 'DISPUTED' || s.status === 'VOIDED'
      const html = pay
        ? badge(String(i + 1), bad ? '#fee2e2' : '#f59e0b', bad ? '#b91c1c' : '#172554', bad ? '#dc2626' : '#fff')
        : badge(String(i + 1), '#e2e8f0', '#334155', '#fff')
      const popup = (pay
        ? `<b>${esc(naira(s.amount))}</b> from ${esc(s.saver)}${bad ? ` <span style="color:#b91c1c">(${esc(String(s.status).toLowerCase())})</span>` : ''}`
        : `<b>No payment</b> · ${esc(s.saver)}<br>${esc(s.reason)}`) + `<br><span style="color:#5E6A80">${esc(clock(s.at))}</span>`
      stops.current.set(i, { pos, html: popup })
      add(pos, html, 26, `Stop ${i + 1}: ${pay ? `${naira(s.amount)} from ${s.saver}` : `no payment, ${s.saver}`}`, popup, 20)
    })
    if (sh?.end) {
      add({ lat: sh.end.latitude, lng: sh.end.longitude }, badge('E', '#172554', '#fbbf24', '#fff', '8px'), 30, 'End of the day',
        `<b>Ended the day</b><br>${esc(clock(sh.endedAt))}`, 25)
    }

    if (bounds.isEmpty()) {
      m.setCenter(OTA)
      m.setZoom(13)
    } else {
      m.fitBounds(bounds, 48)
      g.event.addListenerOnce(m, 'idle', () => {
        if ((m.getZoom() ?? 0) > 18) m.setZoom(18)
      })
    }

    return () => {
      info.current?.close()
      drawn.forEach((d) => d.setMap(null))
    }
  }, [data, ready])

  // A timeline row was clicked: go there and show what happened.
  useEffect(() => {
    const m = map.current
    if (focus == null || !m) return
    const s = stops.current.get(focus)
    if (!s) return
    m.panTo(s.pos)
    if ((m.getZoom() ?? 0) < 17) m.setZoom(17)
    info.current?.setContent(`<div style="font:14px/1.45 Arial,Helvetica,sans-serif;color:#18233A;padding:2px 4px">${s.html}</div>`)
    info.current?.setPosition(s.pos)
    info.current?.open({ map: m })
  }, [focus, ready])

  return (
    <div className="relative">
      <div ref={box} className={className} aria-label={`Google map of ${data.agent.name}'s day`} />
      {!ready && <div className="absolute inset-0 animate-pulse bg-gray-100" aria-hidden="true" />}
    </div>
  )
}
