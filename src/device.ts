import { useEffect, useState } from 'react';
import type { Device } from './types';

/**
 * Normalising the fields discovery hands us. Nothing here guesses: a value
 * that is missing, null or blank is reported as absent, never invented.
 */

/** Trimmed string, or null for undefined / null / blank. Numbers allowed. */
export function text(value: unknown): string | null {
	if (value === null || value === undefined) return null;
	const s = String(value).trim();
	return s === '' ? null : s;
}

export function isCamera(d: Device): boolean {
	return d.kind === 'camera';
}

export function nickname(d: Device): string | null {
	return text(d.nickname);
}

export function zone(d: Device): string | null {
	return text(d.group);
}

export type Firmware = { version: string; prerelease: boolean } | null;

/** `v1.2.3` and `1.2.3` are the same version; `1.2.3-beta` is a pre-release. */
export function firmware(d: Device): Firmware {
	const raw = text(d.firmware);
	if (!raw) return null;
	const version = raw.replace(/^v(?=\d)/i, '');
	return { version, prerelease: /^\d+(\.\d+)*-/.test(version) };
}

/** Every IP reported by more than one device: a DHCP conflict, or stale cache. */
export function conflictingIps(devices: Device[]): Map<string, Device[]> {
	const byIp = new Map<string, Device[]>();
	for (const d of devices) {
		const list = byIp.get(d.ip);
		if (list) list.push(d);
		else byIp.set(d.ip, [d]);
	}
	for (const [ip, list] of byIp) if (list.length < 2) byIp.delete(ip);
	return byIp;
}

export function ago(timestamp: number, now: number): string {
	const s = Math.max(0, Math.round((now - timestamp) / 1000));
	if (s < 5) return 'just now';
	if (s < 60) return `${s}s ago`;
	const m = Math.floor(s / 60);
	if (m < 60) return `${m} min ago`;
	const h = Math.floor(m / 60);
	if (h < 48) return `${h} h ago`;
	return `${Math.floor(h / 24)} days ago`;
}

/** Natural sort, so "Lecture Capture 2" comes before "Lecture Capture 10". */
const collator = new Intl.Collator(undefined, {
	numeric: true,
	sensitivity: 'base',
});

function ipKey(ip: string): string {
	return ip
		.split('.')
		.map((p) => p.padStart(3, '0'))
		.join('.');
}

/**
 * A stable order that does not shuffle when a device drops or rejoins:
 * starred first, then by name, unnamed devices last, then by IP.
 */
export function compareDevices(a: Device, b: Device): number {
	if (Boolean(a.favorite) !== Boolean(b.favorite)) return a.favorite ? -1 : 1;
	const an = nickname(a);
	const bn = nickname(b);
	if (an && bn) {
		const byName = collator.compare(an, bn);
		if (byName !== 0) return byName;
	} else if (an || bn) {
		return an ? -1 : 1;
	}
	return ipKey(a.ip).localeCompare(ipKey(b.ip)) || a.id.localeCompare(b.id);
}

export function compareZones(a: string | null, b: string | null): number {
	if (a === b) return 0;
	if (a === null) return 1;
	if (b === null) return -1;
	return collator.compare(a, b);
}

export function matches(d: Device, needle: string): boolean {
	if (!needle) return true;
	const fw = firmware(d);
	return [d.ip, d.nickname, d.group, d.model, d.serial, d.mac, fw?.version]
		.map((v) => text(v)?.toLowerCase())
		.some((v) => v?.includes(needle));
}

/** A clock that ticks, so "40s ago" keeps moving between polls. */
export function useNow(intervalMs = 1000): number {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const t = setInterval(() => setNow(Date.now()), intervalMs);
		return () => clearInterval(t);
	}, [intervalMs]);
	return now;
}

/**
 * When each device first appeared during this session. Devices present in
 * the first sweep are recorded as 0, so only genuine arrivals read as new.
 */
export function useFirstSeen(
	devices: Device[],
	ready: boolean,
): Map<string, number> {
	const [seen, setSeen] = useState<Map<string, number>>(() => new Map());
	useEffect(() => {
		if (!ready) return;
		setSeen((prev) => {
			const initial = prev.size === 0;
			let next: Map<string, number> | null = null;
			for (const d of devices) {
				if (prev.has(d.id)) continue;
				next ??= new Map(prev);
				next.set(d.id, initial ? 0 : Date.now());
			}
			return next ?? prev;
		});
	}, [devices, ready]);
	return seen;
}
