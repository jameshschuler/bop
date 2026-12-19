import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { MixRow } from "#/components/mixes/MixRow";
import { Notice } from "#/components/shared/Notice";
import { buttonVariants } from "#/components/ui/button";
import { isOpen } from "#/lib/mixes";
import type { Club } from "#/types/api";

interface ClubMixesProps {
	club: Club;
	isOwner: boolean;
}

export function ClubMixes({ club, isOwner }: ClubMixesProps) {
	const canStart = isOwner && !club.mixes.some(isOpen);

	return (
		<div className="flex flex-col gap-2">
			<h2 className="font-medium">Mixes</h2>
			{club.mixes.length === 0 ? (
				<Notice
					title="No mixes yet"
					description={
						isOwner
							? "Start one with a theme, and everyone picks songs for it."
							: "When the owner starts one, you'll pick songs for its theme here."
					}
				/>
			) : (
				<ul className="flex flex-col gap-2">
					{club.mixes.map((mix) => (
						<li key={mix.id}>
							<MixRow mix={mix} />
						</li>
					))}
				</ul>
			)}
			{canStart && (
				<Link
					to="/clubs/$clubId/mixes/new"
					params={{ clubId: club.id }}
					className={cn(
						buttonVariants({ size: "lg" }),
						"w-full sm:w-auto sm:self-start",
					)}
				>
					Start a mix
				</Link>
			)}
		</div>
	);
}
