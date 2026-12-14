# Methodology — why Second Rise is an open agentic website

## The problem

A small shop's surplus is time-boxed: it is edible tonight and worthless tomorrow. The
people who want it have constraints a poster on a door cannot answer — a gluten-free diet,
a household of eight, a kitchen that can only send a volunteer between six and seven, a
shop on the other side of town. Today that coordination happens by phone and by hope, and
most of the food is binned.

At the same time, every "AI assistant" on the web is trapped inside the site that built it.
It cannot see the shop's real stock, it cannot act, and it costs the shop money per message.

## The approach

Second Rise treats the rescue board as **data plus operations**, and lets any agent run it:

1. **A JSON agent network describes who the agent is and what it may call.** The network is
   public and human-readable. Its instructions carry the site's voice, the "cannot do" list
   and the rule that facts come only from tool results.
2. **The site's operations are the agent's tools.** `get_rescue_board` reads; `claim_boxes`
   and `cancel_claim` change something and are therefore irreversible: the page asks the
   visitor first, with the boxes, shop, window, name and price (free) laid out. The agent
   cannot skip that dialog.
3. **The rules live in the site's own code.** `App.page.checkClaim` and `checkCancel` are the
   single source of truth for stock, the household and community limits, closed windows,
   the claim-name match and the board version. The buttons, the form, the agent and the
   confirmation dialog all call them. A refusal returns a reason the visitor reads, and
   nothing changes.
4. **The visitor's model, the visitor's key.** The runtime runs in the browser and calls the
   provider directly. The shop pays for no inference, and the key never reaches the shop.
5. **Other agents can ask, but not take.** The bridge shares only the read, with
   `callerOrigins: ["*"]`, because it returns only what the public page already shows. It
   says it is the published board, not a visitor's live stock, and points the caller's
   person to the page. A claim is always made by a person, on the site, after a dialog.

## What this solves for each side

- **The visitor** gets a conversation that fits their diet, their people and their evening,
  and an action that produces a code they can show at the counter — not another form.
- **The shop (or the volunteer group running the board)** gets a claim that respects its
  stock and its limits, with the visitor's consent recorded at the moment of the change, and
  no inference bill.
- **Another agent** (a personal assistant, a shelter's coordinator) can discover what is
  offered tonight and route its person to the right page, without gaining any power over
  this site's records.

## How it maps to the judging criteria

- **Technological implementation.** A conforming network built and validated with the
  challenge toolchain, the unmodified runtime, three registered site actions with schemas,
  a versioned board, single read-only checks for each irreversible action, and a bridge that
  shares one read. Eleven Node tests drive the real runtime with a scripted model.
- **Design.** The board is written as a night market's chalkboard and a claim ticket: the
  count of boxes, the window, the ticket stub and the code are the interface. The assistant
  is mounted as part of the page, with the site's palette and its own confirmation dialog.
- **Potential impact.** Food rescue is a real, specific, local problem with a measurable
  outcome (boxes collected instead of binned), and the pattern — publish surplus as data,
  let any agent read it, keep the change behind a person's confirmation — generalises to
  every small shop with a closing time.
- **Quality of the idea.** The non-obvious move is to treat *consent and stock* as the
  product: the claim dialog is the moment the agentic web becomes trustworthy for a shop,
  and the bridge is deliberately read-only so that another agent can help without taking
  anything.
