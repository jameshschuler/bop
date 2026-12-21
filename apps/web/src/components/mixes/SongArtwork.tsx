import { cn } from "cn";
import { LoaderCircleIcon, PauseIcon, PlayIcon } from "lucide-react";
import { Button } from "#/components/ui/button";
import { usePlayerContext } from "#/contexts/player-context";
import type { Song } from "#/types/api";

interface SongArtworkProps {
	song: Pick<Song, "title" | "artworkUrl" | "previewUrl">;
}

export function SongArtwork({ song }: SongArtworkProps) {
	const player = usePlayerContext();
	const art = song.artworkUrl ? (
		<img
			src={song.artworkUrl}
			alt=""
			loading="lazy"
			className="size-full object-cover"
		/>
	) : (
		<div className="size-full bg-muted" />
	);

	if (!song.previewUrl) {
		return (
			<div className="size-10 shrink-0 overflow-hidden rounded-md">{art}</div>
		);
	}
	const previewUrl = song.previewUrl;
	const current = player.url === previewUrl;
	const Icon = !current
		? PlayIcon
		: player.loading
			? LoaderCircleIcon
			: PauseIcon;
	return (
		<Button
			variant="ghost"
			aria-label={`${current ? "Stop" : "Play"} a preview of ${song.title}`}
			onClick={() => player.toggle(previewUrl)}
			className="relative size-10 shrink-0 overflow-hidden rounded-md p-0"
		>
			{art}
			<span
				className={cn(
					"absolute inset-0 flex items-center justify-center transition-colors",
					current
						? "bg-primary/85 text-primary-foreground"
						: "bg-foreground/35 text-background hover:bg-foreground/50",
				)}
			>
				<Icon
					className={cn(
						"size-4",
						current && player.loading ? "animate-spin" : "fill-current",
					)}
				/>
			</span>
		</Button>
	);
}
