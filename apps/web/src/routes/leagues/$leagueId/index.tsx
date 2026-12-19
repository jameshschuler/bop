import { createFileRoute } from "@tanstack/react-router";
import { LeaguePage } from "#/components/leagues/LeaguePage";
import { PlayerGate } from "#/components/players/PlayerGate";
import { requireSession } from "#/lib/login";

export const Route = createFileRoute("/leagues/$leagueId/")({
	ssr: false,
	beforeLoad: requireSession,
	component: LeagueRoute,
});

function LeagueRoute() {
	const { leagueId } = Route.useParams();
	return (
		<PlayerGate>
			<LeaguePage leagueId={leagueId} />
		</PlayerGate>
	);
}
