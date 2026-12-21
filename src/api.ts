import { useCallback, useEffect, useState } from 'react';
import type { Device } from './types';

const POLL_MS = 30_000;

export type DiscoveryState = {
	devices: Device[];
	loading: boolean;
	error: string | null;
	refresh: () => void;
};

export function useDiscovery(): DiscoveryState {
	const [devices, setDevices] = useState<Device[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	const load = useCallback(async () => {
		try {
			const res = await fetch('/api/devices');
			if (!res.ok) throw new Error(`Discovery failed (${res.status})`);
			const body = (await res.json()) as { devices: Device[] };
			setDevices(body.devices);
			setError(null);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Discovery failed');
		} finally {
			setLoading(false);
		}
	}, []);

	useEffect(() => {
		void load();
		const timer = setInterval(() => void load(), POLL_MS);
		return () => clearInterval(timer);
	}, [load]);

	return { devices, loading, error, refresh: () => void load() };
}

/** Most devices accept admin / admin. Some will never accept anything. */
export async function authenticate(
	id: string,
	username: string,
	password: string,
): Promise<boolean> {
	const res = await fetch(`/api/devices/${id}/auth`, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ username, password }),
	});
	return res.ok;
}

export function snapshotUrl(id: string): string {
	return `/api/devices/${id}/snapshot.jpg`;
}
