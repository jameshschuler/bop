export interface Me {
	id: string;
	displayName: string | null;
}

export interface LeagueSummary {
	id: string;
	name: string;
	ownerId: string;
	playerCount: number;
}

export interface LeaguePlayer {
	userId: string;
	displayName: string;
	joinedAt: string;
}

export interface League {
	id: string;
	name: string;
	ownerId: string;
	inviteCode: string;
	picksPerPlayer: number;
	votesPerPlayer: number;
	pointsPerVote: number;
	podiumPoints: number[];
	allowGuests: boolean;
	players: LeaguePlayer[];
}

export interface NewLeague {
	name: string;
	picksPerPlayer: number;
	votesPerPlayer: number;
	pointsPerVote: number;
	podiumPoints: number[];
	allowGuests: boolean;
}

export interface LeagueRef {
	id: string;
}

export interface Invite {
	id: string;
	name: string;
	ownerName: string;
	playerCount: number;
	allowGuests: boolean;
}
