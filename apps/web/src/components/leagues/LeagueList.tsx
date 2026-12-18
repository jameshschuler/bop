import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "#/components/shared/ErrorState";
import { Notice } from "#/components/shared/Notice";
import { Skeleton } from "#/components/ui/skeleton";
import { leaguesQuery } from "#/lib/queries";
import { LeagueRow } from "./LeagueRow";

export function LeagueList() {
	const leagues = useQuery(leaguesQuery);

	if (leagues.isPending) {
		return (
			<output aria-label="Loading leagues" className="flex flex-col gap-2">
				<Skeleton className="h-14 w-full" />
				<Skeleton className="h-14 w-full" />
			</output>
		);
	}
	if (leagues.isError) {
		return (
			<ErrorState
				message="Couldn't load your leagues."
				onRetry={() => leagues.refetch()}
			/>
		);
	}
	if (leagues.data.length === 0) {
		return (
			<Notice
				title="No leagues yet"
				description="Start one, or open an invite link a friend sent you."
			/>
		);
	}
	return (
		<ul className="flex flex-col gap-2">
			{leagues.data.map((league) => (
				<li key={league.id}>
					<LeagueRow league={league} />
				</li>
			))}
		</ul>
	);
}
