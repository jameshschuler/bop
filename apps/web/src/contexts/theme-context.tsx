import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
	applyTheme,
	readThemeChoice,
	saveThemeChoice,
	type ThemeChoice,
	themeKey,
} from "#/lib/theme";

export interface ThemeContextValue {
	choice: ThemeChoice;
	choose: (choice: ThemeChoice) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
	const [choice, setChoice] = useState<ThemeChoice>(() =>
		typeof window === "undefined" ? "system" : readThemeChoice(themeKey),
	);

	useEffect(() => {
		const syncTabs = (event: StorageEvent) => {
			if (event.key === themeKey) {
				setChoice(readThemeChoice(themeKey));
			}
		};
		window.addEventListener("storage", syncTabs);
		return () => window.removeEventListener("storage", syncTabs);
	}, []);

	useEffect(() => {
		applyTheme(choice);
		if (choice !== "system") {
			return;
		}
		const system = matchMedia("(prefers-color-scheme: dark)");
		const follow = () => applyTheme("system");
		system.addEventListener("change", follow);
		return () => system.removeEventListener("change", follow);
	}, [choice]);

	const value = useMemo(
		() => ({
			choice,
			choose: (next: ThemeChoice) => {
				saveThemeChoice(themeKey, next);
				setChoice(next);
			},
		}),
		[choice],
	);

	return <ThemeContext value={value}>{children}</ThemeContext>;
}

export function useThemeContext(): ThemeContextValue {
	const value = useContext(ThemeContext);
	if (!value) {
		throw new Error("useThemeContext must be used inside ThemeProvider");
	}
	return value;
}
