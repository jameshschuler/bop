import { describe, expect, it } from "vitest";
import { mixStages } from "#/lib/mixes";
import { stageStyles } from "./stage-styles";

describe("stageStyles", () => {
	it("has a style for every mix stage", () => {
		expect(stageStyles).toHaveLength(mixStages.length);
	});
});
