export const avatarSide = 256;

export function initials(name: string): string {
	const words = name.trim().split(/\s+/).filter(Boolean);
	if (words.length === 0) {
		return "?";
	}
	const first = Array.from(words[0])[0];
	const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : "";
	return (first + last).toUpperCase();
}

export function squareCrop(
	width: number,
	height: number,
): { x: number; y: number; side: number } {
	const side = Math.min(width, height);
	return {
		x: Math.floor((width - side) / 2),
		y: Math.floor((height - side) / 2),
		side,
	};
}

export async function resizeAvatar(file: Blob): Promise<Blob> {
	const bitmap = await createImageBitmap(file).catch(() => {
		throw new Error("That file isn't a photo we can use");
	});
	const { x, y, side } = squareCrop(bitmap.width, bitmap.height);
	const canvas = document.createElement("canvas");
	canvas.width = avatarSide;
	canvas.height = avatarSide;
	const context = canvas.getContext("2d");
	if (!context) {
		throw new Error("Couldn't read that photo");
	}
	context.fillStyle = "#fff";
	context.fillRect(0, 0, avatarSide, avatarSide);
	context.drawImage(bitmap, x, y, side, side, 0, 0, avatarSide, avatarSide);
	bitmap.close();
	return new Promise((resolve, reject) =>
		canvas.toBlob(
			(blob) =>
				blob ? resolve(blob) : reject(new Error("Couldn't read that photo")),
			"image/jpeg",
			0.9,
		),
	);
}
