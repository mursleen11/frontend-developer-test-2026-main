/**
 * Fake mDNS discovery.
 *
 * Every quirk below is modelled on something that has actually come back from a
 * manufacturer's API or turned up on a customer's network. None of it is a
 * trick. The brief is to handle it gracefully, not to guess at it.
 *
 * The quirk devices are injected at every seed, so no two candidates are
 * graded on data one of them never saw. Only the filler devices are random,
 * and only filler devices churn in and out.
 */

export type Device = {
	id: string;
	ip: string;
	mac?: string;
	serial?: string | number;
	model?: string;
	firmware?: string;
	nickname?: string | null;
	group?: string | null;
	favorite?: boolean;
	snapshot?: boolean;
	online: boolean;
	lastSeen: number;
	authState: 'unknown' | 'ok' | 'failed';
	kind?: string;
};

/** How a device answers POST /api/devices/:id/auth. Server-side only. */
export type AuthBehaviour = 'normal' | 'always-fails' | 'slow' | 'malformed';

export type ServerDevice = Device & {
	authBehaviour: AuthBehaviour;
	/** Some cameras advertise a snapshot they can't actually serve. */
	snapshotWorks: boolean;
	/** Filler devices churn; the quirk devices never do. */
	pinned: boolean;
};

/** Deterministic PRNG so a seed always yields the same fleet. */
function mulberry32(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

const MODELS = [
	'F60.HI',
	'F51.HI',
	'F53.HI',
	'F60.HID',
	'F51.HID',
	'F53.HID',
	'F84.HI',
	'F59.HI',
	'F63.HI',
	'F64.HI',
	'P11.HI',
	'P13.HI',
];

const GROUPS = [
	'Sanctuary',
	'Main Hall',
	'Studio B',
	'Gym',
	'Lecture Capture',
	'Overflow',
];

const NICKNAMES = [
	'Stage Left',
	'Stage Right',
	'Center Wide',
	'Balcony',
	'Pulpit',
	'Audience',
	'Choir',
	'Lectern',
	'Drum Cam',
	'Wide Shot',
	'Altar',
	'Rear Wide',
];

const FIRMWARES = ['1.2.3', '1.4.0', '2.0.1', '1.2.3', '1.4.0'];

function hex(rand: () => number, n: number): string {
	let out = '';
	for (let i = 0; i < n; i++) out += Math.floor(rand() * 16).toString(16);
	return out;
}

function mac(rand: () => number): string {
	const parts: string[] = [];
	for (let i = 0; i < 6; i++) parts.push(hex(rand, 2).toUpperCase());
	return parts.join(':');
}

/**
 * The ten quirks, as concrete devices. Injected at every seed.
 */
function quirkDevices(now: number): ServerDevice[] {
	const base = {
		online: true,
		lastSeen: now,
		authState: 'unknown' as const,
		snapshot: true,
		snapshotWorks: true,
		favorite: false,
		group: null,
		pinned: true,
		authBehaviour: 'normal' as AuthBehaviour,
		kind: 'camera',
	};

	return [
		// serial arrives as a number, and firmware carries a 'v' prefix
		{
			...base,
			id: 'q-numeric-serial',
			ip: '192.168.1.17',
			mac: '00:1A:2B:3C:4D:5E',
			serial: 48217734,
			model: 'F51.HI',
			firmware: 'v1.2.3',
			nickname: 'Stage Left',
			group: 'Main Hall',
		},
		// a pre-release version string, and no nickname set
		{
			...base,
			id: 'q-fw-prerelease',
			ip: '192.168.1.24',
			mac: '00:1A:2B:3C:4D:60',
			serial: 'PTZ-9920042',
			model: 'F84.HI',
			firmware: '1.2.3-beta',
			nickname: null,
		},
		// firmware reported as an empty string, nickname as an empty string
		{
			...base,
			id: 'q-fw-empty',
			ip: '192.168.1.25',
			mac: '00:1A:2B:3C:4D:61',
			serial: 'PTZ-9920043',
			model: 'F53.HI',
			firmware: '',
			nickname: '',
			group: 'Main Hall',
		},
		// firmware field absent altogether
		{
			...base,
			id: 'q-fw-missing',
			ip: '192.168.1.26',
			mac: '00:1A:2B:3C:4D:62',
			serial: 'PTZ-9920044',
			model: 'P13.HI',
			firmware: undefined,
			nickname: 'Lectern',
		},
		// a nickname long enough to blow out a column
		{
			...base,
			id: 'q-nick-long',
			ip: '192.168.1.33',
			mac: '00:1A:2B:3C:4D:65',
			serial: 'PTZ-9920053',
			model: 'F63.HI',
			firmware: '1.2.3',
			nickname: 'Sanctuary Rear Balcony Wide Shot \u2014 DO NOT MOVE',
			group: 'Sanctuary',
			favorite: true,
		},
		// things mDNS dragged in that are not cameras and never will be
		{
			...base,
			id: 'q-printer',
			ip: '192.168.1.58',
			mac: '00:1B:63:84:45:E6',
			serial: 'CN0J4K2L',
			model: 'OfficeJet Pro 9015e',
			firmware: '2435A',
			nickname: 'HP OfficeJet',
			kind: 'printer',
			snapshot: false,
			snapshotWorks: false,
			authBehaviour: 'always-fails' as AuthBehaviour,
		},
		{
			...base,
			id: 'q-laptop',
			ip: '192.168.1.61',
			mac: '3C:22:FB:91:0D:AA',
			serial: undefined,
			model: undefined,
			firmware: undefined,
			nickname: "dana's-macbook-pro",
			kind: 'unknown',
			snapshot: false,
			snapshotWorks: false,
			authBehaviour: 'always-fails' as AuthBehaviour,
		},
		// no MAC, no kind, no name — just something answering on the network
		{
			...base,
			id: 'q-ssh-host',
			ip: '192.168.1.64',
			mac: undefined,
			serial: undefined,
			model: undefined,
			firmware: undefined,
			nickname: null,
			kind: undefined,
			snapshot: false,
			snapshotWorks: false,
			authBehaviour: 'always-fails' as AuthBehaviour,
		},
		// two devices claiming the same IP after a DHCP reassignment
		{
			...base,
			id: 'q-dhcp-a',
			ip: '192.168.1.42',
			mac: '00:1A:2B:3C:4D:70',
			serial: 'PTZ-9920061',
			model: 'F60.HID',
			firmware: '1.4.0',
			nickname: 'Gym North',
			group: 'Gym',
			lastSeen: now - 47_000,
		},
		{
			...base,
			id: 'q-dhcp-b',
			ip: '192.168.1.42',
			mac: '00:1A:2B:3C:4D:71',
			serial: 'PTZ-9920062',
			model: 'F60.HID',
			firmware: '1.4.0',
			nickname: 'Gym South',
			group: 'Gym',
		},
		// a camera that reports no MAC
		{
			...base,
			id: 'q-no-mac',
			ip: '192.168.1.77',
			mac: undefined,
			serial: 'PTZ-9920071',
			model: 'F51.HID',
			firmware: '1.2.3',
			nickname: 'Overflow Wide',
			group: 'Overflow',
		},
		// offline inside the grace window
		{
			...base,
			id: 'q-offline-recent',
			ip: '192.168.1.81',
			mac: '00:1A:2B:3C:4D:72',
			serial: 'PTZ-9920081',
			model: 'F53.HID',
			firmware: '2.0.1',
			nickname: 'Studio B Left',
			group: 'Studio B',
			online: false,
			lastSeen: now - 40_000,
		},
		// long gone, and a model code nobody has seen before
		{
			...base,
			id: 'q-unknown-model',
			ip: '192.168.1.91',
			mac: '00:1A:2B:3C:4D:74',
			serial: 'PTZ-9920091',
			model: 'X27.QQ-ENG',
			firmware: '0.9.0-rc4',
			nickname: 'Engineering Sample',
			online: false,
			lastSeen: now - 6 * 60 * 60 * 1000,
		},
		// advertises a snapshot it cannot actually serve
		{
			...base,
			id: 'q-broken-snapshot',
			ip: '192.168.1.95',
			mac: '00:1A:2B:3C:4D:75',
			serial: 'PTZ-9920101',
			model: 'F84.HI',
			firmware: '1.4.0',
			nickname: 'Drum Cam',
			snapshot: true,
			snapshotWorks: false,
		},
		// slow to answer auth — forces a loading state
		{
			...base,
			id: 'q-slow-auth',
			ip: '192.168.1.98',
			mac: '00:1A:2B:3C:4D:76',
			serial: 'PTZ-9920111',
			model: 'P11.HI',
			firmware: '1.2.3',
			nickname: 'Lecture Capture 1',
			group: 'Lecture Capture',
			authBehaviour: 'slow' as AuthBehaviour,
		},
		// answers 200 with a body that is not what the contract says
		{
			...base,
			id: 'q-malformed-auth',
			ip: '192.168.1.99',
			mac: '00:1A:2B:3C:4D:77',
			serial: 'PTZ-9920112',
			model: 'P11.HI',
			firmware: '1.2.3',
			nickname: 'Lecture Capture 2',
			group: 'Lecture Capture',
			authBehaviour: 'malformed' as AuthBehaviour,
		},
	];
}

/** An ordinary, well-behaved camera. */
export function makeFiller(
	rand: () => number,
	now: number,
	index: number,
): ServerDevice {
	const octet = 100 + Math.floor(rand() * 150);
	const hasGroup = rand() < 0.35;
	const hasNickname = rand() < 0.7;
	const offline = rand() < 0.08;
	return {
		id: `d-${index}-${hex(rand, 6)}`,
		ip: `192.168.1.${octet}`,
		mac: mac(rand),
		serial: `PTZ-${Math.floor(rand() * 9_000_000 + 1_000_000)}`,
		model: MODELS[Math.floor(rand() * MODELS.length)],
		firmware: FIRMWARES[Math.floor(rand() * FIRMWARES.length)],
		nickname: hasNickname
			? NICKNAMES[Math.floor(rand() * NICKNAMES.length)]
			: null,
		group: hasGroup ? GROUPS[Math.floor(rand() * GROUPS.length)] : null,
		favorite: rand() < 0.12,
		snapshot: true,
		snapshotWorks: true,
		online: !offline,
		lastSeen: offline ? now - Math.floor(rand() * 120_000) : now,
		authState: 'unknown',
		kind: 'camera',
		authBehaviour: 'normal',
		pinned: false,
	};
}

/** Build a fleet for a seed: every quirk, plus random filler, 15-75 total. */
export function buildFleet(seed: number, now: number): ServerDevice[] {
	const rand = mulberry32(seed);
	const quirks = quirkDevices(now);
	const fillerCount = 8 + Math.floor(rand() * 52);
	const filler: ServerDevice[] = [];
	for (let i = 0; i < fillerCount; i++) filler.push(makeFiller(rand, now, i));

	// Interleave so the quirks aren't all clustered at the top of the list.
	const out: ServerDevice[] = [];
	const step = Math.max(1, Math.floor(filler.length / (quirks.length + 1)));
	let q = 0;
	for (let i = 0; i < filler.length; i++) {
		out.push(filler[i]);
		if (i > 0 && i % step === 0 && q < quirks.length) out.push(quirks[q++]);
	}
	while (q < quirks.length) out.push(quirks[q++]);
	return out;
}

export { mulberry32 };
