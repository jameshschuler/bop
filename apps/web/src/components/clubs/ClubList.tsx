import { useQuery } from "@tanstack/react-query";
import { ErrorState } from "#/components/shared/ErrorState";
import { Notice } from "#/components/shared/Notice";
import { Skeleton } from "#/components/ui/skeleton";
import { clubsQuery } from "#/lib/queries";
import { ClubRow } from "./ClubRow";

export function ClubList() {
	const clubs = useQuery(clubsQuery);

	if (clubs.isPending) {
		return (
			<output
				aria-label="Loading clubs"
				className="grid grid-cols-1 gap-2 sm:grid-cols-2"
			>
				<Skeleton className="h-18 w-full" />
				<Skeleton className="h-18 w-full" />
			</output>
		);
	}
	if (clubs.isError) {
		return (
			<ErrorState
				message="Couldn't load your clubs."
				onRetry={() => clubs.refetch()}
			/>
		);
	}
	if (clubs.data.length === 0) {
		return (
			<Notice
				title="No clubs yet"
				description="Start one, or open an invite link a friend sent you."
			/>
		);
	}
	return (
		<ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
			{clubs.data.map((club) => (
				<li key={club.id}>
					<ClubRow club={club} />
				</li>
			))}
		</ul>
	);
}
