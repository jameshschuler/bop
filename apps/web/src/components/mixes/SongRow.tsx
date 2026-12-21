import type { Song } from "#/types/api";
import { SongArtwork } from "./SongArtwork";

interface SongRowProps {
	song: Pick<Song, "title" | "artist" | "artworkUrl" | "previewUrl">;
	children?: React.ReactNode;
}

export function SongRow({ song, children }: SongRowProps) {
	return (
		<div className="flex min-w-0 items-center gap-3 p-3">
			<SongArtwork song={song} />
			<div className="flex min-w-0 flex-1 flex-col">
				<span className="truncate font-medium">{song.title}</span>
				<span className="truncate text-sm text-muted-foreground">
					{song.artist}
				</span>
			</div>
			{children}
		</div>
	);
}
