import { describe, expect, it } from "bun:test";
import { feedbackAccess } from "./access";

const adminKey = "admin-secret";
const tokenExists = async (t: string) => (t === "valid-oauth" ? { sub: "collin" } : null);

describe("feedbackAccess (ASPTR-236)", () => {
	it("admin key → owner", async () => {
		expect(await feedbackAccess({ bearer: null, apiKey: adminKey, adminKey, tokenExists })).toBe("owner");
	});

	it("valid OAuth access token → owner", async () => {
		expect(await feedbackAccess({ bearer: "valid-oauth", apiKey: null, adminKey, tokenExists })).toBe("owner");
	});

	it("one-time feedback code → intake (submit-only)", async () => {
		expect(await feedbackAccess({ bearer: "one-time-code", apiKey: null, adminKey, tokenExists })).toBe("intake");
	});

	it("no recognizable credential → intake (401 gate happens before this)", async () => {
		expect(await feedbackAccess({ bearer: null, apiKey: null, adminKey, tokenExists })).toBe("intake");
	});

	it("wrong admin key with no other credential → intake, never owner", async () => {
		expect(await feedbackAccess({ bearer: null, apiKey: "wrong", adminKey, tokenExists })).toBe("intake");
	});

	it("admin key wins even alongside a junk bearer", async () => {
		expect(await feedbackAccess({ bearer: "one-time-code", apiKey: adminKey, adminKey, tokenExists })).toBe("owner");
	});
});
