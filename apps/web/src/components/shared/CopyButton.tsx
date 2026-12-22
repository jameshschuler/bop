import { CheckIcon, CopyIcon } from "lucide-react";
import { Button } from "#/components/ui/button";
import { useCopyText } from "#/hooks/useCopyText";

const copyLabels = { copied: "Copied", failed: "Couldn't copy" };

interface CopyButtonProps {
	text: string;
	label?: string;
}

export function CopyButton({ text, label = "Copy" }: CopyButtonProps) {
	const { state, copy } = useCopyText();

	return (
		<Button
			variant="outline"
			size="lg"
			onClick={() => copy(text)}
			aria-live="polite"
		>
			{state === "copied" ? (
				<CheckIcon data-icon="inline-start" />
			) : (
				<CopyIcon data-icon="inline-start" />
			)}
			{state === "idle" ? label : copyLabels[state]}
		</Button>
	);
}
