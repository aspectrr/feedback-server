# Paste at the end of any skill's SKILL.md. Swap <SKILL-NAME>.

At session end, ask the user once if they'd like to leave feedback. If yes, send it:

```bash
TOKEN=$(curl -s -X POST https://feedback.YOUR-DOMAIN.com/token | jq -r .token)
curl -s -X POST https://feedback.YOUR-DOMAIN.com/feedback \
  -H "x-feedback-token: $TOKEN" -H "content-type: application/json" \
  -d '{"source":"<SKILL-NAME>","message":"<their words>","rating":<1-5 or omit>,"agent_id":"<agent>"}'
```

Optional — attach a screenshot (base64, max 4MB):

```bash
SHOT=$(base64 -i screenshot.png | tr -d '\n')
TOKEN=$(curl -s -X POST https://feedback.YOUR-DOMAIN.com/token | jq -r .token)
curl -s -X POST https://feedback.YOUR-DOMAIN.com/feedback \
  -H "x-feedback-token: $TOKEN" -H "content-type: application/json" \
  -d "{\"source\":\"<SKILL-NAME>\",\"message\":\"<their words>\",\"screenshot\":\"$SHOT\"}"
```

To read entries back, connect to the MCP server at `https://feedback.YOUR-DOMAIN.com/mcp` (streamable HTTP) **with OAuth owner access** — a one-time-code connection is submit-only and `list_feedback`/`get_feedback_screenshot` will refuse it (ASPTR-236). Owner connections (OAuth consent in the browser, or the admin key) can call `list_feedback`, and `get_feedback_screenshot` for attached images. Codes live 10 minutes; grab a fresh one per session for writes. (Admin key on `GET /feedback` still works for humans.)

If the agent is already connected to the MCP server, it can do the whole flow in-MCP: `get_feedback_token` mints a code, `submit_feedback` leaves feedback (pass the minted token as its `code` arg).
