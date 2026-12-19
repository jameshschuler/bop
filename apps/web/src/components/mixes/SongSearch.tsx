import { useState } from "react";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { useAddPick } from "#/hooks/useAddPick";
import { useDebouncedValue } from "#/hooks/useDebouncedValue";
import type { Mix } from "#/types/api";
import { SongResults } from "./SongResults";

const searchDelayMs = 300;

export function SongSearch({ mix }: { mix: Mix }) {
	const [text, setText] = useState("");
	const query = useDebouncedValue(text.trim(), searchDelayMs);
	const addPick = useAddPick(mix.id);

	return (
		<div className="flex flex-col gap-2">
			<Label htmlFor="song-search">Find a song</Label>
			<Input
				id="song-search"
				type="search"
				value={text}
				onChange={(event) => setText(event.target.value)}
				placeholder="Song or artist"
				autoComplete="off"
				enterKeyHint="search"
			/>
			{addPick.error && (
				<p role="alert" className="text-sm text-destructive">
					Couldn't pick that song: {addPick.error.message}.
				</p>
			)}
			{query !== "" && (
				<SongResults
					query={query}
					pickedIds={mix.myPicks.map((pick) => pick.appleMusicId)}
					addPick={addPick}
				/>
			)}
		</div>
	);
}
