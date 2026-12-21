import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import type { Club } from "#/types/api";
import { ClubMixes } from "./ClubMixes";
import { ClubStandings } from "./ClubStandings";

interface ClubTabsProps {
	club: Club;
	isOwner: boolean;
}

export function ClubTabs({ club, isOwner }: ClubTabsProps) {
	return (
		<Tabs defaultValue="mixes" className="gap-4">
			<TabsList variant="line">
				<TabsTrigger value="mixes">
					Mixes
					<span className="tabular-nums text-muted-foreground">
						{club.mixes.length}
					</span>
				</TabsTrigger>
				<TabsTrigger value="standings">
					Standings
					<span className="tabular-nums text-muted-foreground">
						{club.players.length}
					</span>
				</TabsTrigger>
			</TabsList>
			<TabsContent value="mixes">
				<ClubMixes club={club} isOwner={isOwner} />
			</TabsContent>
			<TabsContent value="standings">
				<ClubStandings club={club} />
			</TabsContent>
		</Tabs>
	);
}
