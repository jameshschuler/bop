import { Button } from "#/components/ui/button";

interface ErrorStateProps {
	message: string;
	onRetry: () => void;
}

export function ErrorState({ message, onRetry }: ErrorStateProps) {
	return (
		<div className="flex flex-col items-start gap-3 rounded-lg border border-border bg-card p-4">
			<p className="text-sm text-destructive">{message}</p>
			<Button variant="outline" size="sm" onClick={onRetry}>
				Try again
			</Button>
		</div>
	);
}
