type AudioEvent = "ended" | "playing";

export interface AudioElement {
	src: string;
	play: () => Promise<void>;
	pause: () => void;
	load: () => void;
	removeAttribute: (name: "src") => void;
	addEventListener: (type: AudioEvent, listener: () => void) => void;
	removeEventListener: (type: AudioEvent, listener: () => void) => void;
}

export interface PlayerState {
	url: string | null;
	loading: boolean;
}

export const idlePlayer: PlayerState = { url: null, loading: false };

export interface Player {
	toggle: (url: string) => void;
	stop: () => void;
	destroy: () => void;
}

export function createPlayer(
	audio: AudioElement,
	onChange: (state: PlayerState) => void,
): Player {
	let state = idlePlayer;
	const set = (next: PlayerState) => {
		state = next;
		onChange(next);
	};
	const stop = () => {
		audio.pause();
		if (state.url !== null) {
			set(idlePlayer);
		}
	};
	const ended = () => set(idlePlayer);
	const playing = () => {
		if (state.url !== null) {
			set({ url: state.url, loading: false });
		}
	};
	audio.addEventListener("ended", ended);
	audio.addEventListener("playing", playing);

	return {
		toggle(url) {
			if (state.url === url) {
				stop();
				return;
			}
			audio.src = url;
			set({ url, loading: true });
			audio.play().catch(() => {
				if (state.url === url) {
					set(idlePlayer);
				}
			});
		},
		stop,
		destroy() {
			audio.pause();
			audio.removeAttribute("src");
			audio.load();
			audio.removeEventListener("ended", ended);
			audio.removeEventListener("playing", playing);
		},
	};
}
