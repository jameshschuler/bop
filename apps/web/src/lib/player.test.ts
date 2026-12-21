import { describe, expect, it } from "vitest";
import { type AudioElement, createPlayer, type PlayerState } from "./player";

const midnightCity = "https://audio-ssl.itunes.apple.com/midnight-city.m4a";
const kids = "https://audio-ssl.itunes.apple.com/kids.m4a";
const idle = { url: null, loading: false };
const loading = (url: string) => ({ url, loading: true });
const playing = (url: string) => ({ url, loading: false });

function fakeAudio(play: () => Promise<void> = () => Promise.resolve()) {
	const listeners = new Map<string, (() => void)[]>();
	const audio = {
		src: "",
		paused: true,
		loads: 0,
		play() {
			audio.paused = false;
			return play();
		},
		pause() {
			audio.paused = true;
		},
		load() {
			audio.loads++;
		},
		removeAttribute: () => {
			audio.src = "";
		},
		addEventListener: (type: string, listener: () => void) => {
			listeners.set(type, [...(listeners.get(type) ?? []), listener]);
		},
		removeEventListener: (type: string, listener: () => void) => {
			listeners.set(
				type,
				(listeners.get(type) ?? []).filter((l) => l !== listener),
			);
		},
		emit: (type: string) => {
			for (const listener of listeners.get(type) ?? []) {
				listener();
			}
		},
	};
	return audio satisfies AudioElement;
}

function setup(play?: () => Promise<void>) {
	const audio = fakeAudio(play);
	const changes: PlayerState[] = [];
	const player = createPlayer(audio, (state) => changes.push(state));
	return { audio, changes, player };
}

async function settle() {
	await Promise.resolve();
	await Promise.resolve();
}

describe("createPlayer", () => {
	it("loads a song, then shows it playing once sound starts", () => {
		const { audio, changes, player } = setup();
		player.toggle(midnightCity);
		audio.emit("playing");
		expect(audio.src).toBe(midnightCity);
		expect(audio.paused).toBe(false);
		expect(changes).toEqual([loading(midnightCity), playing(midnightCity)]);
	});

	it("pauses the song that's playing", () => {
		const { audio, changes, player } = setup();
		player.toggle(midnightCity);
		player.toggle(midnightCity);
		expect(audio.paused).toBe(true);
		expect(changes).toEqual([loading(midnightCity), idle]);
	});

	it("switches to another song", () => {
		const { audio, changes, player } = setup();
		player.toggle(midnightCity);
		player.toggle(kids);
		expect(audio.src).toBe(kids);
		expect(changes).toEqual([loading(midnightCity), loading(kids)]);
	});

	it("stops when the preview ends", () => {
		const { audio, changes, player } = setup();
		player.toggle(midnightCity);
		audio.emit("ended");
		expect(changes).toEqual([loading(midnightCity), idle]);
	});

	it("stops when told to, and does nothing when already stopped", () => {
		const { audio, changes, player } = setup();
		player.stop();
		player.toggle(midnightCity);
		player.stop();
		expect(audio.paused).toBe(true);
		expect(changes).toEqual([loading(midnightCity), idle]);
	});

	it("stops when the preview can't play", async () => {
		const { changes, player } = setup(() =>
			Promise.reject(new Error("blocked")),
		);
		player.toggle(midnightCity);
		await settle();
		expect(changes).toEqual([loading(midnightCity), idle]);
	});

	it("keeps the new song when an earlier one fails late", async () => {
		let failFirst: (error: Error) => void = () => {};
		const plays = [
			new Promise<void>((_resolve, reject) => {
				failFirst = reject;
			}),
			Promise.resolve(),
		];
		const { changes, player } = setup(() => plays.shift() ?? Promise.resolve());
		player.toggle(midnightCity);
		player.toggle(kids);
		failFirst(new Error("blocked"));
		await settle();
		expect(changes).toEqual([loading(midnightCity), loading(kids)]);
	});

	it("lets go of the clip and stops listening when destroyed", () => {
		const { audio, changes, player } = setup();
		player.toggle(midnightCity);
		player.destroy();
		audio.emit("ended");
		expect(audio.paused).toBe(true);
		expect(audio.src).toBe("");
		expect(audio.loads).toBe(1);
		expect(changes).toEqual([loading(midnightCity)]);
	});
});
