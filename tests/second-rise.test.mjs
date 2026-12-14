// Checks that Second Rise's network, manifest, page and actions work together.
// Run: node --test "projects/second-rise/tests/*.test.mjs"
// These tests use the real runtime and the real page code, with a scripted model.
// They do not call an LLM provider.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { buildToolTable, dispatchToolCall, runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { StubDocument } from "./stub_document.mjs";
import { StubElement } from "./stub_element.mjs";
import { ScriptedModel } from "./scripted_model.mjs";

const NETWORK_NAME = "second_rise";
const READ_ACTION = "get_rescue_board";
const CLAIM_ACTION = "claim_boxes";
const CANCEL_ACTION = "cancel_claim";
// The page's address in these tests: site.js gives its own dialog to actions from it.
const BASE = "http://127.0.0.1:8090";
// The clock the tests run on: a Monday evening, inside the bakery's window.
const EVENING = "2026-12-14T17:05:00";

// Page scripts touch the DOM when they load, so give them a stand-in first.
const PAGE_HTML = await readFile(new URL("../index.html", import.meta.url), "utf8");
globalThis.document = StubDocument.fromHtml(PAGE_HTML, `${BASE}/`);
const { registerActions } = await import("../site-actions.js");
const { App } = await import("../script.js");
const { registerActions: registerBridgeActions } = await import("../bridge/bridge-actions.js");
const { AssistantMount } = await import("../site.js");

App.fixedNow = EVENING;
// The stand-in reads no starting value from the HTML, so give the form the values a
// browser would hold.
const form = document.getElementById("claim-form");
const boxField = document.getElementById("claim-box");
const quantityField = document.getElementById("claim-quantity");
const nameField = document.getElementById("claim-name");
const recipientField = document.getElementById("claim-recipient");
quantityField.value = "1";
recipientField.value = "household";
form.elements = {
  box: boxField,
  quantity: quantityField,
  name: nameField,
  recipient: recipientField,
};

/**
 * The test harness: the published files, the action registry and the runner context the
 * engine would build in the browser.
 */
class Site {
  /**
   * Read the published network and manifest.
   *
   * :return: The config, manifest and network.
   */
  static async load() {
    const config = JSON.parse(await readFile(new URL(`../${NETWORK_NAME}.network.json`, import.meta.url), "utf8"));
    const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
    return {
      config: config,
      manifest: manifest,
      network: new AgentNetwork(config, NETWORK_NAME),
    };
  }

  /**
   * The scope the page's actions are registered under.
   *
   * :return: The base and network name.
   */
  static scope() {
    return { base: BASE, network: NETWORK_NAME };
  }

  /**
   * A registry with the page's actions registered.
   *
   * :return: The action registry.
   */
  static async registry() {
    const registry = new ActionRegistry();
    await registerActions({
      register: registry.register.bind(registry, Site.scope()),
    });
    return registry;
  }

  /**
   * A registry with only the actions the bridge shares.
   *
   * :return: The action registry.
   */
  static async bridgeRegistry() {
    const registry = new ActionRegistry();
    await registerBridgeActions({
      register: registry.register.bind(registry, Site.scope()),
    });
    return registry;
  }

  /**
   * The runner context the engine passes to runAgent.
   *
   * :param loaded: The result of load().
   * @param registry: The action registry.
   * @param model: The scripted model.
   * @param confirm: The confirmation callback, or undefined to leave it out.
   * :return: The runner context.
   */
  static context(loaded, registry, model, confirm) {
    return {
      network: loaded.network,
      manifest: loaded.manifest,
      actions: registry,
      baseOrigin: BASE,
      displayOrigin: new URL(BASE).host,
      trace: new TraceBus(),
      isTop: true,
      frontMan: loaded.network.findFrontMan(),
      history: [],
      llm: model,
      confirmWebsiteActions: confirm,
    };
  }

  /**
   * Find the front agent's tool for a website action.
   *
   * :param loaded: The result of load().
   * :param ctx: The runner context.
   * @param name: The action name, without "website_".
   * :return: The tool entry.
   */
  static async tool(loaded, ctx, name) {
    const spec = loaded.network.getAgentSpec(loaded.network.findFrontMan());
    const table = await buildToolTable(ctx, spec, [], null);
    return table.toolByName.get(`website_${name}`);
  }

  /**
   * Call one website tool the way the model would.
   *
   * :param name: The action name, without "website_".
   * @param args: The tool arguments.
   * @param confirm: The confirmation callback.
   * :return: The receipt.
   */
  static async call(name, args, confirm) {
    const loaded = await Site.load();
    const registry = await Site.registry();
    const ctx = Site.context(loaded, registry, new ScriptedModel([]), confirm);
    const entry = await Site.tool(loaded, ctx, name);
    return dispatchToolCall(ctx, entry, args, null, []);
  }

  /**
   * Call one bridge action the way a caller's runtime would.
   *
   * :param name: The action name.
   * @param args: The tool arguments.
   * :return: The receipt.
   */
  static async callBridge(name, args) {
    const registry = await Site.bridgeRegistry();
    let ref = null;
    for (const entry of registry.catalog(Site.scope())) {
      if (entry.name === name) {
        ref = entry.ref;
      }
    }
    assert.ok(ref, `${name} is not registered by the bridge.`);
    const plan = registry.prepare({ kind: "action", action: ref, arguments: args });
    const receipts = await registry.execute(plan, Site.approve, "test-bridge");
    return receipts[0];
  }

  /** Approve every confirmation. */
  static async approve() {
    return true;
  }

  /** Decline every confirmation, as a visitor pressing the decline button would. */
  static async decline() {
    return false;
  }

  /**
   * The board state, as the read action returns it.
   *
   * :return: The state.
   */
  static state() {
    return App.page.getState();
  }

  /**
   * One box from the board state.
   *
   * :param id: The box id.
   * :return: The box.
   */
  static box(id) {
    return Site.state().boxes.find((entry) => entry.id === id);
  }
}

test("the published network validates and lists the three site actions", async () => {
  const loaded = await Site.load();
  const report = validateNetwork(loaded.network);
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.warnings, []);
  assert.equal(loaded.network.findFrontMan(), "rescue_host");
  assert.deepEqual(loaded.manifest.actions.agentTools, [READ_ACTION, CLAIM_ACTION, CANCEL_ACTION]);
  const registry = await Site.registry();
  const registered = new Map();
  for (const entry of registry.catalog(Site.scope())) {
    registered.set(entry.name, entry);
    assert.ok(!JSON.stringify([entry.description, entry.inputSchema]).includes("TODO"), `${entry.name} still has a TODO.`);
  }
  for (const name of loaded.manifest.actions.agentTools) {
    assert.ok(registered.has(name), `${name} is listed but not registered by the page.`);
    assert.equal(registered.get(name).availability, "local-only");
  }
  assert.equal(registered.get(READ_ACTION).effect, "read");
  assert.equal(registered.get(CLAIM_ACTION).effect, "irreversible");
  assert.equal(registered.get(CANCEL_ACTION).effect, "irreversible");
  assert.ok(registered.get(CLAIM_ACTION).description.includes("first call website_get_rescue_board"));
  assert.ok(registered.get(CANCEL_ACTION).description.includes("browser tab"));
});

test("the read action runs as a tool and reports the board, the rules and today", async () => {
  const loaded = await Site.load();
  const registry = await Site.registry();
  const model = new ScriptedModel([
    { tool: `website_${READ_ACTION}`, arguments: {} },
    { text: "Here is tonight's board." },
  ]);
  const ctx = Site.context(loaded, registry, model, Site.approve);
  const result = await runAgent(ctx, ctx.frontMan, "What is left tonight?", null, []);
  assert.match(result.text, /board/);
  assert.ok(model.toolNames(0).includes(`website_${READ_ACTION}`));
  const receipt = model.toolResults(1)[0];
  assert.equal(receipt.status, "succeeded");
  const state = receipt.result;
  assert.deepEqual(state.today.date, "2026-12-14");
  assert.equal(state.today.time, "17:05");
  assert.equal(state.version, 0);
  assert.equal(state.yourClaim, null);
  assert.equal(state.boxes.length, 6);
  const sourdough = state.boxes.find((box) => box.id === "sourdough");
  assert.equal(sourdough.boxesLeft, 6);
  assert.equal(sourdough.window, "17:30–19:00");
  assert.equal(sourdough.pickupPoint, "Fable & Crumb Bakery, 14 Mill Lane");
  assert.equal(sourdough.status, "available");
  assert.ok(state.rules.boxLimit.includes("up to 2 boxes"));
  assert.ok(state.contact.hub.includes("The Old Dairy"));
  // The prompt and every tool definition are sent on each call and the visitor pays for
  // both, so keep them within one budget.
  const sent = model.calls[0];
  const cost = sent.messages[0].content.length + JSON.stringify(sent.tools).length;
  assert.ok(cost <= 20000, `Each model call sends ${cost} characters of prompt and tools.`);
});

test("a claim the site would refuse changes nothing", async () => {
  const before = JSON.stringify(Site.state());
  const cases = [
    {
      args: { boxId: "sourdough", boxes: 3, name: "Ada Lovelace", recipient: "household", expectedVersion: 0 },
      reason: /up to 2 boxes/,
    },
    {
      args: { boxId: "tomato-flat", boxes: 3, name: "Riverside kitchen", recipient: "community kitchen", expectedVersion: 0 },
      reason: /Only 2/,
    },
    {
      args: { boxId: "rye-rolls", boxes: 1, name: "   ", recipient: "household", expectedVersion: 0 },
      reason: /name/,
    },
    {
      args: { boxId: "rye-rolls", boxes: 1, name: "Ada Lovelace", recipient: "household", expectedVersion: 4 },
      reason: /board has changed/,
    },
  ];
  for (const item of cases) {
    const receipt = await Site.call(CLAIM_ACTION, item.args, Site.approve);
    assert.equal(receipt.status, "succeeded", JSON.stringify(item.args));
    assert.equal(receipt.result.ok, false, JSON.stringify(item.args));
    assert.match(receipt.result.reason, item.reason);
  }
  // A window that has closed refuses even with stock left.
  App.fixedNow = "2026-12-14T19:45:00";
  const late = await Site.call(CLAIM_ACTION, {
    boxId: "sourdough", boxes: 1, name: "Ada Lovelace", recipient: "household", expectedVersion: 0,
  }, Site.approve);
  assert.equal(late.result.ok, false);
  assert.match(late.result.reason, /window for Baker's end-of-day box ended/);
  App.fixedNow = EVENING;
  assert.equal(JSON.stringify(Site.state()), before);
});

test("a confirmed claim takes boxes off the board and returns a code", async () => {
  const receipt = await Site.call(CLAIM_ACTION, {
    boxId: "sourdough",
    boxes: 2,
    name: "  Ada Lovelace  ",
    recipient: "household",
    expectedVersion: 0,
  }, Site.approve);
  assert.equal(receipt.status, "succeeded");
  assert.equal(receipt.result.ok, true);
  const claim = receipt.result.claim;
  assert.equal(claim.code, "SR-1042");
  assert.equal(claim.boxes, 2);
  assert.equal(claim.name, "Ada Lovelace");
  assert.equal(claim.windowText, "17:30–19:00");
  assert.equal(claim.status, "claimed");
  assert.equal(receipt.result.version, 1);
  const state = Site.state();
  assert.equal(state.version, 1);
  assert.equal(state.boxes.find((box) => box.id === "sourdough").boxesLeft, 4);
  assert.equal(state.yourClaim.code, "SR-1042");
});

test("declining the dialog claims nothing", async () => {
  const before = JSON.stringify(Site.state());
  const receipt = await Site.call(CLAIM_ACTION, {
    boxId: "rye-rolls", boxes: 1, name: "Ada Lovelace", recipient: "household", expectedVersion: 1,
  }, Site.decline);
  assert.equal(receipt.status, "cancelled");
  assert.equal(JSON.stringify(Site.state()), before);
});

test("the claim dialog has filled words and the claim's details", () => {
  const args = { boxId: "sourdough", boxes: 2, name: "Ada Lovelace", recipient: "household", expectedVersion: 1 };
  const content = AssistantMount.dialogContent({
    action: CLAIM_ACTION,
    description: "",
    origin: BASE,
    effect: "irreversible",
    arguments: args,
  });
  assert.equal(content.title, "Claim these boxes?");
  assert.equal(content.confirm, "Claim the boxes");
  assert.equal(content.details["Boxes"], "2 × Baker's end-of-day box");
  assert.equal(content.details["Shop"], "Fable & Crumb Bakery");
  assert.equal(content.details["Pickup"], "17:30–19:00 at Fable & Crumb Bakery, 14 Mill Lane");
  assert.equal(content.details["Held under"], "Ada Lovelace (household)");
  assert.equal(content.details["Cost"], "Free");
  assert.equal(content.refusal, undefined);
  // A claim the site would refuse opens no dialog: its reason goes back to the agent.
  const refused = AssistantMount.dialogContent({
    action: CLAIM_ACTION,
    description: "",
    origin: BASE,
    effect: "irreversible",
    arguments: { ...args, boxes: 5 },
  });
  assert.match(refused.refusal, /up to 2 boxes/);
});

test("a cancellation needs the matching name and puts the boxes back once", async () => {
  const wrong = await Site.call(CANCEL_ACTION, { code: "SR-1042", name: "Ada" }, Site.approve);
  assert.equal(wrong.result.ok, false);
  assert.match(wrong.result.reason, /does not match/);
  const unknown = await Site.call(CANCEL_ACTION, { code: "SR-9999", name: "Ada Lovelace" }, Site.approve);
  assert.equal(unknown.result.ok, false);
  assert.match(unknown.result.reason, /No claim with that code/);

  const receipt = await Site.call(CANCEL_ACTION, { code: "sr-1042", name: "ada  lovelace" }, Site.approve);
  assert.equal(receipt.status, "succeeded");
  assert.equal(receipt.result.ok, true);
  assert.equal(receipt.result.claim.status, "cancelled");
  const state = Site.state();
  assert.equal(state.boxes.find((box) => box.id === "sourdough").boxesLeft, 6);
  assert.equal(state.version, 2);

  const again = await Site.call(CANCEL_ACTION, { code: "SR-1042", name: "Ada Lovelace" }, Site.approve);
  assert.equal(again.result.ok, false);
  assert.match(again.result.reason, /already cancelled/);
});

test("the page's own form claims with the same rules and shows the site's message", () => {
  boxField.value = "veg-crate";
  quantityField.value = "1";
  nameField.value = "Riverside Kitchen";
  recipientField.value = "community kitchen";
  form.dispatch("submit", { preventDefault() {} });
  const state = Site.state();
  const claim = state.yourClaim;
  assert.equal(claim.code, "SR-1043");
  assert.equal(claim.boxTitle, "Mixed vegetable crate");
  assert.equal(claim.recipient, "community kitchen");
  assert.equal(state.boxes.find((box) => box.id === "veg-crate").boxesLeft, 3);
  assert.ok(document.getElementById("claim-status").textContent.includes("SR-1043"));
  assert.equal(document.getElementById("claim-error").hidden, true);

  // The same form with a number over the household limit shows the site's reason and
  // changes nothing.
  const before = JSON.stringify(Site.state());
  boxField.value = "veg-crate";
  quantityField.value = "3";
  nameField.value = "Sam Lee";
  recipientField.value = "household";
  form.dispatch("submit", { preventDefault() {} });
  assert.equal(JSON.stringify(Site.state()), before);
  assert.match(document.getElementById("claim-error").textContent, /up to 2 boxes/);
  assert.equal(quantityField.validationMessage, "A household can claim up to 2 boxes of each kind a night.");
  assert.equal(document.getElementById("claim-error").hidden, false);
});

test("the bridge gives other agent sites the published board, not a visitor's stock", async () => {
  const receipt = await Site.callBridge(READ_ACTION, {});
  assert.equal(receipt.status, "succeeded");
  const board = receipt.result;
  assert.equal(board.boxes.length, 6);
  assert.equal(board.boxes.find((box) => box.id === "veg-crate").openingBoxes, 4);
  assert.equal(board.boxes.find((box) => box.id === "veg-crate").boxesLeft, undefined);
  assert.ok(board.stockNote.includes("visitor's own tab"));
  assert.equal(board.yourClaim, undefined);
  assert.equal(board.boxes.find((box) => box.id === "sourdough").pickupPoint, "Fable & Crumb Bakery, 14 Mill Lane");
});

test("claiming the last boxes empties the box and the next claim is refused", async () => {
  const version = Site.state().version;
  const first = await Site.call(CLAIM_ACTION, {
    boxId: "tomato-flat", boxes: 2, name: "Riverside Kitchen", recipient: "community kitchen", expectedVersion: version,
  }, Site.approve);
  assert.equal(first.result.ok, true);
  assert.equal(Site.box("tomato-flat").boxesLeft, 0);
  assert.equal(Site.box("tomato-flat").status, "none left");
  const second = await Site.call(CLAIM_ACTION, {
    boxId: "tomato-flat", boxes: 1, name: "Riverside Kitchen", recipient: "community kitchen", expectedVersion: first.result.version,
  }, Site.approve);
  assert.equal(second.result.ok, false);
  assert.match(second.result.reason, /no Ripe tomato flat left tonight/);
});

test("a name of 80 characters is accepted and 81 is refused", async () => {
  const long = "A".repeat(80);
  const accepted = await Site.call(CLAIM_ACTION, {
    boxId: "rye-rolls", boxes: 1, name: long, recipient: "household", expectedVersion: Site.state().version,
  }, Site.approve);
  assert.equal(accepted.result.ok, true);
  assert.equal(accepted.result.claim.name.length, 80);
  await assert.rejects(
    Site.call(CLAIM_ACTION, {
      boxId: "rye-rolls", boxes: 1, name: "A".repeat(81), recipient: "household", expectedVersion: Site.state().version,
    }, Site.approve),
    /Invalid arguments/,
  );
});
