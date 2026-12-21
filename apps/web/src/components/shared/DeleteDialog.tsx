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
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { confirmsName } from "#/lib/players";

interface DeleteDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description: string;
	name: string;
	mutation: { isPending: boolean; error: Error | null };
	onConfirm: () => void;
}

export function DeleteDialog({
	open,
	onOpenChange,
	title,
	description,
	name,
	mutation,
	onConfirm,
}: DeleteDialogProps) {
	const [typed, setTyped] = useState("");
	const confirmed = confirmsName(typed, name);

	return (
		<AlertDialog
			open={open}
			onOpenChange={(next) => {
				setTyped("");
				onOpenChange(next);
			}}
		>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>{description}</AlertDialogDescription>
				</AlertDialogHeader>
				<div className="flex flex-col gap-2">
					<Label htmlFor="confirm-name">
						Type <span className="font-semibold">{name}</span> to confirm
					</Label>
					<Input
						id="confirm-name"
						value={typed}
						onChange={(event) => setTyped(event.target.value)}
						autoComplete="off"
					/>
				</div>
				{mutation.error && (
					<p role="alert" className="text-sm text-destructive">
						Couldn't delete it: {mutation.error.message}.
					</p>
				)}
				<AlertDialogFooter>
					<AlertDialogCancel>Keep it</AlertDialogCancel>
					<AlertDialogAction
						variant="destructive"
						disabled={!confirmed || mutation.isPending}
						onClick={onConfirm}
					>
						{mutation.isPending ? "Deleting…" : "Delete"}
					</AlertDialogAction>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
