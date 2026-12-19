import { createFileRoute } from "@tanstack/react-router";
import { NewMixtapeForm } from "#/components/mixtapes/NewMixtapeForm";
import { PlayerGate } from "#/components/players/PlayerGate";
import { requireSession } from "#/lib/login";

export const Route = createFileRoute("/leagues/$leagueId/mixtapes/new")({
	ssr: false,
	beforeLoad: requireSession,
	head: () => ({ meta: [{ title: "Start a mixtape · Bop" }] }),
	component: NewMixtapeRoute,
});

function NewMixtapeRoute() {
	const { leagueId } = Route.useParams();
	return (
		<PlayerGate>
			<NewMixtapeForm leagueId={leagueId} />
		</PlayerGate>
	);
}
