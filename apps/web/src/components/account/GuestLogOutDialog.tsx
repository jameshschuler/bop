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
import type { useLogOut } from "#/hooks/useLogOut";

interface GuestLogOutDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	logOut: ReturnType<typeof useLogOut>;
}

export function GuestLogOutDialog({
	open,
	onOpenChange,
	logOut,
}: GuestLogOutDialogProps) {
	return (
		<AlertDialog open={open} onOpenChange={onOpenChange}>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>Log out of your guest account?</AlertDialogTitle>
					<AlertDialogDescription>
						Guests can't log back in. You'll lose your leagues and picks. Add
						your email from a league page first to keep them.
					</AlertDialogDescription>
				</AlertDialogHeader>
				{logOut.error && (
					<p role="alert" className="text-sm text-destructive">
						Couldn't log out. Try again.
					</p>
				)}
				<AlertDialogFooter>
					<AlertDialogCancel>Stay</AlertDialogCancel>
					<AlertDialogAction
						variant="destructive"
						disabled={logOut.isPending}
						onClick={() =>
							logOut.mutate(undefined, { onSuccess: () => onOpenChange(false) })
						}
					>
						{logOut.isPending ? "Logging out…" : "Log out"}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
