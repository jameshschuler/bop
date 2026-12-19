import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ErrorState } from "#/components/shared/ErrorState";
import { NotFound } from "#/components/shared/NotFound";
import { Skeleton } from "#/components/ui/skeleton";
import { useAuthUser } from "#/hooks/useAuthUser";
import { ApiError } from "#/lib/http-errors";
import { mixtapeQuery } from "#/lib/queries";
import { Ballot } from "./Ballot";
import { EndStageButton } from "./EndStageButton";
import { MixtapeResults } from "./MixtapeResults";
import { MixtapeStatusText } from "./MixtapeStatusText";
import { MyPicks } from "./MyPicks";
import { PlayerProgress } from "./PlayerProgress";
import { SongSearch } from "./SongSearch";

export function MixtapePage({ mixtapeId }: { mixtapeId: string }) {
	const { data: mixtape, error, refetch } = useQuery(mixtapeQuery(mixtapeId));
	const user = useAuthUser();

	if (error instanceof ApiError && error.status === 404) {
		return (
			<NotFound
				title="Mixtape not found"
				description="The link may be wrong, or you're not in this league."
			/>
		);
	}
	if (error) {
		return (
			<ErrorState
				message="Couldn't load this mixtape."
				onRetry={() => refetch()}
			/>
		);
	}
	if (!mixtape) {
		return (
			<output aria-label="Loading mixtape" className="flex flex-col gap-4">
				<Skeleton className="h-4 w-32" />
				<Skeleton className="h-7 w-56" />
				<Skeleton className="h-32 w-full" />
			</output>
		);
	}
	const canPick =
		mixtape.status === "picking" &&
		mixtape.myPicks.length < mixtape.picksPerPlayer;

	return (
		<section className="flex flex-col gap-6">
			<div className="flex min-w-0 flex-col gap-1">
				<Link
					to="/leagues/$leagueId"
					params={{ leagueId: mixtape.leagueId }}
					className="self-start truncate rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					{mixtape.leagueName}
				</Link>
				<h1 className="break-words text-xl font-semibold">{mixtape.theme}</h1>
				<p className="text-sm tabular-nums text-muted-foreground">
					<MixtapeStatusText mixtape={mixtape} />
				</p>
			</div>
			{mixtape.status === "voting" && <Ballot mixtape={mixtape} />}
			{mixtape.status === "done" && <MixtapeResults mixtape={mixtape} />}
			{(mixtape.status === "picking" || mixtape.status === "scoring") && (
				<MyPicks mixtape={mixtape} />
			)}
			{canPick && <SongSearch mixtape={mixtape} />}
			<PlayerProgress mixtape={mixtape} />
			{user?.id === mixtape.ownerId && <EndStageButton mixtape={mixtape} />}
		</section>
	);
}
