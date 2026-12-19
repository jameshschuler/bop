import { useQuery } from "@tanstack/react-query";
import { AddEmailNotice } from "#/components/account/AddEmailNotice";
import { ErrorState } from "#/components/shared/ErrorState";
import { NotFound } from "#/components/shared/NotFound";
import { Skeleton } from "#/components/ui/skeleton";
import { useAuthUser } from "#/hooks/useAuthUser";
import { ApiError } from "#/lib/http-errors";
import { formatRules, hasResults } from "#/lib/leagues";
import { leagueQuery } from "#/lib/queries";
import { InviteLink } from "./InviteLink";
import { LeagueMixtapes } from "./LeagueMixtapes";
import { LeaguePlayers } from "./LeaguePlayers";

export function LeaguePage({ leagueId }: { leagueId: string }) {
	const { data: league, error, refetch } = useQuery(leagueQuery(leagueId));
	const user = useAuthUser();

	if (error instanceof ApiError && error.status === 404) {
		return (
			<NotFound
				title="League not found"
				description="The link may be wrong, or you're not in this league."
			/>
		);
	}
	if (error) {
		return (
			<ErrorState
				message="Couldn't load this league."
				onRetry={() => refetch()}
			/>
		);
	}
	if (!league) {
		return (
			<output aria-label="Loading league" className="flex flex-col gap-4">
				<Skeleton className="h-7 w-48" />
				<Skeleton className="h-24 w-full" />
				<Skeleton className="h-32 w-full" />
			</output>
		);
	}
	return (
		<section className="flex flex-col gap-6">
			<div className="flex min-w-0 flex-col gap-1">
				<h1 className="break-words text-xl font-semibold">{league.name}</h1>
				<p className="text-sm text-muted-foreground">{formatRules(league)}</p>
			</div>
			{user?.is_anonymous && (
				<AddEmailNotice
					title="Add your email"
					description="Get an email when picking opens, when voting opens and when results are in. It also keeps your picks if you switch phones."
				/>
			)}
			<LeagueMixtapes league={league} isOwner={user?.id === league.ownerId} />
			<InviteLink code={league.inviteCode} />
			<LeaguePlayers
				players={league.players}
				ownerId={league.ownerId}
				showStandings={hasResults(league)}
			/>
		</section>
	);
}
