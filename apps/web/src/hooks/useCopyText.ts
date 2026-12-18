import { useEffect, useState } from "react";

type CopyState = "idle" | "copied" | "failed";

const copyStateResetMs = 2000;

export function useCopyText() {
	const [result, setResult] = useState<{ state: CopyState; at: number }>({
		state: "idle",
		at: 0,
	});

	useEffect(() => {
		if (result.state === "idle") {
			return;
		}
		const timeout = setTimeout(
			() => setResult({ state: "idle", at: 0 }),
			copyStateResetMs,
		);
		return () => clearTimeout(timeout);
	}, [result]);

	const copy = (text: string) =>
		Promise.resolve()
			.then(() => navigator.clipboard.writeText(text))
			.then(
				() => setResult({ state: "copied", at: Date.now() }),
				() => setResult({ state: "failed", at: Date.now() }),
			);

	return { state: result.state, copy };
}
