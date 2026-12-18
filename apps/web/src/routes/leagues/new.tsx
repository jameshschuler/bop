import { createFileRoute } from "@tanstack/react-router";
import { EmailGate } from "#/components/account/EmailGate";
import { NewLeagueForm } from "#/components/leagues/NewLeagueForm";
import { PlayerGate } from "#/components/players/PlayerGate";
import { requireSession } from "#/lib/login";

export const Route = createFileRoute("/leagues/new")({
	ssr: false,
	beforeLoad: requireSession,
	head: () => ({ meta: [{ title: "Start a league · Bop" }] }),
	component: NewLeagueRoute,
});

function NewLeagueRoute() {
	return (
		<PlayerGate>
			<EmailGate
				title="Add your email to start a league"
				description="Your league's emails come from your account, and it keeps the league safe if you switch phones."
			>
				<NewLeagueForm />
			</EmailGate>
		</PlayerGate>
	);
}
