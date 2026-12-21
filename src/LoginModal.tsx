import { useState } from 'react';
import { authenticate } from './api';
import type { Device } from './types';

/**
 * Works. Looks like this.
 */
export default function LoginModal({
	device,
	onClose,
	onDone,
}: {
	device: Device;
	onClose: () => void;
	onDone: () => void;
}) {
	const [username, setUsername] = useState('admin');
	const [password, setPassword] = useState('admin');
	const [busy, setBusy] = useState(false);
	const [failed, setFailed] = useState(false);

	async function submit() {
		setBusy(true);
		const ok = await authenticate(device.id, username, password);
		setBusy(false);
		if (ok) {
			onDone();
			onClose();
			return;
		}
		setFailed(true);
	}

	return (
		<div
			style={{
				position: 'fixed',
				top: 100,
				left: 100,
				border: '1px solid black',
				background: 'white',
				padding: 10,
			}}
		>
			<div>Log in to {device.ip}</div>
			<div>
				<input
					value={username}
					onChange={(e) => setUsername(e.target.value)}
					placeholder="username"
				/>
			</div>
			<div>
				<input
					type="password"
					value={password}
					onChange={(e) => setPassword(e.target.value)}
					placeholder="password"
				/>
			</div>
			{failed ? <div>failed</div> : null}
			<button type="button" onClick={() => void submit()} disabled={busy}>
				{busy ? 'wait' : 'log in'}
			</button>
			<button type="button" onClick={onClose}>
				cancel
			</button>
		</div>
	);
}
