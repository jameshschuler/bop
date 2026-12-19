import { createFileRoute } from "@tanstack/react-router";
import { ClubPage } from "#/components/clubs/ClubPage";
import { PlayerGate } from "#/components/players/PlayerGate";
import { requireSession } from "#/lib/login";

export const Route = createFileRoute("/clubs/$clubId/")({
	ssr: false,
	beforeLoad: requireSession,
	component: ClubRoute,
});

function ClubRoute() {
	const { clubId } = Route.useParams();
	return (
		<PlayerGate>
			<ClubPage clubId={clubId} />
		</PlayerGate>
	);
}
