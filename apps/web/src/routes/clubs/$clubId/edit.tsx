import { createFileRoute } from "@tanstack/react-router";
import { EditClubForm } from "#/components/clubs/EditClubForm";
import { PlayerGate } from "#/components/players/PlayerGate";
import { requireSession } from "#/lib/login";

export const Route = createFileRoute("/clubs/$clubId/edit")({
	ssr: false,
	beforeLoad: requireSession,
	head: () => ({ meta: [{ title: "Edit club · Bop" }] }),
	component: EditClubRoute,
});

function EditClubRoute() {
	const { clubId } = Route.useParams();
	return (
		<PlayerGate>
			<EditClubForm clubId={clubId} />
		</PlayerGate>
	);
}
