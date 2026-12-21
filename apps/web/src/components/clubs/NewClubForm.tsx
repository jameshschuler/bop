import { useNavigate } from "@tanstack/react-router";
import { useCreateClub } from "#/hooks/useCreateClub";
import { defaultClubForm } from "#/lib/clubs";
import { ClubSettingsForm } from "./ClubSettingsForm";

export function NewClubForm() {
	const createClub = useCreateClub();
	const navigate = useNavigate();

	return (
		<section className="flex max-w-xl flex-col gap-6">
			<h1 className="text-xl font-semibold">Start a club</h1>
			<ClubSettingsForm
				initial={defaultClubForm}
				submitLabel="Start club"
				pendingLabel="Starting…"
				failure="Couldn't start the club"
				mutation={createClub}
				onSubmit={(club) =>
					createClub.mutate(club, {
						onSuccess: ({ id }) =>
							navigate({ to: "/clubs/$clubId", params: { clubId: id } }),
					})
				}
			/>
		</section>
	);
}
