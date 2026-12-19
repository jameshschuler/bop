import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ErrorState } from "#/components/shared/ErrorState";
import { NotFound } from "#/components/shared/NotFound";
import { Skeleton } from "#/components/ui/skeleton";
import { useAuthUser } from "#/hooks/useAuthUser";
import { ApiError } from "#/lib/http-errors";
import { mixQuery } from "#/lib/queries";
import { Ballot } from "./Ballot";
import { EndStageButton } from "./EndStageButton";
import { MixResults } from "./MixResults";
import { MixStatusText } from "./MixStatusText";
import { MyPicks } from "./MyPicks";
import { PlayerProgress } from "./PlayerProgress";
import { SongSearch } from "./SongSearch";

export function MixPage({ mixId }: { mixId: string }) {
	const { data: mix, error, refetch } = useQuery(mixQuery(mixId));
	const user = useAuthUser();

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
	const canPick =
		mix.status === "picking" && mix.myPicks.length < mix.picksPerPlayer;

	return (
		<section className="flex flex-col gap-6">
			<div className="flex min-w-0 flex-col gap-1">
				<Link
					to="/clubs/$clubId"
					params={{ clubId: mix.clubId }}
					className="self-start truncate rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					{mix.clubName}
				</Link>
				<h1 className="break-words text-xl font-semibold">{mix.theme}</h1>
				<p className="text-sm tabular-nums text-muted-foreground">
					<MixStatusText mix={mix} />
				</p>
			</div>
			{mix.status === "voting" && <Ballot mix={mix} />}
			{mix.status === "done" && <MixResults mix={mix} />}
			{(mix.status === "picking" || mix.status === "scoring") && (
				<MyPicks mix={mix} />
			)}
			{canPick && <SongSearch mix={mix} />}
			<PlayerProgress mix={mix} />
			{user?.id === mix.ownerId && <EndStageButton mix={mix} />}
		</section>
	);
}
