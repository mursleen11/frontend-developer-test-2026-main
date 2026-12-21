import { useEffect, useRef, useState } from 'react';
import { type AuthResult, authenticate } from './api';
import { nickname, text } from './device';
import type { Device } from './types';

/** After this long we tell the operator the device is slow, not stuck. */
const SLOW_MS = 2000;

const FAILURE_COPY: Record<
	Exclude<AuthResult, { ok: true }>['reason'],
	string
> = {
	denied: 'The device rejected that username and password.',
	gone: 'This device has dropped off the network. Wait for it to reappear, then try again.',
	unreachable: 'Couldn’t reach the device. Check it is powered and try again.',
};

export default function LoginModal({
	device,
	onClose,
	onSettled,
}: {
	device: Device;
	onClose: () => void;
	/** Called after any attempt, so discovery can pick up the new authState. */
	onSettled: () => void;
}) {
	const dialogRef = useRef<HTMLDialogElement>(null);
	const [username, setUsername] = useState('admin');
	const [password, setPassword] = useState('');
	const [busy, setBusy] = useState(false);
	const [slow, setSlow] = useState(false);
	const [failure, setFailure] = useState<string | null>(null);
	const mounted = useRef(true);

	useEffect(() => {
		mounted.current = true;
		const dialog = dialogRef.current;
		if (dialog && !dialog.open) dialog.showModal();
		return () => {
			mounted.current = false;
			dialog?.close();
		};
	}, []);

	async function submit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (busy) return;
		setBusy(true);
		setSlow(false);
		setFailure(null);
		const slowTimer = setTimeout(() => setSlow(true), SLOW_MS);
		const result = await authenticate(device.id, username, password);
		clearTimeout(slowTimer);
		onSettled();
		// The operator may have closed the dialog while we waited.
		if (!mounted.current) return;
		setBusy(false);
		setSlow(false);
		if (result.ok) {
			onClose();
			return;
		}
		setFailure(FAILURE_COPY[result.reason]);
	}

	const name = nickname(device);

	return (
		<dialog
			ref={dialogRef}
			aria-labelledby="login-title"
			onCancel={(e) => {
				// Esc mid-request still closes; the attempt finishes in the background.
				e.preventDefault();
				onClose();
			}}
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) onClose();
			}}
			className="m-auto w-[min(24rem,calc(100vw-2rem))] rounded-xl bg-white p-0 text-zinc-900 shadow-2xl backdrop:bg-zinc-900/40"
		>
			<form onSubmit={(e) => void submit(e)} className="space-y-4 p-5">
				<div>
					<h2 id="login-title" className="text-base font-semibold">
						Log in to {name ?? 'camera'}
					</h2>
					<p className="mt-0.5 text-sm text-zinc-500">
						<span className="font-mono">{device.ip}</span>
						{text(device.model) ? ` · ${text(device.model)}` : null}
					</p>
				</div>

				{!device.online ? (
					<p className="rounded-md bg-zinc-100 px-3 py-2 text-sm text-zinc-700">
						This device has gone offline. The login will probably fail until it
						comes back.
					</p>
				) : null}

				<label className="block text-sm">
					<span className="font-medium">Username</span>
					<input
						autoComplete="username"
						value={username}
						onChange={(e) => setUsername(e.target.value)}
						required
						className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-1.5 focus:border-sky-600 focus:ring-2 focus:ring-sky-600/20 focus:outline-none"
					/>
				</label>
				<label className="block text-sm">
					<span className="font-medium">Password</span>
					<input
						type="password"
						autoComplete="current-password"
						value={password}
						onChange={(e) => setPassword(e.target.value)}
						// biome-ignore lint/a11y/noAutofocus: username is prefilled; password is the next thing to type
						autoFocus
						className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-1.5 focus:border-sky-600 focus:ring-2 focus:ring-sky-600/20 focus:outline-none"
					/>
				</label>

				<div aria-live="polite" className="min-h-0 text-sm">
					{failure ? (
						<p className="rounded-md bg-red-50 px-3 py-2 text-red-800">
							{failure}
						</p>
					) : slow ? (
						<p className="text-zinc-500">
							Still waiting — this device is slow to answer.
						</p>
					) : null}
				</div>

				<div className="flex justify-end gap-2">
					<button
						type="button"
						onClick={onClose}
						className="rounded-md px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100"
					>
						Cancel
					</button>
					<button
						type="submit"
						disabled={busy}
						className="inline-flex min-w-24 items-center justify-center gap-2 rounded-md bg-zinc-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 disabled:opacity-70"
					>
						{busy ? (
							<>
								<span className="size-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
								Logging in
							</>
						) : (
							'Log in'
						)}
					</button>
				</div>
			</form>
		</dialog>
	);
}
