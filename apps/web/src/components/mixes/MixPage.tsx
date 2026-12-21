import { useQuery } from "@tanstack/react-query";
import { TwoColumn } from "#/components/layout/TwoColumn";
import { ErrorState } from "#/components/shared/ErrorState";
import { NotFound } from "#/components/shared/NotFound";
import { Skeleton } from "#/components/ui/skeleton";
import { ApiError } from "#/lib/http-errors";
import { playerProgress } from "#/lib/mixes";
import { mixQuery } from "#/lib/queries";
import { Ballot } from "./Ballot";
import { MixHeader } from "./MixHeader";
import { MixResults } from "./MixResults";
import { MyPicks } from "./MyPicks";
import { PlayerProgress } from "./PlayerProgress";
import { SongSearch } from "./SongSearch";

export function MixPage({ mixId }: { mixId: string }) {
	const { data: mix, error, refetch } = useQuery(mixQuery(mixId));

	if (error instanceof ApiError && error.status === 404) {
		return (
			<NotFound
				title="Mix not found"
				description="The link may be wrong, or you're not in this club."
			/>
		);
	}
	if (error) {
		return (
			<ErrorState message="Couldn't load this mix." onRetry={() => refetch()} />
		);
	}
	if (!mix) {
		return (
			<output aria-label="Loading mix" className="flex flex-col gap-4">
				<Skeleton className="h-4 w-32" />
				<Skeleton className="h-7 w-56" />
				<Skeleton className="h-32 w-full" />
			</output>
		);
	}
	const progress = playerProgress(mix);
	const canPick =
		mix.status === "picking" && mix.myPicks.length < mix.picksPerPlayer;

	return (
		<section className="flex flex-col gap-6">
			<MixHeader mix={mix} />
			<TwoColumn
				main={
					<>
						{mix.status === "voting" && <Ballot mix={mix} />}
						{mix.status === "done" && <MixResults mix={mix} />}
						{(mix.status === "picking" || mix.status === "scoring") && (
							<MyPicks mix={mix} />
						)}
						{canPick && <SongSearch mix={mix} />}
					</>
				}
				aside={progress && <PlayerProgress progress={progress} />}
			/>
		</section>
	);
}
