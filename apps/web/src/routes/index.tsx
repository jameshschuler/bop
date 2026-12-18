import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "#/components/home/HomePage";

const description =
	"Make themed mixtapes with friends. Pick songs, vote, and get the playlist.";

export const Route = createFileRoute("/")({
	head: () => ({
		meta: [
			{ title: "Bop" },
			{ name: "description", content: description },
			{ property: "og:title", content: "Bop" },
			{ property: "og:description", content: description },
			{ property: "og:type", content: "website" },
		],
	}),
	component: HomePage,
});
