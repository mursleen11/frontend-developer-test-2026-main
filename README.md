# Device Manager — frontend exercise

This is our device discovery screen. It works, and it is bad.

**Make it good.**

---

## Running it

Download this as a ZIP rather than forking or cloning — we would rather see
your own commit history than a fork of ours.

You need [Bun](https://bun.sh) to run this application's frontend and backend.

Start by installing:

```bash
bun install
```

To run the server:

```bash
bun run server
```

To run the frontend:

```bash
bun run dev
```

Open <http://localhost:5173>. Most devices log in with `admin` / `admin`.

---

## What you're looking at

A fake mDNS sweep of a venue's network. Each boot discovers somewhere between
two dozen and seventy-five devices, and devices join and drop roughly every
thirty seconds, the way they do on a real network.

Every field the backend returns is listed below:

| Field | |
|---|---|
| `ip` | |
| `nickname` | what the installer named it, if they named it |
| `group` | a room or zone, if someone set one |
| `model` | our model code |
| `serial` | |
| `mac` | |
| `firmware` | |
| `favorite` | starred by the operator |
| `snapshot` | whether a still is available at `/api/devices/:id/snapshot.jpg` |
| `online` | answering discovery right now |
| `lastSeen` | epoch milliseconds |
| `authState` | `unknown`, `ok` or `failed` |
| `kind` | `camera` for cameras. Other values happen. |

The data comes off real hardware and real manufacturer APIs, and it is not
clean.

## Scope

**Spend about an hour.** We want to see what you would do with this interface.

You may restructure the component however you like, add any library you like,
and change the layout completely. There is no house style to match here; we
want to see yours.

**Don't change `server/` or `src/types.ts`.** Your submission is run against
the originals.

Not required, and not scored: settings pages, routing, tests, a backend of your
own.

## Submitting

Fill in `SUBMISSION.md` first.

Then package the repo:

```bash
bun run package
```

That writes a zip into this folder, named after you if git knows your name —
otherwise pass it: `bun run package --name "Your Name"`. It excludes
`node_modules` and `dist`, and keeps your `.git` history.

Upload the zip to Google Drive, set sharing so that **anyone with the link can
view**, and submit the link here:

**https://forms.gle/YPATZtfQqkxXw5mW9**

Please commit as you go rather than squashing at the end. We find the history
more interesting than the final diff.
