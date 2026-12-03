'use client'
// One agent's day on a map: where they started, the trail they walked,
// every payment and "no payment" visit in order, and where they ended.
// Loaded only in the browser (see next/dynamic in the agent page).
import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { AgentDay } from '../../lib/field'
import { clock, naira } from '../../lib/field'

const OTA: [number, number] = [6.6804, 3.2356]

const pin = (html: string, size = 28) =>
  L.divIcon({ html, className: 'owode-pin', iconSize: [size, size], iconAnchor: [size / 2, size / 2], popupAnchor: [0, -size / 2] })

const badge = (text: string, bg: string, fg: string, ring = '#fff', shape = '50%') =>
  `<div style="width:100%;height:100%;border-radius:${shape};background:${bg};color:${fg};border:2px solid ${ring};box-shadow:0 1px 4px rgba(15,23,42,.35);display:flex;align-items:center;justify-content:center;font:700 12px/1 Arial,Helvetica,sans-serif">${text}</div>`

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export default function DayMap({ data, focus, className }: { data: AgentDay; focus: number | null; className?: string }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const markers = useRef<Map<number, L.Marker>>(new Map())

  useEffect(() => {
    if (!box.current) return
    const m = L.map(box.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false })
    map.current = m
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m)
    m.on('focus', () => m.scrollWheelZoom.enable())
    m.on('blur', () => m.scrollWheelZoom.disable())
    return () => {
      m.remove()
      map.current = null
    }
  }, [])

  useEffect(() => {
    const m = map.current
    if (!m) return
    const layer = L.layerGroup().addTo(m)
    markers.current = new Map()
    const bounds: L.LatLngExpression[] = []

    const trail = data.trail.map((p) => [p.latitude, p.longitude] as [number, number])
    if (trail.length > 1) {
      L.polyline(trail, { color: '#ffffff', weight: 8, opacity: 0.9 }).addTo(layer)
      L.polyline(trail, { color: '#1e3a8a', weight: 4, opacity: 0.9 }).addTo(layer)
    }
    bounds.push(...trail)

    const sh = data.shift
    if (sh?.start) {
      const ll: [number, number] = [sh.start.latitude, sh.start.longitude]
      L.marker(ll, { icon: pin(badge('S', '#059669', '#fff'), 30), zIndexOffset: 500 })
        .bindPopup(`<b>Started the day</b><br>${esc(clock(sh.startedAt))}${sh.start.accuracy ? `<br><span style="color:#64748b">within ${Math.round(sh.start.accuracy)} m</span>` : ''}`)
        .addTo(layer)
      bounds.push(ll)
    }

    data.stops.forEach((s, i) => {
      if (s.latitude == null || s.longitude == null) return
      const ll: [number, number] = [s.latitude, s.longitude]
      const pay = s.kind === 'payment'
      const bad = s.status === 'DISPUTED' || s.status === 'VOIDED'
      const html = pay
        ? badge(String(i + 1), bad ? '#fee2e2' : '#f59e0b', bad ? '#b91c1c' : '#172554', bad ? '#dc2626' : '#fff')
        : badge(String(i + 1), '#e2e8f0', '#334155', '#fff')
      const body = pay
        ? `<b>${esc(naira(s.amount))}</b> from ${esc(s.saver)}${bad ? ` <span style="color:#b91c1c">(${esc(String(s.status).toLowerCase())})</span>` : ''}`
        : `<b>No payment</b> · ${esc(s.saver)}<br>${esc(s.reason)}`
      const mk = L.marker(ll, { icon: pin(html, 26), zIndexOffset: 300 }).bindPopup(`${body}<br><span style="color:#64748b">${esc(clock(s.at))}</span>`).addTo(layer)
      markers.current.set(i, mk)
      bounds.push(ll)
    })

    if (sh?.end) {
      const ll: [number, number] = [sh.end.latitude, sh.end.longitude]
      L.marker(ll, { icon: pin(badge('E', '#172554', '#fbbf24', '#fff', '8px'), 30), zIndexOffset: 400 })
        .bindPopup(`<b>Ended the day</b><br>${esc(clock(sh.endedAt))}`)
        .addTo(layer)
      bounds.push(ll)
    }

    if (bounds.length > 1) m.fitBounds(L.latLngBounds(bounds), { padding: [36, 36], maxZoom: 17 })
    else if (bounds.length === 1) m.setView(bounds[0], 16)
    else m.setView(OTA, 13)
    return () => {
      layer.remove()
    }
  }, [data])

  useEffect(() => {
    if (focus == null) return
    const mk = markers.current.get(focus)
    if (mk && map.current) {
      map.current.flyTo(mk.getLatLng(), Math.max(map.current.getZoom(), 16), { duration: 0.6 })
      mk.openPopup()
    }
  }, [focus])

  return <div ref={box} className={className} aria-label={`Map of ${data.agent.name}'s day`} />
}
