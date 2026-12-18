import { CheckIcon, CopyIcon } from "lucide-react";
import { Button } from "#/components/ui/button";
import { useCopyText } from "#/hooks/useCopyText";

const copyLabels = { idle: "Copy", copied: "Copied", failed: "Couldn't copy" };

export function CopyLinkButton({ url }: { url: string }) {
	const { state, copy } = useCopyText();

	return (
		<Button variant="outline" onClick={() => copy(url)} aria-live="polite">
			{state === "copied" ? (
				<CheckIcon data-icon="inline-start" />
			) : (
				<CopyIcon data-icon="inline-start" />
			)}
			{copyLabels[state]}
		</Button>
	);
}
