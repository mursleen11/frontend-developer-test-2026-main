/**
 * Package this repo for submission.
 *
 *   bun run package
 *
 * Writes the zip into this folder, excluding node_modules, dist and any
 * earlier zip, and keeping .git so we can read your commit history. No
 * dependencies, so it works the same on macOS, Linux and Windows.
 */
import { readdirSync, statSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const SKIP = new Set(['node_modules', 'dist', '.DS_Store']);
/** Never package an earlier submission zip into a new one. */
const SKIP_EXT = ['.zip'];

/** Name the zip after you, so ours don't all arrive called the same thing. */
async function submitterSlug(): Promise<string> {
	const fromFlag = process.argv.indexOf('--name');
	const raw =
		fromFlag !== -1
			? process.argv[fromFlag + 1]
			: await (async () => {
					try {
						const git = Bun.spawn(['git', 'config', 'user.name'], {
							cwd: ROOT,
							stdout: 'pipe',
							stderr: 'ignore',
						});
						return (await new Response(git.stdout).text()).trim();
					} catch {
						return '';
					}
				})();
	const slug = (raw ?? '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '');
	return slug || 'submission';
}

const OUT = resolve(ROOT, `${await submitterSlug()}-device-manager.zip`);

function walk(dir: string, prefix = ''): string[] {
	const found: string[] = [];
	for (const name of readdirSync(dir)) {
		if (SKIP.has(name)) continue;
		if (SKIP_EXT.some((ext) => name.toLowerCase().endsWith(ext))) continue;
		const abs = join(dir, name);
		const rel = prefix ? `${prefix}/${name}` : name;
		if (statSync(abs).isDirectory()) found.push(...walk(abs, rel));
		else found.push(rel);
	}
	return found;
}

/** MS-DOS date and time, as the zip format wants them. */
function dosStamp(d: Date): { time: number; date: number } {
	return {
		time: (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1),
		date:
			((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate(),
	};
}

type Entry = {
	name: Uint8Array;
	crc: number;
	size: number;
	offset: number;
	time: number;
	date: number;
};

const encoder = new TextEncoder();
const parts: Uint8Array[] = [];
const entries: Entry[] = [];
let offset = 0;

function push(bytes: Uint8Array): void {
	parts.push(bytes);
	offset += bytes.length;
}

for (const rel of walk(ROOT).sort()) {
	const bytes = new Uint8Array(await Bun.file(join(ROOT, rel)).arrayBuffer());
	const name = encoder.encode(rel);
	const crc = Bun.hash.crc32(bytes) >>> 0;
	const { time, date } = dosStamp(new Date(statSync(join(ROOT, rel)).mtime));

	entries.push({ name, crc, size: bytes.length, offset, time, date });

	// Local file header. Stored, not deflated — simpler, and small enough.
	const header = new DataView(new ArrayBuffer(30));
	header.setUint32(0, 0x04034b50, true);
	header.setUint16(4, 20, true);
	header.setUint16(8, 0, true); // method 0 = stored
	header.setUint16(10, time, true);
	header.setUint16(12, date, true);
	header.setUint32(14, crc, true);
	header.setUint32(18, bytes.length, true);
	header.setUint32(22, bytes.length, true);
	header.setUint16(26, name.length, true);
	push(new Uint8Array(header.buffer));
	push(name);
	push(bytes);
}

const centralStart = offset;
for (const e of entries) {
	const cd = new DataView(new ArrayBuffer(46));
	cd.setUint32(0, 0x02014b50, true);
	cd.setUint16(4, 20, true);
	cd.setUint16(6, 20, true);
	cd.setUint16(10, 0, true);
	cd.setUint16(12, e.time, true);
	cd.setUint16(14, e.date, true);
	cd.setUint32(16, e.crc, true);
	cd.setUint32(20, e.size, true);
	cd.setUint32(24, e.size, true);
	cd.setUint16(28, e.name.length, true);
	cd.setUint32(42, e.offset, true);
	push(new Uint8Array(cd.buffer));
	push(e.name);
}

const end = new DataView(new ArrayBuffer(22));
end.setUint32(0, 0x06054b50, true);
end.setUint16(8, entries.length, true);
end.setUint16(10, entries.length, true);
end.setUint32(12, offset - centralStart, true);
end.setUint32(16, centralStart, true);
push(new Uint8Array(end.buffer));

await Bun.write(OUT, new Blob(parts));
const mb = (statSync(OUT).size / 1024 / 1024).toFixed(1);
console.log(`${basename(OUT)} — ${entries.length} files, ${mb} MB`);
console.log(OUT);
