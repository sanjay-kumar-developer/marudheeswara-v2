# Windows quick start (Node.js 24)

Extract the archive to a new folder. Open PowerShell in the folder containing
`package.json`. Stop any old Marudheeswara dev server first.

```powershell
node -v
powershell -ExecutionPolicy Bypass -File .\START-DEMO.ps1
```

Open **http://localhost:4000** for the website and **http://localhost:4000/admin**
for the staff panel. The script generates a random local admin password on
first launch and prints it; it is also stored in `server/.env`. Do not share
that file. It uses the included prebuilt frontend, so only the server's
dependencies are needed for this demo. First-time server installation needs
internet; if the same locked server dependencies are already present, it
skips installation. Keep the terminal running.

For a purely visual demo without an API, upload the included `dist/` folder
to Netlify. Booking becomes WhatsApp-only and the live admin will not work.
Do not open `dist/index.html` as a file; it needs HTTP hosting.

## Development

```powershell
npm ci
npm --prefix server ci
npm run dev:all
```

Vite: http://localhost:3000, with the server on port 4000.
Set up `server/.env` using the quick-start script first, or copy and configure
`server/.env.example`. `npm run seed` is non-destructive. Never use
`node server/seed.js --fresh` against a database you want to keep.

To preserve an existing installation, back up and copy your previous
`server/.env` and SQLite data folder when its server is stopped. If you
reuse a root `.env` for a verified contact number, run `npm run build`.
Do not copy dependencies built for another OS.

See README.md for production requirements.
