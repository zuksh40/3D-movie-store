import type { Movie } from '../lib/movies'
import { useAimed, type AimStore } from './aim'

// the dot in the middle of the screen, with the name of whatever it points at
export default function Crosshair({ aim, movies }: { aim: AimStore; movies: Movie[] | undefined }) {
  const aimed = useAimed(aim)
  const movie = aimed === null ? undefined : movies?.[aimed]

  return (
    <>
      <div
        style={{
          position: 'absolute', top: '50%', left: '50%', width: movie ? 10 : 6, height: movie ? 10 : 6,
          transform: 'translate(-50%, -50%)', borderRadius: '50%', pointerEvents: 'none',
          background: movie ? '#ffd45e' : 'rgba(255, 255, 255, 0.6)',
        }}
      />
      {movie && (
        <div
          style={{
            position: 'absolute', top: 'calc(50% + 18px)', left: 0, right: 0, textAlign: 'center',
            color: '#fff', fontFamily: 'sans-serif', textShadow: '0 1px 4px #000', pointerEvents: 'none',
          }}
        >
          {movie.title}
          {movie.awards && ` \u00b7 \u2605 ${movie.awards.length} Academy Award${movie.awards.length > 1 ? 's' : ''}`}
          {' \u00b7 click to inspect'}
        </div>
      )}
    </>
  )
}
