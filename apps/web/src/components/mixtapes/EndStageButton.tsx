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
import { useEndStage } from "#/hooks/useEndStage";
import { endStageCopy } from "#/lib/mixtapes";
import type { Mixtape } from "#/types/api";

export function EndStageButton({ mixtape }: { mixtape: Mixtape }) {
	const [open, setOpen] = useState(false);
	const endStage = useEndStage(mixtape.id, mixtape.leagueId);
	const copy = endStageCopy(mixtape);

	if (!copy) {
		return null;
	}
	return (
		<>
			<Button
				variant="outline"
				size="lg"
				onClick={() => {
					endStage.reset();
					setOpen(true);
				}}
				className="w-full sm:w-auto sm:self-start"
			>
				{copy.button}
			</Button>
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
