import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	applyTheme,
	readThemeChoice,
	saveThemeChoice,
	themeKey,
	themeScript,
} from "./theme";

let stored: Map<string, string>;
let systemDark: boolean;
let classes: Set<string>;
let style: { colorScheme?: string };

function blockStorage() {
	const blocked = () => {
		throw new Error("storage is blocked");
	};
	vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
}

beforeEach(() => {
	stored = new Map();
	systemDark = false;
	classes = new Set();
	style = {};
	vi.stubGlobal("localStorage", {
		getItem: (key: string) => stored.get(key) ?? null,
		setItem: (key: string, value: string) => stored.set(key, value),
	});
	vi.stubGlobal("matchMedia", () => ({ matches: systemDark }));
	vi.stubGlobal("document", {
		documentElement: {
			classList: {
				toggle: (name: string, on: boolean) =>
					on ? classes.add(name) : classes.delete(name),
			},
			style,
		},
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("readThemeChoice", () => {
	it.each([
		["light", "light"],
		["dark", "dark"],
		["system", "system"],
		["purple", "system"],
	])("%j is %s", (value, want) => {
		stored.set(themeKey, value);
		expect(readThemeChoice(themeKey)).toBe(want);
	});

	it("is system when nothing is saved", () => {
		expect(readThemeChoice(themeKey)).toBe("system");
	});

	it("is system when storage is blocked", () => {
		blockStorage();
		expect(readThemeChoice(themeKey)).toBe("system");
	});
});

describe("saveThemeChoice", () => {
	it("saves the choice for next time", () => {
		saveThemeChoice(themeKey, "dark");
		expect(readThemeChoice(themeKey)).toBe("dark");
	});

	it("does nothing when storage is blocked", () => {
		blockStorage();
		expect(() => saveThemeChoice(themeKey, "dark")).not.toThrow();
	});
});

describe("applyTheme", () => {
	it.each([
		["system", false, false],
		["system", true, true],
		["light", true, false],
		["dark", false, true],
	] as const)("%s on a device in dark mode %s is dark: %s", (choice, system, wantDark) => {
		systemDark = system;

		applyTheme(choice);

		expect(classes.has("dark")).toBe(wantDark);
		expect(style.colorScheme).toBe(wantDark ? "dark" : "light");
	});

	it("applies the choice even when storage is blocked", () => {
		blockStorage();

		applyTheme("dark");

		expect(classes.has("dark")).toBe(true);
	});
});

describe("themeScript", () => {
	it("applies the saved choice on its own", () => {
		stored.set(themeKey, "dark");

		new Function(themeScript)();

		expect(classes.has("dark")).toBe(true);
	});

	it("follows the device when nothing is saved", () => {
		systemDark = true;

		new Function(themeScript)();

		expect(classes.has("dark")).toBe(true);
	});
});
