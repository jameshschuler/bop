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
import { useEndStage } from "#/hooks/useEndStage";
import type { EndStageCopy } from "#/lib/mixes";
import type { Mix } from "#/types/api";

interface EndStageDialogProps {
	mix: Mix;
	copy: EndStageCopy;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function EndStageDialog({
	mix,
	copy,
	open,
	onOpenChange,
}: EndStageDialogProps) {
	const endStage = useEndStage(mix.id, mix.clubId);

	return (
		<AlertDialog
			open={open}
			onOpenChange={(next) => {
				endStage.reset();
				onOpenChange(next);
			}}
		>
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
							endStage.mutate(undefined, {
								onSuccess: () => onOpenChange(false),
							})
						}
					>
						{endStage.isPending ? "Ending…" : copy.action}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
