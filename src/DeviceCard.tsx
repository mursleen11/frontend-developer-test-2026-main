import { memo, useState } from 'react';
import { snapshotUrl } from './api';
import { ago, firmware, nickname, text } from './device';
import {
	AlertIcon,
	CameraOffIcon,
	CheckIcon,
	ChevronIcon,
	StarIcon,
} from './icons';
import type { Device } from './types';

type Props = {
	device: Device;
	now: number;
	/** Other devices answering on the same IP. */
	conflicts: Device[];
	isNew: boolean;
	onLogin: (device: Device) => void;
};

function Snapshot({ device }: { device: Device }) {
	// Some cameras advertise a snapshot they can't serve; fall back on error.
	const [broken, setBroken] = useState(false);
	const show = device.snapshot && device.online && !broken;
	return (
		<div className="relative aspect-video overflow-hidden rounded-t-lg bg-zinc-100">
			{show ? (
				<img
					src={snapshotUrl(device.id)}
					alt=""
					loading="lazy"
					onError={() => setBroken(true)}
					className="h-full w-full object-cover"
				/>
			) : (
				<div className="flex h-full flex-col items-center justify-center gap-1.5 text-xs text-zinc-400">
					<CameraOffIcon className="size-5" />
					{!device.online
						? 'Offline'
						: broken
							? 'Preview failed to load'
							: 'No preview'}
				</div>
			)}
			{device.favorite ? (
				<span
					className="absolute top-2 left-2 rounded-full bg-black/45 p-1 text-amber-300"
					title="Starred"
				>
					<StarIcon className="size-3.5" />
					<span className="sr-only">Starred</span>
				</span>
			) : null}
		</div>
	);
}

function Status({ device, now }: { device: Device; now: number }) {
	if (device.online)
		return (
			<span className="inline-flex items-center gap-1.5 text-emerald-700">
				<span className="size-2 rounded-full bg-emerald-500" />
				Online
			</span>
		);
	return (
		<span className="inline-flex items-center gap-1.5 text-zinc-500">
			<span className="size-2 rounded-full bg-zinc-300 ring-1 ring-zinc-400" />
			Offline · seen {ago(device.lastSeen, now)}
		</span>
	);
}

function AuthAction({
	device,
	onLogin,
}: {
	device: Device;
	onLogin: () => void;
}) {
	if (device.authState === 'ok')
		return (
			<span className="inline-flex items-center gap-1 text-xs font-medium text-zinc-600">
				<CheckIcon className="size-3.5 text-emerald-600" />
				Signed in
			</span>
		);
	const failed = device.authState === 'failed';
	return (
		<div className="flex items-center gap-2">
			{failed ? (
				<span className="text-xs font-medium text-red-600">Login failed</span>
			) : null}
			<button
				type="button"
				onClick={onLogin}
				disabled={!device.online}
				title={device.online ? undefined : 'Device is offline'}
				className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs font-medium text-zinc-800 shadow-xs hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:cursor-not-allowed disabled:opacity-50"
			>
				{failed ? 'Retry' : 'Log in'}
			</button>
		</div>
	);
}

function Field({ label, value }: { label: string; value: React.ReactNode }) {
	return (
		<>
			<dt className="text-zinc-500">{label}</dt>
			<dd className="truncate font-mono text-zinc-800">
				{value ?? <span className="font-sans text-zinc-400">Not reported</span>}
			</dd>
		</>
	);
}

function DeviceCard({ device, now, conflicts, isNew, onLogin }: Props) {
	const name = nickname(device);
	const model = text(device.model);
	const fw = firmware(device);

	return (
		<article
			className={`flex flex-col rounded-lg border bg-white shadow-xs transition ${
				device.online ? 'border-zinc-200' : 'border-zinc-200 opacity-70'
			}`}
		>
			<Snapshot device={device} />

			<div className="flex flex-1 flex-col gap-2 p-3">
				<div className="min-w-0">
					<div className="flex items-start gap-2">
						<h3
							className={`min-w-0 flex-1 truncate font-medium ${name ? 'text-zinc-900' : 'text-zinc-400 italic'}`}
							title={name ?? undefined}
						>
							{name ?? 'Unnamed'}
						</h3>
						{isNew ? (
							<span className="shrink-0 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-sky-700 uppercase">
								New
							</span>
						) : null}
					</div>
					<p className="truncate text-xs text-zinc-500">
						<span className="font-mono">{device.ip}</span>
						{model ? ` · ${model}` : null}
					</p>
				</div>

				{conflicts.length > 0 ? (
					<p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-2 py-1.5 text-xs text-amber-800">
						<AlertIcon className="mt-px size-3.5 shrink-0" />
						<span>
							IP also claimed by{' '}
							{conflicts
								.map((c) => nickname(c) ?? text(c.mac) ?? 'another device')
								.join(', ')}
						</span>
					</p>
				) : null}

				<div className="mt-auto flex items-center justify-between gap-2 pt-1 text-xs">
					<Status device={device} now={now} />
					<AuthAction device={device} onLogin={() => onLogin(device)} />
				</div>

				<details className="group border-t border-zinc-100 pt-2 text-xs">
					<summary className="flex cursor-pointer list-none items-center gap-1 text-zinc-500 select-none hover:text-zinc-800 [&::-webkit-details-marker]:hidden">
						<ChevronIcon className="size-3 transition group-open:rotate-90" />
						Details
					</summary>
					<dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
						<Field label="Model" value={model} />
						<Field
							label="Firmware"
							value={
								fw ? (
									<>
										{fw.version}
										{fw.prerelease ? (
											<span className="ml-1.5 rounded bg-violet-100 px-1 font-sans text-[10px] text-violet-700">
												pre-release
											</span>
										) : null}
									</>
								) : null
							}
						/>
						<Field label="Serial" value={text(device.serial)} />
						<Field label="MAC" value={text(device.mac)} />
					</dl>
				</details>
			</div>
		</article>
	);
}

export default memo(DeviceCard);
