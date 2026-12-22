import { useQuery } from "@tanstack/react-query";
import { NameForm } from "#/components/players/NameForm";
import { PlayerAvatar } from "#/components/shared/PlayerAvatar";
import { useAuthUser } from "#/hooks/useAuthUser";
import { meQuery } from "#/lib/queries";
import { AvatarActions } from "./AvatarActions";
import { ProfileStats } from "./ProfileStats";

export function ProfilePage() {
	const { data: me } = useQuery(meQuery);
	const user = useAuthUser();

	if (!me?.displayName) {
		return null;
	}
	return (
		<section className="flex max-w-xl flex-col gap-6">
			<div className="flex min-w-0 items-center gap-4">
				<PlayerAvatar
					name={me.displayName}
					avatarUrl={me.avatarUrl}
					className="size-20 text-2xl"
				/>
				<div className="flex min-w-0 flex-col gap-0.5">
					<h1 className="truncate text-xl font-semibold sm:text-2xl">
						{me.displayName}
					</h1>
					<span className="truncate text-sm text-muted-foreground">
						{user?.is_anonymous ? "Guest" : user?.email}
					</span>
				</div>
			</div>
			<div className="flex flex-col gap-2">
				<h2 className="font-medium">Stats</h2>
				<ProfileStats />
			</div>
			<div className="flex flex-col gap-2">
				<h2 className="text-sm font-medium">Photo</h2>
				<AvatarActions hasAvatar={me.avatarUrl !== null} />
			</div>
			<div className="flex flex-col gap-2">
				<h2 className="text-sm font-medium">Name</h2>
				<NameForm name={me.displayName} />
			</div>
		</section>
	);
}
