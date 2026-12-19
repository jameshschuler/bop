import { createFileRoute } from "@tanstack/react-router";
import { NewMixForm } from "#/components/mixes/NewMixForm";
import { PlayerGate } from "#/components/players/PlayerGate";
import { requireSession } from "#/lib/login";

export const Route = createFileRoute("/clubs/$clubId/mixes/new")({
	ssr: false,
	beforeLoad: requireSession,
	head: () => ({ meta: [{ title: "Start a mix · Bop" }] }),
	component: NewMixRoute,
});

function NewMixRoute() {
	const { clubId } = Route.useParams();
	return (
		<PlayerGate>
			<NewMixForm clubId={clubId} />
		</PlayerGate>
	);
}
