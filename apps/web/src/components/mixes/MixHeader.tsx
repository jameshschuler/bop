import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { useAuthUser } from "#/hooks/useAuthUser";
import { headerArtwork } from "#/lib/mixes";
import type { Mix } from "#/types/api";
import { MixOwnerMenu } from "./MixOwnerMenu";
import { StageSteps } from "./StageSteps";

export function MixHeader({ mix }: { mix: Mix }) {
	const user = useAuthUser();
	const artwork = headerArtwork(mix);

	return (
		<div
			className={cn(
				"relative isolate flex flex-col gap-4 overflow-hidden rounded-lg p-4 sm:p-6",
				artwork ? "border border-border" : "bg-muted/50",
			)}
		>
			{artwork && (
				<>
					<img
						src={artwork}
						alt=""
						className="absolute inset-0 -z-20 size-full scale-125 object-cover blur-3xl"
					/>
					<div className="absolute inset-0 -z-10 bg-background/70" />
				</>
			)}
			<div className="flex min-w-0 items-start justify-between gap-3">
				<div className="flex min-w-0 flex-col gap-1">
					<Link
						to="/clubs/$clubId"
						params={{ clubId: mix.clubId }}
						className="self-start truncate rounded-sm text-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
					>
						{mix.clubName}
					</Link>
					<h1 className="break-words text-xl font-semibold sm:text-2xl">
						{mix.theme}
					</h1>
				</div>
				{user?.id === mix.ownerId && <MixOwnerMenu mix={mix} />}
			</div>
			<StageSteps mix={mix} />
		</div>
	);
}
