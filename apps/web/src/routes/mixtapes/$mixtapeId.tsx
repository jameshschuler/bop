import { createFileRoute } from "@tanstack/react-router";
import { MixtapePage } from "#/components/mixtapes/MixtapePage";
import { PlayerGate } from "#/components/players/PlayerGate";
import { requireSession } from "#/lib/login";

export const Route = createFileRoute("/mixtapes/$mixtapeId")({
	ssr: false,
	beforeLoad: requireSession,
	component: MixtapeRoute,
});

function MixtapeRoute() {
	const { mixtapeId } = Route.useParams();
	return (
		<PlayerGate>
			<MixtapePage mixtapeId={mixtapeId} />
		</PlayerGate>
	);
}
