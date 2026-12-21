/**
 * The shape the discovery backend actually returns. Do not edit.
 *
 * Several fields are optional or loosely typed because that is genuinely what
 * comes back. `serial` really does arrive as a number from one model family.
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
	/** Epoch milliseconds. */
	lastSeen: number;
	authState: 'unknown' | 'ok' | 'failed';
	/** 'camera' for cameras. Other values, and undefined, happen. */
	kind?: string;
};
