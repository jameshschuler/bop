import { useRouter } from "@tanstack/react-router";
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import {
	createPlayer,
	idlePlayer,
	type Player,
	type PlayerState,
} from "#/lib/player";

export interface PlayerContextValue extends PlayerState {
	toggle: (url: string) => void;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
	const player = useRef<Player | null>(null);
	const [state, setState] = useState(idlePlayer);
	const router = useRouter();

	useEffect(() => {
		const created = createPlayer(new Audio(), setState);
		player.current = created;
		const unsubscribe = router.subscribe("onBeforeNavigate", created.stop);
		return () => {
			unsubscribe();
			created.destroy();
		};
	}, [router]);

	const toggle = useCallback((url: string) => player.current?.toggle(url), []);
	const value = useMemo(() => ({ ...state, toggle }), [state, toggle]);

	return <PlayerContext value={value}>{children}</PlayerContext>;
}

export function usePlayerContext(): PlayerContextValue {
	const value = useContext(PlayerContext);
	if (!value) {
		throw new Error("usePlayerContext must be used inside PlayerProvider");
	}
	return value;
}
