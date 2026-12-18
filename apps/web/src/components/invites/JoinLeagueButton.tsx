import { useQuery } from "@tanstack/react-query";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { useJoinLeague } from "#/hooks/useJoinLeague";
import { leaguesQuery } from "#/lib/queries";

interface JoinLeagueButtonProps {
	leagueId: string;
	code: string;
}

export function JoinLeagueButton({ leagueId, code }: JoinLeagueButtonProps) {
	const leagues = useQuery(leaguesQuery);
	const join = useJoinLeague(code);
	const navigate = useNavigate();

	if (leagues.isPending) {
		return <Skeleton className="h-9 w-full sm:w-32" />;
	}
	if (
		!join.isPending &&
		leagues.data?.some((league) => league.id === leagueId)
	) {
		return <Navigate to="/leagues/$leagueId" params={{ leagueId }} replace />;
	}
	return (
		<div className="flex flex-col gap-3">
			{join.error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't join: {join.error.message}
				</p>
			)}
			<Button
				size="lg"
				disabled={join.isPending}
				onClick={() =>
					join.mutate(undefined, {
						onSuccess: ({ id }) =>
							navigate({
								to: "/leagues/$leagueId",
								params: { leagueId: id },
								replace: true,
							}),
					})
				}
				className="w-full sm:w-auto sm:self-start"
			>
				{join.isPending ? "Joining…" : "Join league"}
			</Button>
		</div>
	);
}
