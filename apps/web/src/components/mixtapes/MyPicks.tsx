import { Notice } from "#/components/shared/Notice";
import { Button } from "#/components/ui/button";
import { useRemovePick } from "#/hooks/useRemovePick";
import { formatPicksLeft } from "#/lib/mixtapes";
import type { Mixtape } from "#/types/api";
import { SongRow } from "./SongRow";

export function MyPicks({ mixtape }: { mixtape: Mixtape }) {
	const removePick = useRemovePick(mixtape.id);
	const picking = mixtape.status === "picking";

	return (
		<div className="flex flex-col gap-2">
			<h2 className="font-medium">Your picks</h2>
			{picking && (
				<p className="text-sm text-muted-foreground">
					{formatPicksLeft(mixtape.myPicks.length, mixtape.picksPerPlayer)}
				</p>
			)}
			{!picking && mixtape.myPicks.length === 0 && (
				<Notice title="You didn't pick a song for this one" />
			)}
			{mixtape.myPicks.length > 0 && (
				<ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
					{mixtape.myPicks.map((pick) => (
						<li key={pick.id}>
							<SongRow song={pick}>
								{picking && (
									<Button
										variant="ghost"
										size="lg"
										disabled={removePick.isPending}
										onClick={() => removePick.mutate(pick.id)}
									>
										{removePick.isPending && removePick.variables === pick.id
											? "Removing…"
											: "Remove"}
									</Button>
								)}
							</SongRow>
						</li>
					))}
				</ul>
			)}
			{removePick.error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't remove it: {removePick.error.message}.
				</p>
			)}
		</div>
	);
}
