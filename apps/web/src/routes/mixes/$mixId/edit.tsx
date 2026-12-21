import { createFileRoute } from "@tanstack/react-router";
import { EditMixPage } from "#/components/mixes/EditMixPage";
import { PlayerGate } from "#/components/players/PlayerGate";
import { requireSession } from "#/lib/login";

export const Route = createFileRoute("/mixes/$mixId/edit")({
	ssr: false,
	beforeLoad: requireSession,
	head: () => ({ meta: [{ title: "Edit mix · Bop" }] }),
	component: EditMixRoute,
});

function EditMixRoute() {
	const { mixId } = Route.useParams();
	return (
		<PlayerGate>
			<EditMixPage mixId={mixId} />
		</PlayerGate>
	);
}
