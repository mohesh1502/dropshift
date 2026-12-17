# DropShift · Twilio Track 1

**Draft** — A caller who missed a parcel can ask for a new delivery window without navigating a phone tree. An authorized backend supplies available slots. The caller confirms a single time and the system checks availability again. Requests to change the address go to the account holder.

Try the [browser simulator](https://mohesh1502.github.io/dropshift/). Choose Thursday, expire the slot and confirm. Choose Friday and confirm again. The optional read-aloud control uses browser speech synthesis. Use only example text. This simulator uses exact phrases and synthetic data. It makes no bookings or calls.

Run `node --test test.mjs` and serve with `python -m http.server 8080 --bind 127.0.0.1`. Open http://127.0.0.1:8080/ in a browser.

`relay.mjs` handles [ConversationRelay events](https://www.twilio.com/docs/voice/conversationrelay/websocket-messages) in memory. One closure per call consumes final prompts, clears state on interruption and closes on a confirmed request. `dropshift.mjs` rechecks verification, parcel identity and slot availability on each turn. The request is a proposed action. No success receipt is invented.

Live integration is pending. A trusted server must validate Twilio signatures, isolate sessions, verify access independently, persist requests with idempotency and return actual booking receipts. Test consented calls and interruption on an authorized number before claiming a working phone service.

MIT licensed. Gemini Neon High assisted ideation. Codex assisted implementation and tests.
