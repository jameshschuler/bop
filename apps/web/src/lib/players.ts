export const maxNameLength = 50;

export function tidyName(text: string): string {
	return text.trim().replace(/\s+/g, " ");
}
