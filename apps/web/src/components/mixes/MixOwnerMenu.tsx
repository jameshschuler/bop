import { useNavigate } from "@tanstack/react-router";
import {
	EllipsisIcon,
	PencilIcon,
	SkipForwardIcon,
	Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { DeleteDialog } from "#/components/shared/DeleteDialog";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { useDeleteMix } from "#/hooks/useDeleteMix";
import { endStageCopy, isOpen } from "#/lib/mixes";
import type { Mix } from "#/types/api";
import { EndStageDialog } from "./EndStageDialog";

export function MixOwnerMenu({ mix }: { mix: Mix }) {
	const [dialog, setDialog] = useState<"end" | "delete" | null>(null);
	const deleteMix = useDeleteMix(mix.id, mix.clubId);
	const navigate = useNavigate();
	const copy = endStageCopy(mix);

	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button variant="outline" size="icon-lg" aria-label="Mix actions" />
					}
				>
					<EllipsisIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-48">
					{copy && (
						<DropdownMenuItem onClick={() => setDialog("end")}>
							<SkipForwardIcon className="text-muted-foreground" />
							{copy.button}
						</DropdownMenuItem>
					)}
					{isOpen(mix) && (
						<DropdownMenuItem
							onClick={() =>
								navigate({
									to: "/mixes/$mixId/edit",
									params: { mixId: mix.id },
								})
							}
						>
							<PencilIcon className="text-muted-foreground" />
							Edit mix
						</DropdownMenuItem>
					)}
					{isOpen(mix) && <DropdownMenuSeparator />}
					<DropdownMenuItem
						variant="destructive"
						onClick={() => {
							deleteMix.reset();
							setDialog("delete");
						}}
					>
						<Trash2Icon />
						Delete mix
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			{copy && (
				<EndStageDialog
					mix={mix}
					copy={copy}
					open={dialog === "end"}
					onOpenChange={(open) => setDialog(open ? "end" : null)}
				/>
			)}
			<DeleteDialog
				open={dialog === "delete"}
				onOpenChange={(open) => setDialog(open ? "delete" : null)}
				title="Delete this mix?"
				description="Its picks, votes and results go too, and its points come off the standings. This can't be undone."
				name={mix.theme}
				mutation={deleteMix}
				onConfirm={() =>
					deleteMix.mutate(undefined, {
						onSuccess: () =>
							navigate({
								to: "/clubs/$clubId",
								params: { clubId: mix.clubId },
							}),
					})
				}
			/>
		</>
	);
}
