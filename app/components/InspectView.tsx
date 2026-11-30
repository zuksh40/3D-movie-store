import { Environment, Lightformer } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import * as THREE from 'three'
import { emptyDetails, isSeries, type Movie, type MovieDetails } from '../lib/movies'
import Case3D, { type Spin } from './Case3D'
import { tapeCode } from './posters'
import { SECTION_STYLE } from './textures'

const MAX_TILT = 1.2

// a copy of the ceiling above the aisle, seen only as reflections in the glossy plastic
function CeilingReflections() {
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#07080a']} />
      {[-3.5, 0, 3.5].map((z) => (
        <Lightformer key={z} form="rect" intensity={5} color="#fff6e4" position={[0, 3.2, z + 1.5]} scale={[1.6, 1.1, 1]} target={[0, 0, 0]} />
      ))}
      <Lightformer form="rect" intensity={1.8} color="#fff1d8" position={[-3, 1.4, 3]} scale={[0.35, 3, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={1.2} color="#cfe0ff" position={[3.4, 0.2, 2]} scale={[0.25, 2.4, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={0.7} color="#ffb070" position={[2, 1, -3]} scale={[2, 0.6, 1]} target={[0, 0, 0]} />
    </Environment>
  )
}

function useMovieDetails(movie: Movie) {
  const [loaded, setLoaded] = useState<{ id: string; details: MovieDetails } | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch(`/api/movies/${encodeURIComponent(movie.id)}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(`Details request failed with status ${res.status}`)
        return res.json() as Promise<MovieDetails>
      })
      .then((details) => setLoaded({ id: movie.id, details }))
      .catch(() => {
        if (!controller.signal.aborted) setLoaded({ id: movie.id, details: emptyDetails })
      })
    return () => controller.abort()
  }, [movie.id])

  const ready = loaded?.id === movie.id
  return { ready, details: ready ? loaded.details : emptyDetails }
}

// on-screen text of a video tape: elapsed time since the case was picked up
function Timecode() {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  const pad = (n: number) => String(n).padStart(2, '0')
  return <>SP {Math.floor(seconds / 3600)}:{pad(Math.floor(seconds / 60) % 60)}:{pad(seconds % 60)}</>
}

const buttonStyle: CSSProperties = {
  padding: '9px 16px', cursor: 'pointer', background: 'transparent', color: 'inherit', font: 'inherit',
  border: '1px solid rgba(255, 255, 255, 0.55)', textTransform: 'uppercase',
}

function InfoRow({ label, value }: { label: string; value: string }) {
  if (!value) return null
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '72px 1fr', gap: 8, marginTop: 7 }}>
      <dt style={{ opacity: 0.6 }}>{label}</dt>
      <dd style={{ textTransform: 'uppercase' }}>{value}</dd>
    </div>
  )
}

export default function InspectView({ movie, index, onClose }: { movie: Movie; index: number; onClose: () => void }) {
  const spin = useRef<Spin>({ x: 0.05, y: -0.45, dragging: false, touched: false })
  const closeButton = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const { ready, details } = useMovieDetails(movie)

  const toggleOpen = useCallback(() => {
    // stops the idle spin, so the case stays where it is put
    spin.current.touched = true
    spin.current.x = 0.08
    setOpen((value) => !value)
  }, [])

  useEffect(() => {
    closeButton.current?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') onClose()
      if (e.code === 'KeyO' && !e.repeat) toggleOpen()
      const turn = e.code === 'ArrowLeft' ? -0.3 : e.code === 'ArrowRight' ? 0.3 : 0
      if (turn) {
        spin.current.touched = true
        spin.current.y += turn
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, toggleOpen])

  const stopDrag = () => {
    spin.current.dragging = false
  }

  const series = isSeries(movie)
  const seasons = details.seasons ? `${details.seasons} ${details.seasons === 1 ? 'season' : 'seasons'}` : ''
  const runtime = details.runtime && !series ? `${Math.floor(details.runtime / 60)}:${String(details.runtime % 60).padStart(2, '0')}` : ''

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={movie.title}
      style={{
        position: 'absolute', inset: 0, overflow: 'hidden',
        background: 'rgba(4, 5, 8, 0.5)', backdropFilter: 'blur(9px)', WebkitBackdropFilter: 'blur(9px)',
        color: '#f2f4f7', fontFamily: "'Courier New', ui-monospace, monospace", letterSpacing: 1,
        textShadow: '2px 0 rgba(255, 40, 80, 0.35), -2px 0 rgba(40, 190, 255, 0.35)',
      }}
    >
      {/* faint scan lines, as on an old television */}
      <div
        style={{
          position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.35,
          background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.35) 0 1px, transparent 1px 3px)',
        }}
      />

      <div style={{ position: 'relative', display: 'flex', flexWrap: 'wrap', height: '100%', overflow: 'auto', padding: '64px 32px 24px', gap: 16, alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{ flex: '1 1 380px', height: '100%', minHeight: 340, cursor: 'grab', touchAction: 'none' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId)
            spin.current.dragging = true
            spin.current.touched = true
          }}
          onPointerMove={(e) => {
            if (!spin.current.dragging) return
            spin.current.y += e.movementX * 0.01
            spin.current.x = THREE.MathUtils.clamp(spin.current.x + e.movementY * 0.01, -MAX_TILT, MAX_TILT)
          }}
          onPointerUp={stopDrag}
          onPointerCancel={stopDrag}
        >
          <Canvas camera={{ fov: 36, position: [0, 0, 4.6] }} dpr={[1, 1.5]}>
            <ambientLight intensity={0.45} />
            <directionalLight position={[1, 4, 3]} intensity={1.1} color="#fff3df" />
            <CeilingReflections />
            <Case3D movie={movie} details={details} index={index} spin={spin} open={open} />
          </Canvas>
        </div>

        <div style={{ flex: '0 1 390px', fontSize: 14, lineHeight: 1.45 }}>
          <p style={{ opacity: 0.65, fontSize: 12 }}>TAPE INFO · {tapeCode(movie)}</p>
          <h2 style={{ fontSize: 26, lineHeight: 1.15, marginTop: 6, textTransform: 'uppercase' }}>{movie.title}</h2>
          {details.tagline && <p style={{ marginTop: 6, fontStyle: 'italic', opacity: 0.8 }}>{details.tagline}</p>}
          <div style={{ borderTop: '2px dashed rgba(255, 255, 255, 0.45)', margin: '12px 0 4px' }} />
          <dl>
            <InfoRow label="YEAR" value={[movie.year, series ? seasons : runtime].filter(Boolean).join(' · ')} />
            <InfoRow label="GENRE" value={details.genres.join(' · ') || SECTION_STYLE[movie.category].label} />
            <InfoRow label={series ? 'CREATOR' : 'DIR.'} value={details.directors.join(', ')} />
            <InfoRow label="CAST" value={details.cast.join(', ')} />
            <InfoRow label="RATING" value={movie.rating === null ? '' : `★ ${movie.rating.toFixed(1)} / 10`} />
          </dl>
          {movie.awards && (
            <section
              aria-label="Academy Awards"
              style={{ marginTop: 12, padding: '10px 12px', border: '1px solid #c9a54a', color: '#ffe7a3', maxHeight: '12.5em', overflow: 'auto' }}
            >
              <h3 style={{ fontSize: 13 }}>
                ★ WON {movie.awards.length} ACADEMY {movie.awards.length === 1 ? 'AWARD' : 'AWARDS'} · CEREMONY {movie.awards[0].year}
              </h3>
              <ul style={{ listStyle: 'none', marginTop: 6, fontSize: 12.5 }}>
                {movie.awards.map((award) => (
                  <li key={award.label} style={{ marginTop: 5 }}>
                    <strong style={{ textTransform: 'uppercase' }}>{award.label}</strong>
                    <br />
                    <span style={{ color: '#f2f4f7' }}>{award.winner}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <p style={{ marginTop: 14, opacity: 0.85, maxHeight: movie.awards ? '5.8em' : '9.5em', overflow: 'auto' }}>
            {movie.overview || 'No description available.'}
          </p>
          {!ready && <p style={{ marginTop: 8, opacity: 0.55 }}>READING TAPE…</p>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 18 }}>
            <button style={buttonStyle} onClick={toggleOpen}>
              {open ? 'Close case (O)' : 'Open case (O)'}
            </button>
            <button ref={closeButton} style={buttonStyle} onClick={onClose}>Put it back (Esc)</button>
          </div>
          <p style={{ marginTop: 12, fontSize: 12, opacity: 0.55 }}>
            Drag or use ← → to turn the case. After putting it back, click the store to keep walking.
          </p>
        </div>
      </div>

      <div style={{ position: 'absolute', top: 20, left: 28, pointerEvents: 'none' }}>
        <div style={{ fontSize: 24, fontWeight: 'bold' }}>PLAY ▶</div>
        <div style={{ fontSize: 12, marginTop: 4, opacity: 0.75 }}>◄ {SECTION_STYLE[movie.category].label} ►</div>
      </div>
      <div style={{ position: 'absolute', top: 20, right: 28, fontSize: 20, fontWeight: 'bold', pointerEvents: 'none' }}>
        <Timecode />
      </div>
    </div>
  )
}
