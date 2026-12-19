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
	points: number;
	rank: number;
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
	mixtapes: MixtapeSummary[];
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

export type MixtapeStatus = "picking" | "voting" | "scoring" | "done";

export interface MixtapeSummary {
	id: string;
	theme: string;
	picksCloseAt: string;
	votesCloseAt: string;
	status: MixtapeStatus;
}

export interface Song {
	id: string;
	title: string;
	artist: string;
	artworkUrl: string | null;
}

export interface Pick {
	id: string;
	appleMusicId: string;
	title: string;
	artist: string;
	artworkUrl: string | null;
}

export interface Mixtape extends MixtapeSummary {
	leagueId: string;
	leagueName: string;
	ownerId: string;
	picksPerPlayer: number;
	votesPerPlayer: number;
	players: MixtapePlayer[];
	myPicks: Pick[];
	ballot: BallotSong[];
	picked: boolean;
	votesUsed: number;
	votesAllowed: number;
	results: MixtapeResult[];
}

export interface ResultPick extends Pick {
	votes: number;
}

export interface MixtapeResult {
	userId: string;
	displayName: string;
	rank: number;
	votes: number;
	voted: boolean;
	points: number;
	picks: ResultPick[];
}

export interface BallotSong extends Pick {
	mine: boolean;
	voted: boolean;
}

export interface MixtapePlayer {
	userId: string;
	displayName: string;
	picks: number;
	votes: number;
	votesAllowed: number;
}

export interface NewMixtape {
	theme: string;
	picksCloseAt: string;
	votesCloseAt: string;
}

export interface MixtapeRef {
	id: string;
}
