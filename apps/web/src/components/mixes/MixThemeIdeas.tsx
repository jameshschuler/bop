import { DicesIcon, RefreshCwIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "#/components/ui/button";
import { newSeed, themeIdeas } from "#/lib/themes";

const ideaCount = 3;

interface MixThemeIdeasProps {
	usedThemes: string[];
	theme: string;
	onPick: (theme: string) => void;
}

export function MixThemeIdeas({
	usedThemes,
	theme,
	onPick,
}: MixThemeIdeasProps) {
	const [seed, setSeed] = useState(newSeed);
	const ideas = themeIdeas(usedThemes, ideaCount, seed);

	return (
		<div className="flex flex-col gap-2">
			<div className="flex items-center justify-between gap-3">
				<span className="text-sm text-muted-foreground">Need an idea?</span>
				<div className="flex items-center gap-1">
					<Button
						type="button"
						variant="ghost"
						size="icon-lg"
						aria-label="Show other ideas"
						onClick={() => setSeed(newSeed())}
					>
						<RefreshCwIcon />
					</Button>
					<Button
						type="button"
						variant="outline"
						size="lg"
						onClick={() =>
							onPick(themeIdeas(usedThemes, 1, newSeed(), theme)[0])
						}
					>
						<DicesIcon data-icon="inline-start" />
						Pick for me
					</Button>
				</div>
			</div>
			<ul className="flex flex-wrap gap-2">
				{ideas.map((idea) => (
					<li key={idea} className="min-w-0 max-w-full">
						<Button
							type="button"
							variant="secondary"
							size="lg"
							className="max-w-full"
							onClick={() => onPick(idea)}
						>
							<span className="truncate">{idea}</span>
						</Button>
					</li>
				))}
			</ul>
		</div>
	);
}
