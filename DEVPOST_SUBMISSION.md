# Devpost submission draft — Second Rise

**Hackathon:** Open Agentic Web Challenge (Cognizant, with Cognizant AI Lab, MIT Media Lab
NANDA, Mozilla, AWS, UT Austin School of Computing, AI Commons)
**Deadline:** 11 January 2027, 16:00 UTC (12 January 2027, 01:00 KST)
**Prize:** $5,000 first, $3,000 second, $2,000 third, plus Otari credits
**Category:** Agentify a website

> Before submitting: the live site, repository and network URLs below are real. Still to
> replace: the demo video URL (the entrant records it) and the screenshot files.

## Project name

Second Rise — an open agentic website for end-of-day food rescue

## Elevator pitch

Every evening, small shops throw away food a neighbour would have collected. Second Rise is
a rescue board where those boxes are published as an agent network, so a household or a
community kitchen can ask for what actually suits them — gluten-free, no milk, feeds eight,
collectable before seven — and have their own agent claim and cancel boxes for them, on
their own model key.

## What it does

- **Tonight's board.** Three Riverbend shops publish surplus boxes: what is in them, who
  they serve, the shop's dietary and allergen labels, how many are left, the pickup window
  and the address. The page shows the same board the agent reads.
- **An agent that reads the board and acts on it.** The visitor talks to `rescue_host`,
  which calls `website_get_rescue_board`, suggests boxes that fit, and claims with
  `website_claim_boxes` — after the page's own confirmation dialog shows the boxes, shop,
  window and the name they will be held under. `website_cancel_claim` puts boxes back.
- **Rules in one place.** The page's own form and the agent call the same functions on
  `App.page`, so the household limit (2 boxes of a kind), the community-kitchen limit (10),
  stock, closed windows and the claim-name check behave identically whichever way a claim
  is made. A claim carries a version, so the agent can never claim a board the visitor has
  not seen.
- **Bring your own model.** The network runs in the browser on the visitor's key. The site
  never pays for a model call and never sees the key.
- **Callable by other agentic websites.** The action bridge publishes `get_rescue_board`
  with `callerOrigins: ["*"]` — only facts the public page already shows — so a personal
  agent or a shelter's agent can ask what is offered tonight and send its person to the
  page to claim. Live stock and claims stay in the visitor's own tab and are never shared.

## How we built it

- Designed the agent network as data: `second_rise.hocon` → `second_rise.network.json`,
  built and validated with the challenge repository's `build_network.mjs`.
- Copied the challenge's browser runtime unchanged (`runtime/`, Apache-2.0) and mounted it
  in the page with a BYOK settings panel, a greeting and a per-action confirmation dialog.
- Refactored the page into one page object (`App.page`) with a state reader, one method per
  operation, and a single read-only check per irreversible action, shared by the buttons,
  the form, the agent and the confirmation dialog.
- Kept the board's facts in `board-data.js` so the page, the actions and the bridge read
  one source; the bridge runs on a frame with no page and returns the published board only.
- Wrote Node tests that drive the real runtime with a scripted model: the read tool through
  the front agent, every refusal, a confirmed claim, a declined claim, cancellation, the
  page's own form, the dialog's details, and the bridge's read.

## Challenges we ran into

- **Making the agent's checks and the page's checks the same code.** The site's rules had to
  live in the page object, not in the actions module or the instructions, so a claim from
  chat and a claim from the form cannot diverge.
- **A static site with no server.** Stock and claims live in page memory. We made the bridge
  honest about it: it returns opening counts and tells the caller to send the visitor to the
  page, instead of pretending to know a live number it cannot see.
- **Wording that keeps the agent out of trouble.** Allergen labels are the shop's, not a
  guarantee; the instructions say so, and the assistant refuses to promise a trace-free box.

## Accomplishments we are proud of

- A complete loop a judge can run in two minutes: ask, see the board, confirm a claim, get a
  code, cancel it, watch the boxes return.
- A page that reads like a printed claim ticket, not a form: the board, the ticket stub and
  the code are the product.
- Every change confirmed, every refusal explained with the site's own words, and a test for
  each of them.

## What we learned

The interesting part of an agentic website is not the chat: it is deciding which facts the
agent may see, which operations it may run, and what the visitor must agree to before a
change lands. Writing those rules once, in the site's own code, is what makes an agent feel
like part of the site rather than a bot bolted onto it.

## What's next

- A small server for live stock and real claims, so a shop and a household see the same
  number.
- A shared write through the bridge: a partner site's visitor confirms a claim in a window
  on Second Rise, with only the box and quantity passing through the agent.
- Listing the site in the agentic websites list and the NANDA Index so other agents can find
  it.

## Built with

HTML, CSS, JavaScript (ES modules), JSON/HOCON agent network, the open agentic web
runtime (`nsdeploy` patched copy from the challenge repo), Node.js 22 test runner, hosted
Otari as the default LLM router (BYOK).

## Try it out

1. Open the live site: <https://changjinj53-web.github.io/second-rise/>
2. In **Ask the board**, open **⚙ AI model settings**, paste your own Otari (or other
   provider) key and select **Save and start**.
3. Ask: *"What is left tonight that is gluten-free and can be collected before 7pm?"*
4. Ask: *"Claim one of those for Sam Lee, household."* Confirm in the dialog.
5. Ask: *"Cancel claim SR-1042."* Confirm, and watch the box return to the board.
6. Optional: run `check_partner.mjs` against
   `https://changjinj53-web.github.io/second-rise/second_rise` to see what another agentic
   website gets when it calls this network.

## Links

- Live site: <https://changjinj53-web.github.io/second-rise/>
- Code repository (MIT): <https://github.com/changjinj53-web/second-rise>
- Demo video (under two minutes, public on YouTube, the entrant explaining): `TODO`
- Screenshots: `TODO: board, claim confirmation dialog, claim ticket with code, bridge check`
- Network URL: <https://changjinj53-web.github.io/second-rise/second_rise>

## Hosting check (run against the live site)

```shell
node check_partner.mjs https://changjinj53-web.github.io/second-rise/second_rise
```

Result: `OK: https://changjinj53-web.github.io/second-rise/second_rise can be called from
other sites.` The manifest, the network file, `links.json`, the bridge page and its
manifest and action module all answered 200 with `Access-Control-Allow-Origin: *`, the
bridge page sends no `X-Frame-Options`, and the network passes the runtime's validation.

## Submission checklist against the rules

| Requirement | Where |
| --- | --- |
| Public, conforming `.json` describing an agent network and its capabilities | `/second_rise.network.json`, `/agent-manifest.json` |
| A `runtime` that runs the network in the browser | `/runtime/` (copied unchanged) |
| An interface to interact with the network | The *Ask the board* section of `/` |
| An interface to configure the LLM and keys | ⚙ AI model settings in the same section |
| Interacts with the site, and can be called by other agentic websites | `website_*` tools + `/bridge/action-bridge.html` |
| Text description | This document |
| Demo video under two minutes, public on YouTube | `TODO` |
| One or more screenshots | `TODO` |
| English materials | Yes |
| Open source | MIT for this project; the runtime stays Apache-2.0 |
