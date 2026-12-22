import { Notice } from "#/components/shared/Notice";
import { PlayerAvatar } from "#/components/shared/PlayerAvatar";
import { formatStandingDetail, hasResults } from "#/lib/clubs";
import { formatPoints } from "#/lib/format";
import type { Club } from "#/types/api";

export function ClubStandings({ club }: { club: Club }) {
	const scored = hasResults(club);

	return (
		<div className="flex flex-col gap-3">
			{!scored && (
				<Notice
					title="No results yet"
					description="Standings show up here once the first mix is scored."
				/>
			)}
			<ol className="flex flex-col divide-y divide-border rounded-lg border border-border">
				{club.players.map((player) => (
					<li
						key={player.userId}
						className="flex min-w-0 items-center gap-3 p-3"
					>
						{scored && (
							<span className="w-6 shrink-0 font-display font-bold tabular-nums">
								{player.rank}
							</span>
						)}
						<PlayerAvatar
							name={player.displayName}
							avatarUrl={player.avatarUrl}
							size="lg"
						/>
						<div className="flex min-w-0 flex-1 flex-col">
							<span className="flex min-w-0 items-center gap-2">
								<span className="truncate font-medium">
									{player.displayName}
								</span>
								{player.userId === club.ownerId && (
									<span className="shrink-0 text-sm text-muted-foreground">
										Owner
									</span>
								)}
							</span>
							{scored && (
								<span className="truncate text-sm tabular-nums text-muted-foreground">
									{formatStandingDetail(player)}
								</span>
							)}
						</div>
						{scored && (
							<span className="whitespace-nowrap font-medium tabular-nums">
								{formatPoints(player.points)}
							</span>
						)}
					</li>
				))}
			</ol>
		</div>
	);
}
