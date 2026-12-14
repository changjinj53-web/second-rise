# Demo video script — Second Rise (under 2 minutes, in English, the entrant speaking)

The rules require the video to show the project running in a browser and to include the
entrant explaining it — not an AI voice. Record your own screen and voice. 1280×720 or
higher, one take is fine.

## Before recording

1. Serve the site (`serve_site.mjs <folder> --port 8080`) and open
   http://127.0.0.1:8080/ at desktop width.
2. Open **⚙ AI model settings** and save your key so the chat is ready; start on the page,
   not in the settings.
3. Reload once so the board is at its opening counts.

## Shot list and narration

| Time | On screen | Say (plainly, your own words are fine) |
| --- | --- | --- |
| 0:00–0:12 | The board, clock and cards | "Every evening, small shops throw away food a neighbour would have collected. Second Rise is the board where that food goes instead — as an open agentic website." |
| 0:12–0:25 | Scroll one card, point at the shop, contents, allergen chips, boxes left, window | "Each box says what is in it, who it serves, what the shop labels for allergens, how many are left, and when and where to collect it. Every box is free." |
| 0:25–0:45 | Click into the chat, ask: "What is left tonight that is gluten-free and can be collected before seven?" | "I don't fill in a form. I ask. The agent reads the board through the site's own read tool — no invented numbers." |
| 0:45–1:05 | Ask: "Claim one of those for Sam Lee, household." The confirmation dialog appears | "Anything that cannot be undone opens this dialog first: the box, the shop, the window, the name it's held under, and the price — free. I confirm." |
| 1:05–1:20 | Claim ticket: code, summary, cancel button | "I get a code to show at the counter, and the board drops by one. This is the site's own function — the page's form and the agent call exactly the same rules." |
| 1:20–1:35 | Ask: "Cancel claim SR-1042." Confirm. Card count returns | "And if my evening changes, I cancel the same way. The boxes go back on the board for someone else." |
| 1:35–1:50 | Open the network file in a tab (`/second_rise.network.json`), then the bridge check output in a terminal | "The agent is data: a public JSON network with its instructions and the three tools it may call. The browser runs it on my own model key, and the site shares a read-only board with other agentic websites — so my agent can ask this shop what's offered, without ever taking anything." |
| 1:50–1:58 | Back to the board | "Second Rise: surplus published as data, changes kept behind a person's yes." |

## After recording

1. Upload to YouTube as **Public**, under 2 minutes, and copy the link into the Devpost
   form and `DEVPOST_SUBMISSION.md`.
2. Take three screenshots: the board, the claim confirmation dialog, the claim ticket with
   its code. Add them to the submission.
3. Check the video shows no third-party trademarks or copyrighted music.
