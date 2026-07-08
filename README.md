# Life Morals Quotes API

A small Express API that serves life-moral quotes. Every `/quote` call gives a fresh quote (never the same twice in a row), and `/quote-of-the-day` stays the same all day and rotates at midnight UTC.

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| GET | `/` | API info |
| GET | `/quote` | A random quote, never repeated back-to-back |
| GET | `/quote-of-the-day` | Same quote all day, changes daily |
| GET | `/quotes` | The full list of quotes |
| GET | `/quotes?long=true` | Only the longer quotes |
| GET | `/health` | Health check |

### Example

```bash
curl https://<your-app>.onrender.com/quote
```

```json
{
  "quote": "Fall seven times, stand up eight.",
  "moral": "Resilience matters more than avoiding failure.",
  "author": "Japanese Proverb"
}
```

## Run locally

```bash
npm install
npm start
# http://localhost:3000
```

## Deploy to Render

**Option A — Blueprint (recommended):** this repo includes `render.yaml`. In Render, choose *New > Blueprint* and point it at this repo.

**Option B — Manual web service:**
- Environment: `Node`
- Build command: `npm install`
- Start command: `npm start`

The app binds to `process.env.PORT`, which Render sets automatically.
