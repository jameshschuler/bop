import { CountStepper } from "#/components/shared/CountStepper";
import { maxPoints, podiumInOrder } from "#/lib/clubs";

const podiumPlaces = ["1st place", "2nd place", "3rd place"];

interface PodiumPointsFieldProps {
	value: number[];
	onChange: (value: number[]) => void;
}

export function PodiumPointsField({ value, onChange }: PodiumPointsFieldProps) {
	function setPlace(place: number, points: number) {
		onChange(value.map((current, i) => (i === place ? points : current)));
	}

	return (
		<fieldset className="flex flex-col gap-3">
			<legend className="text-sm font-medium">Podium points</legend>
			<p className="-mt-1 text-sm text-muted-foreground">
				Extra points for the top three songs. Ties share a place.
			</p>
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
				{podiumPlaces.map((place, i) => (
					<CountStepper
						key={place}
						label={place}
						value={value[i]}
						min={0}
						max={maxPoints}
						onChange={(points) => setPlace(i, points)}
					/>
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
