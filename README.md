# 3D-movie-store

A video rental store you can walk through in the browser, built with Next.js, three.js and react-three-fiber.

- 840 movies in 7 sections: Action, Comedy, Romance, Horror, Animation, Sci-Fi and Thriller
- A main aisle with two junctions, each opening to an aisle on either side
- Pick up a case to turn it around, open it, and read about the movie
- Big posters for the best-rated movies of each section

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

The movies are popular titles rated up to R in the US, so some are meant for adults. The filter is in `app/api/movies/route.ts`.

## Where things are

| File | What it holds |
|---|---|
| `app/components/dimensions.ts` | Measurements and the floor plan |
| `app/components/lighting.tsx` | Ceiling light, calculated in a shader instead of with real lights |
| `app/components/atlas.ts` | Packs all shelf posters into a few large textures |
| `app/components/MovieCases.tsx` | The movie cases on the shelves |
| `app/components/Gondola.tsx`, `Room.tsx`, `Features.tsx` | Shelving, the room and signs, the big posters |
| `app/components/InspectView.tsx`, `Case3D.tsx` | The inspect screen and the case you hold |
| `app/api/movies` | Movie lists and details from TMDB |
