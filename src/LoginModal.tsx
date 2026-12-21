import { useState } from 'react';
import { authenticate } from './api';
import type { Device } from './types';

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

	async function submit(event: React.FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (busy) return;
		setBusy(true);
		setFailed(false);
		try {
			const ok = await authenticate(device.id, username, password);
			if (ok) {
				onDone();
				onClose();
				return;
			}
			setFailed(true);
		} catch {
			setFailed(true);
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
			<dialog open className="login-dialog" aria-labelledby="login-title">
				<button className="modal-close" type="button" onClick={onClose} aria-label="Close dialog">×</button>
				<div className="modal-icon"><svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><title>Secure access</title><rect x="4" y="7" width="16" height="13" rx="2" /><path d="M8 7V5a4 4 0 0 1 8 0v2m-4 5v3" /></svg></div>
				<div className="eyebrow">DEVICE ACCESS</div>
				<h2 id="login-title">Connect to device</h2>
				<p className="modal-description">Sign in to manage this device securely.</p>
				<div className="modal-device"><span className="modal-device-dot" /><span><strong>{device.nickname?.trim() || device.model || 'Unnamed device'}</strong><small>{device.ip}</small></span><span className="device-kind">{device.kind || 'Device'}</span></div>
				<form onSubmit={(event) => void submit(event)}>
					<label className="form-label">Username<input autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="Enter username" /></label>
					<label className="form-label">Password<input type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter password" /></label>
					{failed ? <div className="login-error" role="alert">We couldn’t authenticate with this device. Check your credentials and try again.</div> : null}
					<div className="modal-actions"><button className="button button-secondary" type="button" onClick={onClose} disabled={busy}>Cancel</button><button className="button button-primary modal-submit" type="submit" disabled={busy}>{busy ? 'Connecting…' : 'Connect'}<span aria-hidden="true">↗</span></button></div>
				</form>
				<div className="modal-security"><span>◇</span> Credentials are sent directly over your local network</div>
			</dialog>
		</div>
	);
}
