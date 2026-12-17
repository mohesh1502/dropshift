# DropShift · Twilio Track 1

**Draft** — A caller who missed a parcel can ask for a new delivery window without navigating a phone tree. An authorized backend supplies available slots. The caller confirms a single time and the system checks availability again. Requests to change the address go to the account holder.

Try the [browser simulator](https://mohesh1502.github.io/dropshift/). Choose Thursday, expire the slot and confirm. Choose Friday and confirm again. The optional read-aloud control uses browser speech synthesis. Use only example text. This simulator uses exact phrases and synthetic data. It makes no bookings or calls.

Run `node --test test.mjs` and serve with `python -m http.server 8080 --bind 127.0.0.1`. Open http://127.0.0.1:8080/ in a browser.

`relay.mjs` handles [ConversationRelay events](https://www.twilio.com/docs/voice/conversationrelay/websocket-messages) in memory. One closure per call consumes final prompts, clears state on interruption and closes on a confirmed request. `dropshift.mjs` rechecks verification, parcel identity and slot availability on each turn. The request is a proposed action. No success receipt is invented.

## ConversationRelay service

The phone adapter accepts phrases such as “Could you move my delivery to Friday before noon?” A nearest-neighbour classifier compares a final transcript with 14 synthetic phrases using inverse-document-frequency weights and cosine similarity. It runs inside the service and needs no external model account. It only suggests a time. Unknown constraints, low scores and conflicting clues trigger clarification. Ordinal choices require the original two slots in order. A separate “confirm” or “yes” and a fresh availability check are mandatory. The model covers only two English delivery windows. The browser simulator still uses exact choices.

`voice.mjs` accepts a Twilio form POST on `/voice`, returns TwiML and opens a separate ConversationRelay session on `/relay/`. Both endpoints validate the provider signature against the configured public origin. The demonstration uses an isolated sample parcel, a two-minute call limit and an explicit spoken simulation notice. It never connects to a real delivery account. The service does not store caller numbers, recordings or transcriptions.

Use Node 24. Run `npm install --ignore-scripts` then `npm test` for an offline HTTP and WebSocket rehearsal with the official SDK and disposable test configuration. The test creates no phone calls. For live trials use an authorized HTTPS host with a WebSocket-capable TLS proxy, set PUBLIC_ORIGIN to the exact HTTPS origin without a trailing slash and supply TWILIO_AUTH_TOKEN through the host's secret manager. Never commit the token. Run `npm start`, and configure a provisioned Twilio voice number to POST to the origin's `/voice` path. The server binds to loopback by default. Use PORT and BIND_ADDRESS as the host requires.

The Pages site hosts only the simulator. No live phone number, hosting account or call timing result is claimed. A real delivery service would also require independent customer verification, persistent idempotent requests and actual booking receipts. Test consented calls and interruptions before submitting the phone integration.

MIT licensed. Gemini Neon High assisted ideation. Codex assisted implementation and tests.
