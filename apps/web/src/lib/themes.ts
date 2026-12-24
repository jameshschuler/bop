import { tidyName } from "./players";

export const mixThemes = [
	"Songs for a long drive",
	"First song you ever bought",
	"Covers better than the original",
	"Songs from your first concert",
	"A song that reminds you of summer",
	"Your go-to karaoke song",
	"Songs to cook dinner to",
	"A one-hit wonder that deserved more",
	"Songs with a city in the title",
	"The best song from a movie",
	"Something your parents played",
	"A song you'd walk out to",
	"Rainy day songs",
	"Songs under two and a half minutes",
	"A song in a language you don't speak",
	"Best opening track on an album",
	"Songs to clean the house to",
	"A guilty pleasure",
	"Songs with a color in the title",
	"Your favorite song from high school",
	"Best song to run to",
	"A song that makes you cry",
	"Songs for a Sunday morning",
	"A song with a great key change",
	"Duets",
	"Songs about getting older",
	"The best song of the last 12 months",
	"Songs you'd play at a wedding",
	"A deep cut from an artist everyone knows",
	"Songs with a number in the title",
	"A song you found through a TV show",
	"Breakup songs",
	"Songs for a 2 a.m. drive home",
	"Best instrumental",
	"A song from the year you were born",
	"Songs that start with a whistle, clap or snap",
	"The best live recording",
	"A song you'd put on a mixtape for a crush",
	"Songs about food",
	"Songs to fall asleep to",
	"A song that sounds like the ocean",
	"Best song by a band that broke up",
	"Songs with a great bass line",
	"A song you only like because of one line",
	"Songs about dancing",
	"Songs from a video game",
	"A song everyone should know the words to",
	"Songs for the first warm day of spring",
	"Best song from a debut album",
	"A song you'd play to win an argument",
	"Songs about home",
	"Road trip sing-alongs",
	"A song that's better at full volume",
	"Songs about the weather",
	"The best song over seven minutes",
	"A song your friends haven't heard of",
	"Songs for a dinner party",
	"A song that should've been a single",
	"Songs about animals",
	"Holiday songs that aren't overplayed",
] as const;

function seededRandom(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function themeIdeas(
	used: string[],
	count: number,
	seed: number,
	avoid = "",
): string[] {
	const key = (theme: string) => tidyName(theme).toLowerCase();
	const usedKeys = new Set(used.map(key));
	const random = seededRandom(seed);
	const candidates = mixThemes.filter((theme) => key(theme) !== key(avoid));
	const fresh = shuffle(
		candidates.filter((theme) => !usedKeys.has(key(theme))),
		random,
	);
	const repeats = shuffle(
		candidates.filter((theme) => usedKeys.has(key(theme))),
		random,
	);
	return [...fresh, ...repeats].slice(0, count);
}

function shuffle(themes: string[], random: () => number): string[] {
	for (let i = themes.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[themes[i], themes[j]] = [themes[j], themes[i]];
	}
	return themes;
}

export function newSeed(): number {
	return Math.floor(Math.random() * 2 ** 32);
}
