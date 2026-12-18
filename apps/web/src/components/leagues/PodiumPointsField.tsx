import { Label } from "#/components/ui/label";
import { maxPoints, podiumInOrder } from "#/lib/leagues";
import { CountInput } from "./CountInput";

const podiumPlaces = ["1st", "2nd", "3rd"];

interface PodiumPointsFieldProps {
	value: string[];
	onChange: (value: string[]) => void;
}

export function PodiumPointsField({ value, onChange }: PodiumPointsFieldProps) {
	function setPlace(place: number, points: string) {
		onChange(value.map((current, i) => (i === place ? points : current)));
	}

	return (
		<fieldset className="flex flex-col gap-2">
			<legend className="text-sm font-medium">Podium points</legend>
			<p className="text-sm text-muted-foreground">
				Extra points for the top three songs. Ties share a place.
			</p>
			<div className="grid grid-cols-3 gap-2">
				{podiumPlaces.map((place, i) => (
					<div key={place} className="flex flex-col gap-1">
						<Label htmlFor={`podium-${i}`} className="text-muted-foreground">
							{place}
						</Label>
						<CountInput
							id={`podium-${i}`}
							value={value[i]}
							onChange={(points) => setPlace(i, points)}
							min={0}
							max={maxPoints}
						/>
					</div>
				))}
			</div>
			{!podiumInOrder(value) && (
				<p role="alert" className="text-sm text-destructive">
					Each place needs the same or fewer points than the one above it.
				</p>
			)}
		</fieldset>
	);
}
