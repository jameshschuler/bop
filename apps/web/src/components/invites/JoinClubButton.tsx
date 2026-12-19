import { useQuery } from "@tanstack/react-query";
import { Navigate, useNavigate } from "@tanstack/react-router";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { useJoinClub } from "#/hooks/useJoinClub";
import { clubsQuery } from "#/lib/queries";

interface JoinClubButtonProps {
	clubId: string;
	code: string;
}

export function JoinClubButton({ clubId, code }: JoinClubButtonProps) {
	const clubs = useQuery(clubsQuery);
	const join = useJoinClub(code);
	const navigate = useNavigate();

	if (clubs.isPending) {
		return <Skeleton className="h-9 w-full sm:w-32" />;
	}
	if (!join.isPending && clubs.data?.some((club) => club.id === clubId)) {
		return <Navigate to="/clubs/$clubId" params={{ clubId }} replace />;
	}
	return (
		<div className="flex flex-col gap-3">
			{join.error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't join: {join.error.message}
				</p>
			)}
			<Button
				size="lg"
				disabled={join.isPending}
				onClick={() =>
					join.mutate(undefined, {
						onSuccess: ({ id }) =>
							navigate({
								to: "/clubs/$clubId",
								params: { clubId: id },
								replace: true,
							}),
					})
				}
				className="w-full sm:w-auto sm:self-start"
			>
				{join.isPending ? "Joining…" : "Join club"}
			</Button>
		</div>
	);
}
