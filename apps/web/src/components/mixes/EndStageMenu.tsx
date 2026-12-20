import { EllipsisIcon, SkipForwardIcon } from "lucide-react";
import { useState } from "react";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "#/components/ui/alert-dialog";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { useEndStage } from "#/hooks/useEndStage";
import { endStageCopy } from "#/lib/mixes";
import type { Mix } from "#/types/api";

export function EndStageMenu({ mix }: { mix: Mix }) {
	const [open, setOpen] = useState(false);
	const endStage = useEndStage(mix.id, mix.clubId);
	const copy = endStageCopy(mix);

	if (!copy) {
		return null;
	}
	return (
		<>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button
							variant="outline"
							size="icon-lg"
							aria-label="Owner actions"
						/>
					}
				>
					<EllipsisIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-48">
					<DropdownMenuItem
						onClick={() => {
							endStage.reset();
							setOpen(true);
						}}
					>
						<SkipForwardIcon className="text-muted-foreground" />
						{copy.button}
					</DropdownMenuItem>
				</DropdownMenuContent>
			</DropdownMenu>
			<AlertDialog open={open} onOpenChange={setOpen}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{copy.title}</AlertDialogTitle>
						<AlertDialogDescription>{copy.description}</AlertDialogDescription>
					</AlertDialogHeader>
					{endStage.error && (
						<p role="alert" className="text-sm text-destructive">
							Couldn't end it: {endStage.error.message}.
						</p>
					)}
					<AlertDialogFooter>
						<AlertDialogCancel>Not yet</AlertDialogCancel>
						<AlertDialogAction
							disabled={endStage.isPending}
							onClick={() =>
								endStage.mutate(undefined, { onSuccess: () => setOpen(false) })
							}
						>
							{endStage.isPending ? "Ending…" : copy.action}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</>
	);
}
