import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DeviceCard from './DeviceCard';
import LoginModal from './LoginModal';
import { useDiscovery } from './api';
import {
	ago,
	compareDevices,
	compareZones,
	conflictingIps,
	isCamera,
	matches,
	nickname,
	text,
	useFirstSeen,
	useNow,
	zone,
} from './device';
import { AlertIcon, ChevronIcon, RefreshIcon, SearchIcon } from './icons';
import type { Device } from './types';

type Filter = 'all' | 'online' | 'offline' | 'starred';

const FILTERS: { value: Filter; label: string }[] = [
	{ value: 'all', label: 'All' },
	{ value: 'online', label: 'Online' },
	{ value: 'offline', label: 'Offline' },
	{ value: 'starred', label: 'Starred' },
];

/** How long a device that joined mid-session keeps its "New" badge. */
const NEW_FOR_MS = 5 * 60_000;

const NO_CONFLICTS: Device[] = [];

function passes(d: Device, filter: Filter): boolean {
	if (filter === 'online') return d.online;
	if (filter === 'offline') return !d.online;
	if (filter === 'starred') return Boolean(d.favorite);
	return true;
}

export default function App() {
	const {
		devices,
		loading,
		refreshing,
		error,
		lastUpdated,
		nextPollAt,
		refresh,
	} = useDiscovery();
	const now = useNow(1000);
	const firstSeen = useFirstSeen(devices, !loading);
	const [loginId, setLoginId] = useState<string | null>(null);
	const [loginSnapshot, setLoginSnapshot] = useState<Device | null>(null);
	const [filter, setFilter] = useState<Filter>('all');
	const [query, setQuery] = useState('');
	const searchRef = useRef<HTMLInputElement>(null);

	// "/" jumps to search, as in most operator tools.
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const target = e.target as HTMLElement | null;
			if (e.key !== '/' || target?.closest('input, textarea, dialog')) return;
			e.preventDefault();
			searchRef.current?.focus();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, []);

	const { cameras, others, conflicts } = useMemo(() => {
		const cameras: Device[] = [];
		const others: Device[] = [];
		for (const d of devices) (isCamera(d) ? cameras : others).push(d);
		return { cameras, others, conflicts: conflictingIps(devices) };
	}, [devices]);

	const counts = useMemo(
		() => ({
			all: cameras.length,
			online: cameras.filter((d) => d.online).length,
			offline: cameras.filter((d) => !d.online).length,
			starred: cameras.filter((d) => d.favorite).length,
		}),
		[cameras],
	);

	const needle = query.trim().toLowerCase();

	const zones = useMemo(() => {
		const byZone = new Map<string | null, Device[]>();
		for (const d of cameras) {
			if (!passes(d, filter) || !matches(d, needle)) continue;
			const z = zone(d);
			const list = byZone.get(z);
			if (list) list.push(d);
			else byZone.set(z, [d]);
		}
		return [...byZone.entries()]
			.sort(([a], [b]) => compareZones(a, b))
			.map(([name, list]) => ({ name, devices: list.sort(compareDevices) }));
	}, [cameras, filter, needle]);

	const visibleOthers = useMemo(
		() =>
			others
				.filter((d) => passes(d, filter) && matches(d, needle))
				.sort(compareDevices),
		[others, filter, needle],
	);

	const shown = zones.reduce((n, z) => n + z.devices.length, 0);
	const conflictCount = conflicts.size;

	const openLogin = useCallback((d: Device) => {
		setLoginId(d.id);
		setLoginSnapshot(d);
	}, []);
	// Keep the dialog pointed at live data, but don't yank it away if the
	// device drops out of discovery while the operator is typing.
	const loginDevice = loginId
		? (devices.find((d) => d.id === loginId) ?? loginSnapshot)
		: null;

	const conflictsFor = (d: Device) =>
		conflicts.get(d.ip)?.filter((c) => c.id !== d.id) ?? NO_CONFLICTS;

	return (
		<div className="min-h-screen bg-zinc-50 text-zinc-900">
			<header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/90 backdrop-blur">
				<div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
					<div>
						<h1 className="text-base font-semibold">Cameras</h1>
						<p className="text-xs text-zinc-500">
							{loading ? (
								'Discovering…'
							) : (
								<>
									<span className="text-emerald-700">
										{counts.online} online
									</span>
									{counts.offline > 0 ? ` · ${counts.offline} offline` : null}
									{others.length > 0
										? ` · ${others.length} other ${others.length === 1 ? 'device' : 'devices'}`
										: null}
								</>
							)}
						</p>
					</div>

					<div className="ml-auto flex items-center gap-3 text-xs text-zinc-500">
						<span aria-live="polite" className="hidden sm:inline">
							{refreshing
								? 'Scanning…'
								: lastUpdated
									? `Updated ${ago(lastUpdated, now)}${
											nextPollAt
												? ` · next in ${Math.max(0, Math.ceil((nextPollAt - now) / 1000))}s`
												: ''
										}`
									: null}
						</span>
						<button
							type="button"
							onClick={refresh}
							disabled={refreshing}
							className="inline-flex items-center gap-1.5 rounded-md border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-800 shadow-xs hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:opacity-60"
						>
							<RefreshIcon
								className={`size-4 ${refreshing ? 'animate-spin' : ''}`}
							/>
							Refresh
						</button>
					</div>
				</div>
			</header>

			<main className="mx-auto max-w-7xl px-4 py-5 sm:px-6">
				{error ? (
					<div
						role="alert"
						className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800"
					>
						<AlertIcon className="size-4 shrink-0" />
						<span className="font-medium">Can’t reach discovery.</span>
						<span className="text-red-700">
							{lastUpdated
								? `Showing what was found ${ago(lastUpdated, now)}; it may be out of date.`
								: error}
						</span>
						<button
							type="button"
							onClick={refresh}
							className="ml-auto font-medium underline underline-offset-2"
						>
							Try again
						</button>
					</div>
				) : null}

				{conflictCount > 0 ? (
					<div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
						<AlertIcon className="size-4 shrink-0" />
						{conflictCount === 1
							? 'Two devices are answering on the same IP address'
							: `${conflictCount} IP addresses are claimed by more than one device`}
						: {[...conflicts.keys()].join(', ')}. Check the DHCP reservations.
					</div>
				) : null}

				<div className="mb-5 flex flex-wrap items-center gap-3">
					<label className="relative min-w-60 flex-1 sm:max-w-sm">
						<span className="sr-only">Search</span>
						<SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-zinc-400" />
						<input
							ref={searchRef}
							type="search"
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							onKeyDown={(e) => {
								if (e.key === 'Escape') setQuery('');
							}}
							placeholder="Name, IP, model, serial, MAC…"
							className="w-full rounded-md border border-zinc-300 bg-white py-1.5 pr-8 pl-8 text-sm placeholder:text-zinc-400 focus:border-sky-600 focus:ring-2 focus:ring-sky-600/20 focus:outline-none"
						/>
						<kbd className="pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border border-zinc-200 px-1.5 font-mono text-[10px] text-zinc-400">
							/
						</kbd>
					</label>

					<fieldset className="flex rounded-md border border-zinc-300 bg-white p-0.5 text-sm">
						<legend className="sr-only">Show</legend>
						{FILTERS.map(({ value, label }) => (
							<label
								key={value}
								className={`cursor-pointer rounded px-3 py-1 has-focus-visible:outline-2 has-focus-visible:outline-sky-600 ${
									filter === value
										? 'bg-zinc-900 text-white'
										: 'text-zinc-600 hover:text-zinc-900'
								}`}
							>
								<input
									type="radio"
									name="filter"
									value={value}
									checked={filter === value}
									onChange={() => setFilter(value)}
									className="sr-only"
								/>
								{label}
								<span
									className={`ml-1.5 tabular-nums ${filter === value ? 'text-zinc-300' : 'text-zinc-400'}`}
								>
									{counts[value]}
								</span>
							</label>
						))}
					</fieldset>
				</div>

				{loading ? (
					<SkeletonGrid />
				) : cameras.length === 0 && !error ? (
					<Empty
						title="No cameras found"
						body="Nothing on this network has answered as a camera yet. Discovery keeps listening and checks again every 30 seconds."
					/>
				) : shown === 0 && cameras.length > 0 ? (
					<Empty
						title="No cameras match"
						body={
							needle
								? `Nothing matches “${query.trim()}”${filter === 'all' ? '' : ` in ${filter}`}.`
								: `No ${filter} cameras right now.`
						}
						action={
							<button
								type="button"
								onClick={() => {
									setQuery('');
									setFilter('all');
								}}
								className="text-sm font-medium text-sky-700 underline underline-offset-2"
							>
								Show all cameras
							</button>
						}
					/>
				) : null}

				<div className="space-y-8">
					{zones.map((z) => {
						const online = z.devices.filter((d) => d.online).length;
						return (
							<section
								key={z.name ?? '\u0000'}
								aria-label={z.name ?? 'No zone'}
							>
								<h2 className="mb-3 flex items-baseline gap-2 text-sm font-semibold">
									{z.name ?? (
										<span className="text-zinc-500">No zone assigned</span>
									)}
									<span className="text-xs font-normal text-zinc-500 tabular-nums">
										{online}/{z.devices.length} online
									</span>
								</h2>
								<div className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4">
									{z.devices.map((d) => {
										const seen = firstSeen.get(d.id) ?? 0;
										return (
											<DeviceCard
												key={d.id}
												device={d}
												// Online cards don't show a time; don't re-render them every tick.
												now={d.online ? 0 : now}
												conflicts={conflictsFor(d)}
												isNew={seen > 0 && now - seen < NEW_FOR_MS}
												onLogin={openLogin}
											/>
										);
									})}
								</div>
							</section>
						);
					})}
				</div>

				{visibleOthers.length > 0 ? (
					<OtherDevices devices={visibleOthers} now={now} />
				) : null}
			</main>

			{loginDevice ? (
				<LoginModal
					device={loginDevice}
					onClose={() => {
						setLoginId(null);
						setLoginSnapshot(null);
					}}
					onSettled={refresh}
				/>
			) : null}
		</div>
	);
}

/** Printers, laptops and anything else mDNS dragged in. Hidden by default. */
function OtherDevices({ devices, now }: { devices: Device[]; now: number }) {
	return (
		<details className="group mt-10 rounded-lg border border-zinc-200 bg-white">
			<summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm select-none [&::-webkit-details-marker]:hidden">
				<ChevronIcon className="size-4 text-zinc-400 transition group-open:rotate-90" />
				<span className="font-medium">
					{devices.length} other {devices.length === 1 ? 'device' : 'devices'}{' '}
					on the network
				</span>
				<span className="text-zinc-500">
					Not cameras, so they can’t be managed here.
				</span>
			</summary>
			<div className="overflow-x-auto border-t border-zinc-100">
				<table className="w-full text-left text-xs">
					<thead className="text-zinc-500">
						<tr>
							<th className="px-4 py-2 font-medium">Name</th>
							<th className="px-4 py-2 font-medium">IP</th>
							<th className="px-4 py-2 font-medium">Type</th>
							<th className="px-4 py-2 font-medium">Model</th>
							<th className="px-4 py-2 font-medium">MAC</th>
							<th className="px-4 py-2 font-medium">Status</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-zinc-100">
						{devices.map((d) => (
							<tr key={d.id}>
								<td className="px-4 py-2">
									{nickname(d) ?? <span className="text-zinc-400">—</span>}
								</td>
								<td className="px-4 py-2 font-mono">{d.ip}</td>
								<td className="px-4 py-2 capitalize">
									{text(d.kind) && d.kind !== 'unknown' ? (
										d.kind
									) : (
										<span className="text-zinc-400">Unidentified</span>
									)}
								</td>
								<td className="px-4 py-2">
									{text(d.model) ?? <span className="text-zinc-400">—</span>}
								</td>
								<td className="px-4 py-2 font-mono">
									{text(d.mac) ?? <span className="text-zinc-400">—</span>}
								</td>
								<td className="px-4 py-2 text-zinc-600">
									{d.online
										? 'Online'
										: `Offline · seen ${ago(d.lastSeen, now)}`}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</details>
	);
}

function Empty({
	title,
	body,
	action,
}: {
	title: string;
	body: string;
	action?: React.ReactNode;
}) {
	return (
		<div className="rounded-lg border border-dashed border-zinc-300 px-6 py-14 text-center">
			<p className="font-medium">{title}</p>
			<p className="mx-auto mt-1 max-w-md text-sm text-zinc-500">{body}</p>
			{action ? <div className="mt-4">{action}</div> : null}
		</div>
	);
}

function SkeletonGrid() {
	return (
		<div
			className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4"
			aria-busy="true"
			aria-label="Discovering devices"
		>
			{Array.from({ length: 8 }, (_, i) => (
				<div
					// biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
					key={i}
					className="animate-pulse rounded-lg border border-zinc-200 bg-white"
				>
					<div className="aspect-video rounded-t-lg bg-zinc-100" />
					<div className="space-y-2 p-3">
						<div className="h-4 w-2/3 rounded bg-zinc-100" />
						<div className="h-3 w-1/2 rounded bg-zinc-100" />
					</div>
				</div>
			))}
		</div>
	);
}
