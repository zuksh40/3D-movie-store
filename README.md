# 3D-movie-store

A video rental store you can walk through in the browser, built with Next.js, three.js and react-three-fiber.

- Over 2,000 titles, none shown twice: 13 movie sections, 8 series sections and an aisle of Academy Award winners
- Aisles laid out as a grid, so side aisles lead on to further ones and loop back
- A TV series wing with its own look: oak shelves, neon signs and round lamps
- A winners' gallery that ends at a door into a room about the latest Best Picture
- Pick up a case to turn it around, open it, and read about the title, including its awards
- Big posters for the best-rated titles of each section

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). All the shelf posters are downloaded before the store opens, so the first visit takes a little while. The development server is slower than a production build (`npm run build`, then `npm start`).

## Controls

| Action | Control |
|---|---|
| Capture the mouse and look around | Click the store |
| Walk | W A S D |
| Run | Shift |
| Inspect a movie | Aim at its case and click |
| Turn the case | Drag, or ← → |
| Open or close the case | O |
| Put it back, or release the mouse | Esc |

The store needs a keyboard and mouse; there are no touch controls.

## Movie data

Without any setup, the store shows generated covers with made-up titles. To show real movies from [TMDB](https://www.themoviedb.org/), get an API Read Access Token from your TMDB account settings, add it to `.env.local`, and restart the dev server:

```
TMDB_ACCESS_TOKEN=your_token_here
```

`.env.local` is ignored by git, and the token is only used on the server. When you deploy, set `TMDB_ACCESS_TOKEN` in your host's environment variables. Check TMDB's terms of use, including attribution, before publishing the site.

The movies are popular titles rated up to R in the US, and the series are popular well-rated ones, so some are meant for adults. The filters are in `app/api/movies/route.ts`.

TMDB has no awards data. The winners of ten categories, from the 2007 to the 2026 ceremony, are listed in `app/lib/awards.ts`, taken from Wikipedia's page for each ceremony. Add each new ceremony there; the room at the end of the aisle follows the newest Best Picture. The aisle holds 160 films. "Academy Awards" is a trademark of the Academy of Motion Picture Arts and Sciences, so check the rules for using it before publishing the site.

In the winner's room, the winning film's case rests on a velvet cushion in the middle, and can be picked up like any other. The figure in the corner shows the lead as the film's artwork does: the body, hair and rifle are modelled in code, and the face is TMDB's portrait of the actor laid over the sculpted head (`app/components/CharacterFigure.tsx`, `characterShapes.ts`). It is made for this winner only: a new one needs new clothes, and the measurements of its portrait added to `PORTRAITS`. To use a sculpted or scanned model instead, put it at `public/models/lead-character.glb` and set `CUSTOM_MODEL`. A real person's likeness has rights of its own, so check them before publishing the site.

## Keeping it smooth

- Every part of the store is drawn once behind the loading screen, so nothing is prepared while walking.
- Ceiling light is worked out at the corners of shapes. Cut any new large surface into pieces with `lightSegments` from `lighting.tsx`.
- Use `StoreSurface` for materials, so that surfaces that look alike share one. Say so with `copies` on instanced shapes.
- Things that never move are frozen once the store is ready. Mark anything animated with `userData={{ moves: true }}`.
- Keep values that change often out of the state of `Store`, as the crosshair's target is in `aim.ts`.
- Judge speed with a production build (`npm run build`, then `npm start`).

## Where things are

| File | What it holds |
|---|---|
| `app/components/dimensions.ts` | Measurements and the floor plan |
| `app/components/themes.ts` | How the movie, series and winners' wings look |
| `app/components/WinnerRoom.tsx` | The room of the latest Best Picture |
| `app/components/decorShapes.ts` | The lamps and props that give each section its mood |
| `app/lib/awards.ts` | The list of award winners |
| `app/components/lighting.tsx` | Ceiling light, calculated in a shader instead of with real lights |
| `app/components/atlas.ts` | Packs all shelf posters into a few large textures |
| `app/components/MovieCases.tsx` | The movie cases on the shelves |
| `app/components/Gondola.tsx`, `Room.tsx`, `Features.tsx` | Shelving, the room and signs, the big posters |
| `app/components/InspectView.tsx`, `Case3D.tsx` | The inspect screen and the case you hold |
| `app/api/movies` | Movie lists and details from TMDB |
