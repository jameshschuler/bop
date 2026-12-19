import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "#/components/shared/ErrorState";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import type { useAddPick } from "#/hooks/useAddPick";
import { songSearchQuery } from "#/lib/queries";
import { SongRow } from "./SongRow";

interface SongResultsProps {
	query: string;
	pickedIds: string[];
	addPick: ReturnType<typeof useAddPick>;
}

export function SongResults({ query, pickedIds, addPick }: SongResultsProps) {
	const songs = useQuery(songSearchQuery(query));

	if (songs.isPending) {
		return (
			<output aria-label="Searching" className="flex flex-col gap-2">
				<Skeleton className="h-16 w-full" />
				<Skeleton className="h-16 w-full" />
				<Skeleton className="h-16 w-full" />
			</output>
		);
	}
	if (songs.isError) {
		return (
			<ErrorState
				message="Couldn't search Apple Music."
				onRetry={() => songs.refetch()}
			/>
		);
	}
	if (songs.data.length === 0) {
		return (
			<p className="break-words text-sm text-muted-foreground">
				No songs match "{query}".
			</p>
		);
	}
	return (
		<ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
			{songs.data.map((song) => {
				const picked = pickedIds.includes(song.id);
				return (
					<li key={song.id}>
						<SongRow song={song}>
							<Button
								variant={picked ? "ghost" : "outline"}
								size="lg"
								disabled={picked || addPick.isPending}
								onClick={() => addPick.mutate(song.id)}
							>
								{picked
									? "Picked"
									: addPick.isPending && addPick.variables === song.id
										? "Picking…"
										: "Pick"}
							</Button>
						</SongRow>
					</li>
				);
			})}
		</ul>
	);
}
