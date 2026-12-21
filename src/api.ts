import { useCallback, useEffect, useRef, useState } from 'react';
import type { Device } from './types';

const POLL_MS = 30_000;

export type DiscoveryState = {
	devices: Device[];
	/** True until the first sweep has answered, successfully or not. */
	loading: boolean;
	/** A sweep is in flight (first load or a later poll). */
	refreshing: boolean;
	/** The last sweep failed. `devices` still holds the last good result. */
	error: string | null;
	/** Client time of the last successful sweep. */
	lastUpdated: number | null;
	nextPollAt: number | null;
	refresh: () => void;
};

export function useDiscovery(): DiscoveryState {
	const [devices, setDevices] = useState<Device[]>([]);
	const [loading, setLoading] = useState(true);
	const [refreshing, setRefreshing] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [lastUpdated, setLastUpdated] = useState<number | null>(null);
	const [nextPollAt, setNextPollAt] = useState<number | null>(null);
	const inFlight = useRef(false);
	const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

	const load = useCallback(async () => {
		if (inFlight.current) return;
		inFlight.current = true;
		setRefreshing(true);
		if (timer.current) clearTimeout(timer.current);
		try {
			const res = await fetch('/api/devices');
			if (!res.ok) throw new Error(`Discovery answered ${res.status}`);
			const body = (await res.json()) as { devices?: unknown };
			if (!Array.isArray(body.devices))
				throw new Error('Discovery returned an unexpected response');
			setDevices(body.devices as Device[]);
			setLastUpdated(Date.now());
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Discovery failed');
		} finally {
			inFlight.current = false;
			setRefreshing(false);
			setLoading(false);
			// Schedule from the end of this sweep, so a manual refresh resets
			// the countdown instead of stacking a second poll right after it.
			setNextPollAt(Date.now() + POLL_MS);
			timer.current = setTimeout(() => void load(), POLL_MS);
		}
	}, []);

	useEffect(() => {
		void load();
		const onVisible = () => {
			if (document.visibilityState === 'visible') void load();
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			document.removeEventListener('visibilitychange', onVisible);
			if (timer.current) clearTimeout(timer.current);
		};
	}, [load]);

	return {
		devices,
		loading,
		refreshing,
		error,
		lastUpdated,
		nextPollAt,
		refresh: () => void load(),
	};
}

export type AuthResult =
	| { ok: true }
	| { ok: false; reason: 'denied' | 'gone' | 'unreachable' };

/**
 * Most devices accept admin / admin. Some will never accept anything.
 *
 * Success is decided by HTTP status alone. At least one firmware answers 200
 * with a body that isn't `{ ok: true }`, but it has authenticated, and the
 * next discovery sweep reports it as `authState: 'ok'`. Rejecting it on body
 * shape would show "failed" for a device that then appears signed in.
 */
export async function authenticate(
	id: string,
	username: string,
	password: string,
): Promise<AuthResult> {
	let res: Response;
	try {
		res = await fetch(`/api/devices/${encodeURIComponent(id)}/auth`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ username, password }),
		});
	} catch {
		return { ok: false, reason: 'unreachable' };
	}
	if (res.ok) return { ok: true };
	if (res.status === 401 || res.status === 403)
		return { ok: false, reason: 'denied' };
	if (res.status === 404) return { ok: false, reason: 'gone' };
	return { ok: false, reason: 'unreachable' };
}

export function snapshotUrl(id: string): string {
	return `/api/devices/${encodeURIComponent(id)}/snapshot.jpg`;
}
