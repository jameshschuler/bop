export interface Me {
	id: string;
	displayName: string | null;
	avatarUrl: string | null;
}

export interface ClubSummary {
	id: string;
	name: string;
	ownerId: string;
	playerCount: number;
	mixCount: number;
	scoredMixCount: number;
	myPoints: number;
	myRank: number;
	latestMix: MixListItem | null;
}

export interface ClubPlayer {
	userId: string;
	displayName: string;
	avatarUrl: string | null;
	joinedAt: string;
	points: number;
	rank: number;
	votes: number;
	wins: number;
	mixesPlayed: number;
}

export interface Club {
	id: string;
	name: string;
	ownerId: string;
	inviteCode: string;
	picksPerPlayer: number;
	votesPerPlayer: number;
	pointsPerVote: number;
	podiumPoints: number[];
	allowGuests: boolean;
	players: ClubPlayer[];
	mixes: MixListItem[];
}

export interface NewClub {
	name: string;
	picksPerPlayer: number;
	votesPerPlayer: number;
	pointsPerVote: number;
	podiumPoints: number[];
	allowGuests: boolean;
}

export interface ClubRef {
	id: string;
}

export interface Invite {
	id: string;
	name: string;
	ownerName: string;
	playerCount: number;
	allowGuests: boolean;
}

export type MixStatus = "picking" | "voting" | "scoring" | "done";

export interface MixSummary {
	id: string;
	theme: string;
	picksCloseAt: string;
	votesCloseAt: string;
	status: MixStatus;
}

export interface MixWinner {
	displayName: string;
	ties: number;
	title: string;
	artist: string;
	artworkUrl: string | null;
}

export interface MixProgress {
	done: number;
	total: number;
}

export interface MyResult {
	rank: number;
	points: number;
}

export interface MixListItem extends MixSummary {
	picksPerPlayer: number;
	picks: number;
	votes: number;
	votesAllowed: number;
	progress: MixProgress | null;
	winner: MixWinner | null;
	myResult: MyResult | null;
}

export interface Song {
	id: string;
	title: string;
	artist: string;
	artworkUrl: string | null;
	previewUrl: string | null;
}

export interface Pick {
	id: string;
	appleMusicId: string;
	title: string;
	artist: string;
	artworkUrl: string | null;
	previewUrl: string | null;
}

export interface Mix extends MixSummary {
	clubId: string;
	clubName: string;
	ownerId: string;
	picksPerPlayer: number;
	votesPerPlayer: number;
	players: MixPlayer[];
	myPicks: Pick[];
	ballot: BallotSong[];
	picked: boolean;
	votesUsed: number;
	votesAllowed: number;
	results: MixResult[];
}

export interface ResultPick extends Pick {
	votes: number;
}

export interface MixResult {
	userId: string;
	displayName: string;
	avatarUrl: string | null;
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

export interface MixPlayer {
	userId: string;
	displayName: string;
	avatarUrl: string | null;
	picks: number;
	votes: number;
	votesAllowed: number;
}

export interface NewMix {
	theme: string;
	picksCloseAt: string;
	votesCloseAt: string;
}

export interface MixRef {
	id: string;
}

export interface BestPick extends Song {
	appleMusicId: string;
	theme: string;
	votes: number;
}

export interface PlayerStats {
	clubs: number;
	mixesPlayed: number;
	wins: number;
	podiums: number;
	points: number;
	votes: number;
	bestPick: BestPick | null;
}
