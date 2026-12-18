import { PlayerGate } from "#/components/players/PlayerGate";
import { useAuthUser } from "#/hooks/useAuthUser";
import { PlayerHome } from "./PlayerHome";
import { SignedOutHome } from "./SignedOutHome";

export function HomePage() {
	const user = useAuthUser();

	if (user === undefined) {
		return null;
	}
	if (!user) {
		return <SignedOutHome />;
	}
	return (
		<PlayerGate>
			<PlayerHome />
		</PlayerGate>
	);
}
