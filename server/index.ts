/**
 * Fake mDNS discovery backend. Do not edit — your submission is run against
 * the original.
 *
 *   bun run server/index.ts        # port 7788
 *
 * Endpoints
 *   GET  /api/devices                     current discovery snapshot
 *   POST /api/devices/:id/auth            { username, password }
 *   GET  /api/devices/:id/snapshot.jpg    still image, or 404
 *
 * Add ?seed=<number> to any request to pin the fleet. Without a seed you get a
 * new random fleet each time the server boots, somewhere between two dozen and
 * seventy-five devices. Devices join and drop roughly every 30 seconds.
 */

import {
	type ServerDevice,
	buildFleet,
	makeFiller,
	mulberry32,
} from './devices';

const PORT = Number(process.env.PORT ?? 7788);
const CHURN_MS = Number(process.env.CHURN_MS ?? 30_000);
/** How long a vanished device is still reported, before it drops off. */
const GRACE_MS = Number(process.env.GRACE_MS ?? 90_000);
const BOOT_SEED = Number(process.env.SEED ?? Math.floor(Math.random() * 1e9));
/** Off unless the grading harness turns it on. */
const CONTROL = process.env.GRADING_CONTROL === '1';

type Fleet = {
	devices: ServerDevice[];
	rand: () => number;
	nextIndex: number;
	lastChurn: number;
};

const fleets = new Map<number, Fleet>();

function getFleet(seed: number): Fleet {
	let fleet = fleets.get(seed);
	if (!fleet) {
		const now = Date.now();
		fleet = {
			devices: buildFleet(seed, now),
			rand: mulberry32(seed ^ 0x9e3779b9),
			nextIndex: 1000,
			lastChurn: now,
		};
		fleets.set(seed, fleet);
	}
	churn(fleet);
	return fleet;
}

/** Devices come and go, the way they do on a real network. */
function churn(fleet: Fleet): void {
	const now = Date.now();
	if (now - fleet.lastChurn < CHURN_MS) return;
	fleet.lastChurn = now;

	// Drop a few online filler devices.
	const online = fleet.devices.filter((d) => d.online && !d.pinned);
	const dropCount = Math.floor(fleet.rand() * 4);
	for (let i = 0; i < dropCount && online.length > 0; i++) {
		const victim = online.splice(
			Math.floor(fleet.rand() * online.length),
			1,
		)[0];
		victim.online = false;
		victim.lastSeen = now;
	}

	// Anything offline past the grace window stops being reported at all.
	fleet.devices = fleet.devices.filter(
		(d) => d.pinned || d.online || now - d.lastSeen < GRACE_MS,
	);

	// And a few new ones show up.
	const addCount = Math.floor(fleet.rand() * 4);
	for (let i = 0; i < addCount; i++) {
		fleet.devices.push(makeFiller(fleet.rand, now, fleet.nextIndex++));
	}

	// Online devices keep being seen.
	for (const d of fleet.devices) if (d.online) d.lastSeen = now;
}

function seedFrom(url: URL): number {
	const raw = url.searchParams.get('seed');
	const parsed = raw === null ? Number.NaN : Number(raw);
	return Number.isFinite(parsed) ? parsed : BOOT_SEED;
}

/** Strip the server-only fields before sending. */
function publicShape(d: ServerDevice) {
	const { authBehaviour, snapshotWorks, pinned, ...rest } = d;
	void authBehaviour;
	void snapshotWorks;
	void pinned;
	return rest;
}

const CORS = {
	'Access-Control-Allow-Origin': '*',
	'Access-Control-Allow-Headers': 'Content-Type',
	'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
};

function json(body: unknown, status = 200): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: { 'Content-Type': 'application/json', ...CORS },
	});
}

/** A placeholder still, deterministic per device. */
function snapshotSvg(d: ServerDevice): string {
	const hue = [...d.id].reduce((a, c) => (a + c.charCodeAt(0)) % 360, 0);
	const label = d.nickname?.trim() || d.ip;
	return `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="180">
	<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
		<stop offset="0%" stop-color="hsl(${hue} 45% 32%)"/>
		<stop offset="100%" stop-color="hsl(${(hue + 40) % 360} 40% 14%)"/>
	</linearGradient></defs>
	<rect width="320" height="180" fill="url(#g)"/>
	<text x="16" y="164" font-family="ui-monospace,monospace" font-size="13"
		fill="rgba(255,255,255,0.85)">${label.replace(/[<&>]/g, '')}</text>
</svg>`;
}

let server: ReturnType<typeof Bun.serve>;
try {
	server = Bun.serve({
		port: PORT,
		async fetch(req) {
			const url = new URL(req.url);
			if (req.method === 'OPTIONS')
				return new Response(null, { headers: CORS });

			const fleet = getFleet(seedFrom(url));

			if (
				CONTROL &&
				url.pathname === '/api/_control/churn' &&
				req.method === 'POST'
			) {
				fleet.lastChurn = 0;
				churn(fleet);
				return json({
					ok: true,
					total: fleet.devices.length,
					offline: fleet.devices.filter((d) => !d.online).length,
				});
			}

			if (url.pathname === '/api/devices' && req.method === 'GET') {
				return json({ devices: fleet.devices.map(publicShape) });
			}

			const authMatch = url.pathname.match(/^\/api\/devices\/([^/]+)\/auth$/);
			if (authMatch && req.method === 'POST') {
				const device = fleet.devices.find((d) => d.id === authMatch[1]);
				if (!device) return json({ error: 'No such device' }, 404);

				let body: { username?: string; password?: string } = {};
				try {
					body = (await req.json()) as typeof body;
				} catch {
					return json({ error: 'Malformed request body' }, 400);
				}

				if (device.authBehaviour === 'slow') {
					await new Promise((r) => setTimeout(r, 3500));
				}

				const correct =
					body.username === 'admin' &&
					body.password === 'admin' &&
					device.authBehaviour !== 'always-fails';

				if (!correct) {
					device.authState = 'failed';
					return json({ error: 'Unauthorized' }, 401);
				}

				device.authState = 'ok';
				// This one answers 200 with a body that isn't the documented shape.
				if (device.authBehaviour === 'malformed') {
					return json({ status: 'OK', authenticated: 'yes' });
				}
				return json({ ok: true });
			}

			const snapMatch = url.pathname.match(
				/^\/api\/devices\/([^/]+)\/snapshot/,
			);
			if (snapMatch && req.method === 'GET') {
				const device = fleet.devices.find((d) => d.id === snapMatch[1]);
				if (!device || !device.snapshotWorks) {
					return json({ error: 'No snapshot available' }, 404);
				}
				return new Response(snapshotSvg(device), {
					headers: { 'Content-Type': 'image/svg+xml', ...CORS },
				});
			}

			return json({ error: 'Not found' }, 404);
		},
	});
} catch (err) {
	if (err instanceof Error && err.message.includes('port')) {
		console.error(
			`\nPort ${PORT} is already in use — most likely a discovery backend still running from an earlier session.\nStop that one, or start this on another port:\n\n  PORT=7789 bun run server   (macOS, Linux)\n  $env:PORT=7789; bun run server   (PowerShell)\n  set PORT=7789 && bun run server  (cmd)\n`,
		);
		process.exit(1);
	}
	throw err;
}

const count = getFleet(BOOT_SEED).devices.length;
console.log(`discovery backend  http://localhost:${server.port}`);
console.log(
	`seed ${BOOT_SEED} — ${count} devices, churning every ${CHURN_MS / 1000}s`,
);
