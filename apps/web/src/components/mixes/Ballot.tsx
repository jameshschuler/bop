import { cn } from "cn";
import { Notice } from "#/components/shared/Notice";
import { Button } from "#/components/ui/button";
import { useToggleVote } from "#/hooks/useToggleVote";
import { formatVotesLeft } from "#/lib/mixes";
import type { Mix } from "#/types/api";
import { SongRow } from "./SongRow";

export function Ballot({ mix }: { mix: Mix }) {
	const toggleVote = useToggleVote(mix.id);
	const outOfVotes = mix.votesUsed >= mix.votesAllowed;

	if (mix.ballot.length === 0) {
		return <Notice title="Nobody picked a song for this one" />;
	}
	return (
		<div className="flex flex-col gap-2">
			<h2 className="font-medium">Vote</h2>
			<p className="text-sm text-muted-foreground">
				{formatVotesLeft(mix.picked, mix.votesUsed, mix.votesAllowed)} Nobody
				sees who picked what until the results.
			</p>
			<ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
				{mix.ballot.map((song) => {
					const pending =
						toggleVote.isPending && toggleVote.variables?.pickId === song.id;
					return (
						<li key={song.id}>
							<SongRow song={song}>
								{song.mine && (
									<span className="whitespace-nowrap px-2.5 text-sm text-muted-foreground">
										Your pick
									</span>
								)}
								{mix.picked && !song.mine && (
									<Button
										variant={song.voted ? "default" : "outline"}
										size="lg"
										aria-pressed={song.voted}
										className={cn(
											song.voted &&
												toggleVote.variables?.pickId === song.id &&
												"animate-in duration-300 zoom-in-90",
										)}
										disabled={
											toggleVote.isPending || (!song.voted && outOfVotes)
										}
										onClick={() =>
											toggleVote.mutate({ pickId: song.id, vote: !song.voted })
										}
									>
										{pending ? "Saving…" : song.voted ? "Voted" : "Vote"}
									</Button>
								)}
							</SongRow>
						</li>
					);
				})}
			</ul>
			{toggleVote.error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't save your vote: {toggleVote.error.message}.
				</p>
			)}
		</div>
	);
}
