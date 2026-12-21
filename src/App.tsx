import { useMemo, useState } from 'react';
import LoginModal from './LoginModal';
import { snapshotUrl, useDiscovery } from './api';
import type { Device } from './types';

type Filter = 'all' | 'online' | 'offline' | 'favorites';

function Icon({ name, size = 18 }: { name: string; size?: number }) {
	const common = {
		width: size,
		height: size,
		viewBox: '0 0 24 24',
		fill: 'none',
		stroke: 'currentColor',
		strokeWidth: 1.8,
		strokeLinecap: 'round' as const,
		strokeLinejoin: 'round' as const,
		'aria-hidden': true as const,
	};
	if (name === 'search') return <svg {...common}><title>Search</title><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>;
	if (name === 'refresh') return <svg {...common}><title>Refresh</title><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" /></svg>;
	if (name === 'grid') return <svg {...common}><title>Grid</title><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" /></svg>;
	if (name === 'camera') return <svg {...common}><title>Camera</title><path d="M4 7h3l1.5-2h7L17 7h3v12H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
	if (name === 'wifi') return <svg {...common}><title>Network</title><path d="M5 9.5a11 11 0 0 1 14 0M8 13a6.5 6.5 0 0 1 8 0m-5.3 3.4a2 2 0 0 1 2.6 0" /><circle cx="12" cy="19" r=".6" fill="currentColor" /></svg>;
	return <svg {...common}><title>Favorite</title><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3Z" /></svg>;
}

function seenLabel(timestamp: number, now: number): string {
	const seconds = Math.max(0, Math.floor((now - timestamp) / 1000));
	if (seconds < 10) return 'Just now';
	if (seconds < 60) return `${seconds}s ago`;
	const minutes = Math.floor(seconds / 60);
	if (minutes < 60) return `${minutes}m ago`;
	return `${Math.floor(minutes / 60)}h ago`;
}

export default function App() {
	const { devices, loading, error, refresh } = useDiscovery();
	const [loginTarget, setLoginTarget] = useState<Device | null>(null);
	const [filter, setFilter] = useState<Filter>('all');
	const [query, setQuery] = useState('');
	const [group, setGroup] = useState('all');
	const [now, setNow] = useState(Date.now());

	const onlineCount = devices.filter((device) => device.online).length;
	const offlineCount = devices.length - onlineCount;
	const groups = [...new Set(devices.map((device) => device.group?.trim()).filter((value): value is string => Boolean(value)))].sort();
	const filteredDevices = useMemo(() => {
		const needle = query.trim().toLowerCase();
		return devices
			.filter((device) => {
				if (filter === 'online' && !device.online) return false;
				if (filter === 'offline' && device.online) return false;
				if (filter === 'favorites' && !device.favorite) return false;
				if (group !== 'all' && device.group?.trim() !== group) return false;
				if (needle && ![device.ip, device.nickname, device.model, device.group, device.serial]
					.some((value) => String(value ?? '').toLowerCase().includes(needle))) return false;
				return true;
			})
			.sort((a, b) => Number(b.online) - Number(a.online) || b.lastSeen - a.lastSeen);
	}, [devices, filter, group, query]);

	function handleRefresh() {
		setNow(Date.now());
		refresh();
	}

	return (
		<div className="app-shell">
			<aside className="sidebar">
				<a className="brand" href="#devices" aria-label="Northstar home">
					<span className="brand-mark"><Icon name="camera" size={21} /></span>
					<span><strong>northstar</strong><small>DEVICE CONSOLE</small></span>
				</a>
				<div className="sidebar-section-label">WORKSPACE</div>
				<a className="nav-item active" href="#devices"><Icon name="grid" /><span>Discovery</span><span className="nav-count">{devices.length}</span></a>
				<div className="sidebar-card">
					<span className="sidebar-card-icon"><Icon name="wifi" /></span>
					<strong>Network health</strong>
					<span>{onlineCount} of {devices.length} devices online</span>
					<div className="health-track"><span style={{ width: `${devices.length ? (onlineCount / devices.length) * 100 : 0}%` }} /></div>
				</div>
				<div className="sidebar-footer"><span className="avatar">OP</span><span><strong>Venue operator</strong><small>Local network</small></span><span className="footer-dots">•••</span></div>
			</aside>

			<main className="main-content" id="devices">
				<header className="topbar"><div className="breadcrumb">Workspace <span>/</span> <strong>Device discovery</strong></div><div className="topbar-status"><span className="live-dot" /> Live discovery <span className="topbar-divider" /> Auto-refresh · 30 sec</div></header>
				<section className="page-heading">
					<div><div className="eyebrow">NETWORK OVERVIEW <span className="eyebrow-line" /></div><h1>Your devices, <span>in one place.</span></h1><p>Discover, monitor and manage every device on your network.</p></div>
					<button className="button button-primary" type="button" onClick={handleRefresh} disabled={loading}><Icon name="refresh" size={17} />{loading ? 'Scanning…' : 'Scan network'}</button>
				</section>

				<section className="stats-grid" aria-label="Network summary">
					<div className="stat-card"><span className="stat-icon stat-icon-violet"><Icon name="grid" /></span><div><span className="stat-label">Discovered devices</span><strong>{devices.length}</strong><small>Across {groups.length || 0} {groups.length === 1 ? 'zone' : 'zones'}</small></div><span className="stat-decoration">01</span></div>
					<div className="stat-card"><span className="stat-icon stat-icon-green"><Icon name="wifi" /></span><div><span className="stat-label">Online now</span><strong>{onlineCount}</strong><small><span className="text-green">{devices.length ? Math.round((onlineCount / devices.length) * 100) : 0}%</span> of discovered</small></div><span className="stat-decoration">02</span></div>
					<div className="stat-card"><span className="stat-icon stat-icon-amber"><Icon name="camera" /></span><div><span className="stat-label">Offline</span><strong>{offlineCount}</strong><small>Waiting to reconnect</small></div><span className="stat-decoration">03</span></div>
				</section>

				<section className="device-section">
					<div className="section-heading"><div><div className="eyebrow">YOUR NETWORK</div><h2>All devices <span className="result-count">{filteredDevices.length}</span></h2></div><div className="section-meta"><span className="live-dot" /> Updates automatically</div></div>
					<div className="toolbar">
						<div className="filter-tabs" role="tablist" aria-label="Filter devices">
							{(['all', 'online', 'offline', 'favorites'] as Filter[]).map((value) => <button key={value} type="button" role="tab" aria-selected={filter === value} className={filter === value ? 'filter-tab selected' : 'filter-tab'} onClick={() => setFilter(value)}>{value === 'all' ? 'All devices' : value === 'favorites' ? 'Favorites' : value[0].toUpperCase() + value.slice(1)}{value === 'all' ? <span>{devices.length}</span> : null}</button>)}
						</div>
						<div className="toolbar-controls">
							<label className="search-box"><Icon name="search" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search devices…" aria-label="Search devices" />{query ? <button type="button" aria-label="Clear search" onClick={() => setQuery('')}>×</button> : <kbd>⌘ K</kbd>}</label>
							<label className="group-select-label"><span className="sr-only">Filter by zone</span><select value={group} onChange={(event) => setGroup(event.target.value)}><option value="all">All zones</option>{groups.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
						</div>
					</div>

					{error ? <div className="error-banner" role="alert"><span>Couldn’t reach the discovery service.</span><button type="button" onClick={handleRefresh}>Try again</button><small>{error}</small></div> : null}
					{loading && devices.length === 0 ? <div className="empty-state"><span className="loading-orbit"><Icon name="wifi" size={25} /></span><strong>Scanning your network</strong><p>Looking for devices to bring into view…</p></div> : null}
					{!loading && !error && devices.length === 0 ? <div className="empty-state"><span className="empty-icon"><Icon name="camera" size={25} /></span><strong>No devices found yet</strong><p>Run a network scan to discover connected devices.</p><button className="button button-primary" type="button" onClick={handleRefresh}>Scan network</button></div> : null}
					{devices.length > 0 && filteredDevices.length === 0 ? <div className="empty-state compact-empty"><strong>No devices match these filters</strong><p>Try a different search or clear your filters.</p><button className="text-button" type="button" onClick={() => { setQuery(''); setFilter('all'); setGroup('all'); }}>Clear filters</button></div> : null}
					{filteredDevices.length > 0 ? <div className="device-grid">
						{filteredDevices.map((device) => <article className={`device-card${device.online ? '' : ' is-offline'}`} key={device.id}>
							<div className="device-preview">
								{device.snapshot ? <img src={snapshotUrl(device.id)} alt={`${device.nickname || device.model || 'Device'} snapshot`} loading="lazy" /> : <div className="preview-placeholder"><span><Icon name={device.kind === 'camera' ? 'camera' : 'wifi'} size={25} /></span><small>{device.kind === 'camera' ? 'CAMERA DEVICE' : 'NETWORK DEVICE'}</small></div>}
								<span className={device.online ? 'device-status status-online' : 'device-status status-offline'}><i />{device.online ? 'Online' : 'Offline'}</span>
								{device.favorite ? <span className="favorite-mark" title="Favorite"><Icon name="star" size={15} /></span> : null}
							</div>
							<div className="device-info">
								<div className="device-title-row"><div><h3 title={device.nickname || undefined}>{device.nickname?.trim() || device.model || 'Unnamed device'}</h3><span className="device-ip">{device.ip}</span></div><span className="device-kind">{device.kind || 'Device'}</span></div>
								<div className="device-details"><span><i className="detail-dot" />{device.group?.trim() || 'Unassigned zone'}</span><span>{device.model || 'Model unknown'}</span></div>
								<div className="device-footer"><div className="last-seen"><span>LAST SEEN</span><strong>{seenLabel(device.lastSeen, now)}</strong></div><div className={`auth-state auth-${device.authState}`}><span className="auth-indicator" />{device.authState === 'ok' ? 'Authenticated' : device.authState === 'failed' ? 'Auth failed' : 'Not verified'}</div><button className="button button-outline" type="button" onClick={() => setLoginTarget(device)}>{device.authState === 'ok' ? 'Manage' : 'Log in'}<span aria-hidden="true">↗</span></button></div>
							</div>
						</article>)}
					</div> : null}
					<footer className="list-footer"><span>Showing <strong>{filteredDevices.length}</strong> of <strong>{devices.length}</strong> devices</span><span>Last scan <strong>{loading ? 'Scanning…' : 'just now'}</strong></span></footer>
				</section>
				<footer className="page-footer"><span>Northstar <span>·</span> Device intelligence, simplified.</span><span>Secure local discovery <i /></span></footer>
			</main>
			{loginTarget ? (
				<LoginModal
					device={loginTarget}
					onClose={() => setLoginTarget(null)}
					onDone={handleRefresh}
				/>
			) : null}
		</div>
	);
}
