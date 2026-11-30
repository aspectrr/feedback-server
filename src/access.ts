export type FeedbackAccess = "owner" | "intake";

/**
 * Credential → access level for /mcp (ASPTR-236).
 *
 * - owner: admin key or a valid OAuth access token. May read feedback
 *   (list_feedback / screenshots) and submit.
 * - intake: a one-time feedback code from POST /token (or OAuth **connection**
 *   without a valid access token). May submit only — public intake credentials
 *   must never be able to read any source's feedback or screenshots.
 *
 * Callers must have already rejected fully unauthenticated connections; this
 * function decides privilege among the credentials that got in.
 */
export async function feedbackAccess(opts: {
	bearer: string | null;
	apiKey: string | null;
	adminKey: string;
	/** Returns truthy when the bearer is a valid, unexpired OAuth access token. */
	tokenExists: (token: string) => Promise<unknown>;
}): Promise<FeedbackAccess> {
	if (opts.apiKey != null && opts.apiKey === opts.adminKey) return "owner";
	if (opts.bearer && (await opts.tokenExists(opts.bearer))) return "owner";
	return "intake";
}
