export type ThemeChoice = "system" | "light" | "dark";

export const themeKey = "bop-theme";

export const themeColors = { light: "#ffffff", dark: "#0a0a0a" };

// readThemeChoice and applyTheme also run as an inline script before the page paints, so each
// can only use what's inside its own body.
export function readThemeChoice(key: string): ThemeChoice {
	try {
		const value = localStorage.getItem(key);
		return value === "light" || value === "dark" ? value : "system";
	} catch {
		return "system";
	}
}

export function applyTheme(choice: ThemeChoice): void {
	const dark =
		choice === "dark" ||
		(choice === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
	const root = document.documentElement;
	root.classList.toggle("dark", dark);
	root.style.colorScheme = dark ? "dark" : "light";
}

export function saveThemeChoice(key: string, choice: ThemeChoice): void {
	try {
		localStorage.setItem(key, choice);
	} catch {}
}

export const themeScript = `(${applyTheme.toString()})((${readThemeChoice.toString()})(${JSON.stringify(themeKey)}))`;
