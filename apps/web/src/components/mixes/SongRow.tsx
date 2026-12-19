interface SongRowProps {
	song: { title: string; artist: string; artworkUrl: string | null };
	children?: React.ReactNode;
}

export function SongRow({ song, children }: SongRowProps) {
	return (
		<div className="flex min-w-0 items-center gap-3 p-3">
			{song.artworkUrl ? (
				<img
					src={song.artworkUrl}
					alt=""
					loading="lazy"
					className="size-10 shrink-0 rounded-md object-cover"
				/>
			) : (
				<div className="size-10 shrink-0 rounded-md bg-muted" />
			)}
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
