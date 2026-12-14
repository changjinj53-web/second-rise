// Second Rise's page: tonight's rescue board, the claim form and the claim the visitor
// holds. The page's own buttons and form, and the assistant (site-actions.js and site.js),
// call the same methods on App.page, so both follow one set of rules.
import { SITE, SHOPS, BOXES, RULES, HOW_IT_WORKS, POLICIES, findShop, findBox, windowText } from "./board-data.js";

/**
 * Runs the Second Rise board and keeps tonight's stock and the visitor's claims in page
 * memory.
 *
 * One instance, App.page, exists per page. Its operations check their whole input first,
 * refuse by returning {ok: false, reason, field} and change nothing then. Focus moves and
 * form resets stay in the page's own handlers, so the assistant never moves focus or
 * erases what the visitor typed.
 */
export class App {
  /**
   * A fixed clock for tests, as a date-time string such as "2026-12-14T17:05:00", or null
   * for the real clock.
   */
  static fixedNow = null;

  /**
   * The page object that the page, site-actions.js and site.js share. Set once below.
   */
  static page = null;

  /**
   * A time of day, as the pickup windows give it: HH:MM on a 24-hour clock.
   */
  static TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

  /**
   * Take tonight's opening stock and find the page's elements.
   */
  constructor() {
    // Box id -> boxes left tonight, in board order.
    this.stock = new Map();
    for (const box of BOXES) {
      this.stock.set(box.id, box.boxes);
    }
    // Goes up on every stock change, so a claim never acts on a board the visitor did not see.
    this.version = 0;
    // The claims made in this tab, oldest first. Nothing leaves this page.
    this.claims = [];
    this.claimCount = 0;
    this.board = document.querySelector("#board");
    this.clock = document.querySelector("#board-clock");
    this.form = document.querySelector("#claim-form");
    this.boxField = document.querySelector("#claim-box");
    this.quantityField = document.querySelector("#claim-quantity");
    this.nameField = document.querySelector("#claim-name");
    this.recipientField = document.querySelector("#claim-recipient");
    this.error = document.querySelector("#claim-error");
    this.status = document.querySelector("#claim-status");
    this.yourClaim = document.querySelector("#your-claim");
    this.claimCode = document.querySelector("#claim-code");
    this.claimSummary = document.querySelector("#claim-summary");
    this.claimWindow = document.querySelector("#claim-window");
    this.cancelButton = document.querySelector("#cancel-claim");
  }

  /**
   * Return the current time, or the fixed test clock when one is set.
   *
   * :return: The current date and time.
   */
  static now() {
    return App.fixedNow === null ? new Date() : new Date(App.fixedNow);
  }

  /**
   * Read the clock as HH:MM and as minutes since midnight.
   *
   * :return: The time as {text, minutes}.
   */
  static clockNow() {
    const now = App.now();
    const hours = String(now.getHours()).padStart(2, "0");
    const minutes = String(now.getMinutes()).padStart(2, "0");
    return {
      text: `${hours}:${minutes}`,
      minutes: now.getHours() * 60 + now.getMinutes(),
    };
  }

  /**
   * Turn a window time such as "17:30" into minutes since midnight.
   *
   * :param text: The time as HH:MM.
   * :return: The minutes since midnight.
   */
  static minutes(text) {
    const [hours, minutes] = text.split(":").map(Number);
    return hours * 60 + minutes;
  }

  /**
   * Describe today, worked out from the clock each time, since the page may stay open
   * past midnight.
   *
   * :return: The date as YYYY-MM-DD, the same day with its weekday, and the time as HH:MM.
   */
  static today() {
    const now = App.now();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return {
      date: `${now.getFullYear()}-${month}-${day}`,
      day: new Intl.DateTimeFormat("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(now),
      time: App.clockNow().text,
    };
  }

  /**
   * Build a refusal: nothing changed, and the reason says what to fix.
   *
   * :param reason: The message for the visitor.
   * :param field: The input the message is about.
   * :return: The refusal.
   */
  static refusal(reason, field) {
    return {
      ok: false,
      reason: reason,
      field: field,
    };
  }

  /**
   * Create an element with optional text and class. textContent keeps visitor input as data.
   *
   * :param tag: The tag name.
   * :param text: The text, or undefined for none.
   * :param className: The class, or undefined for none.
   * :return: The new element.
   */
  static element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) {
      node.textContent = text;
    }
    if (className) {
      node.className = className;
    }
    return node;
  }

  /**
   * Create a button with an accessible label.
   *
   * :param text: The visible text.
   * :param label: The aria-label.
   * :param handler: The click handler.
   * :return: The new button.
   */
  static button(text, label, handler) {
    const node = App.element("button", text);
    node.type = "button";
    node.setAttribute("aria-label", label);
    node.addEventListener("click", handler);
    return node;
  }

  /**
   * Fill the page from the board data and connect its form.
   */
  start() {
    this.boxField.append(...this.boxOptions());
    this.form.addEventListener("input", this.clearMessage.bind(this));
    this.form.addEventListener("submit", this.onSubmit.bind(this));
    this.cancelButton.addEventListener("click", this.onCancelClick.bind(this));
    this.renderAll();
  }

  /**
   * One option per box on the board, with its shop and tonight's stock.
   *
   * :return: The option elements.
   */
  boxOptions() {
    const options = [];
    for (const box of BOXES) {
      const shop = findShop(box.shopId);
      const left = this.stock.get(box.id);
      const option = App.element("option", `${box.title} — ${shop.name} (${left} left)`);
      option.value = box.id;
      options.push(option);
    }
    return options;
  }

  /**
   * The ids of every box on the board, for the assistant's action schema.
   *
   * :return: The box ids in board order.
   */
  catalogIds() {
    const ids = [];
    for (const box of BOXES) {
      ids.push(box.id);
    }
    return ids;
  }

  /**
   * Draw the clock, the board, the visitor's claim and the static sections. It moves no focus.
   */
  renderAll() {
    this.renderClock();
    this.renderBoard();
    this.renderClaim();
    this.renderSections();
  }

  /**
   * Show today's date and the time, so the visitor can see how long a window has left.
   */
  renderClock() {
    const today = App.today();
    this.clock.textContent = `${today.day} · ${today.time}`;
  }

  /**
   * Draw one card per box, with what is left and the claim button.
   */
  renderBoard() {
    const cards = [];
    const now = App.clockNow().minutes;
    for (const box of BOXES) {
      const shop = findShop(box.shopId);
      const left = this.stock.get(box.id);
      const closed = now > App.minutes(box.window.end);
      const card = App.element("article", undefined, "box-card");
      card.setAttribute("data-box", box.id);
      const head = App.element("div", undefined, "box-head");
      head.append(App.element("span", shop.name, "shop"), App.element("span", shop.kind, "kind"));
      card.append(head, App.element("h3", box.title));
      card.append(App.element("p", box.contents, "contents"));
      const chips = App.element("p", undefined, "chips");
      for (const diet of box.dietary) {
        chips.append(App.element("span", diet, "chip chip-diet"));
      }
      chips.append(App.element("span", `Allergens: ${box.allergens}`, "chip chip-allergen"));
      card.append(chips, App.element("p", `Serves ${box.serves}.`, "serves"));
      const foot = App.element("div", undefined, "box-foot");
      const count = App.element("div", undefined, "count");
      count.append(App.element("strong", String(left)), App.element("span", left === 1 ? "box left" : "boxes left"));
      const where = App.element("div", undefined, "where");
      where.append(
        App.element("span", `Pickup ${windowText(box.window)}`, "window"),
        App.element("span", `${shop.name}, ${shop.address}`, "address"),
      );
      foot.append(count, where);
      const claim = App.button(closed ? "Window closed" : left === 0 ? "Gone tonight" : "Claim a box",
        `Claim ${box.title} from ${shop.name}`, this.pickFromCard.bind(this, box.id));
      claim.className = "card-claim";
      claim.disabled = closed || left === 0;
      foot.append(claim);
      card.append(foot);
      cards.push(card);
    }
    this.board.replaceChildren(...cards);
  }

  /**
   * Draw the rules, the steps and the contact details from the board data.
   */
  renderSections() {
    const steps = [];
    for (const step of HOW_IT_WORKS) {
      const item = App.element("li", undefined, "step");
      item.append(App.element("span", step.step, "step-num"), App.element("h3", step.title),
        App.element("p", step.text));
      steps.push(item);
    }
    document.querySelector("#how-it-works").replaceChildren(...steps);
    const policies = [];
    for (const policy of POLICIES) {
      const item = App.element("li", undefined, "policy");
      item.append(App.element("h3", policy.title), App.element("p", policy.text));
      policies.push(item);
    }
    document.querySelector("#policies").replaceChildren(...policies);
    document.querySelector("#contact").textContent =
      `${SITE.contact.hub} · ${SITE.contact.email} · ${SITE.contact.phone}. ${SITE.contact.hours} ${SITE.contact.note}`;
  }

  /**
   * Draw the visitor's latest claim, or the empty state. It moves no focus.
   */
  renderClaim() {
    const claim = this.latestClaim();
    if (claim === null) {
      this.yourClaim.hidden = true;
      this.cancelButton.disabled = true;
      document.querySelector("#stub-empty").hidden = false;
      return;
    }
    // The empty note and the ticket never show together.
    document.querySelector("#stub-empty").hidden = true;
    this.yourClaim.hidden = false;
    this.claimCode.textContent = claim.code;
    this.claimSummary.textContent =
      `${claim.boxes} × ${claim.boxTitle} from ${claim.shopName} for ${claim.name}`;
    this.claimWindow.textContent = claim.status === "cancelled"
      ? `Cancelled. The boxes went back on the board.`
      : `Pickup ${claim.windowText} at ${claim.pickupPoint}. Give the code at the counter.`;
    this.cancelButton.disabled = claim.status === "cancelled";
  }

  /**
   * The visitor's latest claim in this tab, or null.
   *
   * :return: The claim, or null.
   */
  latestClaim() {
    return this.claims.length ? this.claims[this.claims.length - 1] : null;
  }

  /**
   * Read the page's data and state for the assistant: today's date and time, the board
   * with tonight's stock, the visitor's latest claim, the rules and the contact details.
   *
   * :return: The state as plain JSON, with copies rather than live objects.
   */
  getState() {
    const now = App.clockNow().minutes;
    const boxes = [];
    for (const box of BOXES) {
      const shop = findShop(box.shopId);
      const left = this.stock.get(box.id);
      boxes.push({
        id: box.id,
        title: box.title,
        shop: shop.name,
        shopKind: shop.kind,
        pickupPoint: `${shop.name}, ${shop.address}`,
        contents: box.contents,
        serves: box.serves,
        dietary: box.dietary,
        allergens: box.allergens,
        boxesLeft: left,
        window: windowText(box.window),
        windowEnd: box.window.end,
        status: now > App.minutes(box.window.end) ? "window closed" : left === 0 ? "none left" : "available",
      });
    }
    const claim = this.latestClaim();
    return {
      today: App.today(),
      version: this.version,
      boxes: boxes,
      yourClaim: claim === null ? null : JSON.parse(JSON.stringify(claim)),
      rules: {
        boxLimit: `A household can claim up to ${RULES.householdMax} boxes a night; a community kitchen up to ${RULES.communityMax}.`,
        recipients: RULES.recipientTypes,
        collection: "Boxes are collected at the shop inside the pickup window, with the claim code. There is no delivery and no holding for another day.",
      },
      howItWorks: HOW_IT_WORKS,
      policies: POLICIES,
      contact: SITE.contact,
    };
  }

  /**
   * Check a claim of boxes without changing anything. The confirmation dialog calls this
   * too, so it shows exactly what would be claimed.
   *
   * :param details: boxId, boxes (a whole number), name, recipient ("household" or
   *   "community kitchen") and expectedVersion.
   * :return: A refusal, or {ok: true} with what the claim would hold.
   */
  checkClaim(details) {
    const box = findBox(details.boxId);
    if (box === null) {
      return App.refusal(`The board has no box with the id "${details.boxId}".`, "boxId");
    }
    const shop = findShop(box.shopId);
    if (details.expectedVersion !== this.version) {
      return App.refusal("The board has changed since it was read. Read it again and check it with the visitor before claiming.", "expectedVersion");
    }
    const count = details.boxes;
    if (!Number.isInteger(count) || count < 1) {
      return App.refusal("Claim at least one box, as a whole number.", "boxes");
    }
    if (details.recipient !== "household" && details.recipient !== "community kitchen") {
      return App.refusal("Please say whether the claim is for a household or a community kitchen.", "recipient");
    }
    const limit = details.recipient === "household" ? RULES.householdMax : RULES.communityMax;
    if (count > limit) {
      return App.refusal(`A ${details.recipient} can claim up to ${limit} boxes of each kind a night.`, "boxes");
    }
    const name = String(details.name || "").trim();
    if (!name) {
      return App.refusal("Please give the name the box will be held under.", "name");
    }
    if (name.length > 80) {
      return App.refusal("Please keep the name to 80 characters or fewer.", "name");
    }
    const left = this.stock.get(box.id);
    if (left === 0) {
      return App.refusal(`There are no ${box.title} left tonight.`, "boxes");
    }
    if (count > left) {
      return App.refusal(`Only ${left} ${box.title} left tonight.`, "boxes");
    }
    const now = App.clockNow().minutes;
    if (now > App.minutes(box.window.end)) {
      return App.refusal(`The pickup window for ${box.title} ended today at ${box.window.end}.`, "boxId");
    }
    return {
      ok: true,
      boxTitle: box.title,
      shopName: shop.name,
      pickupPoint: `${shop.name}, ${shop.address}`,
      boxes: count,
      name: name,
      recipient: details.recipient,
      windowText: windowText(box.window),
      contents: box.contents,
    };
  }

  /**
   * Claim boxes from a check that passed: put the name on them, take them off tonight's
   * stock and keep the claim in this tab. It leaves the page's form and focus alone.
   *
   * :param details: The same details as checkClaim().
   * :return: {ok: true, claim, version}, or a refusal from checkClaim().
   */
  claim(details) {
    const check = this.checkClaim(details);
    if (!check.ok) {
      return check;
    }
    this.claimCount += 1;
    const claim = {
      code: `SR-${1041 + this.claimCount}`,
      boxId: details.boxId,
      boxTitle: check.boxTitle,
      shopName: check.shopName,
      pickupPoint: check.pickupPoint,
      boxes: check.boxes,
      name: check.name,
      recipient: check.recipient,
      windowText: check.windowText,
      status: "claimed",
      claimedAt: App.today(),
    };
    this.stock.set(details.boxId, this.stock.get(details.boxId) - check.boxes);
    this.version += 1;
    this.claims.push(claim);
    this.renderBoard();
    this.renderClaim();
    return {
      ok: true,
      claim: JSON.parse(JSON.stringify(claim)),
      version: this.version,
    };
  }

  /**
   * Find a claim in this tab by its code, ignoring case, or null.
   *
   * :param code: The claim code the visitor gives.
   * :return: The claim, or null.
   */
  findClaim(code) {
    const wanted = String(code || "").trim().toUpperCase();
    for (const claim of this.claims) {
      if (claim.code.toUpperCase() === wanted) {
        return claim;
      }
    }
    return null;
  }

  /**
   * Check a cancellation without changing anything.
   *
   * :param details: code and the name the claim was made under.
   * :return: A refusal, or {ok: true} with the claim it would cancel.
   */
  checkCancel(details) {
    const claim = this.findClaim(details.code);
    if (claim === null) {
      return App.refusal("No claim with that code was made in this browser tab. A claim made somewhere else can be cancelled at the shop.", "code");
    }
    // The whole name, ignoring case and extra spaces, so a first name or a prefix of a
    // surname does not open someone else's claim.
    const name = String(details.name || "").replace(/\s+/g, " ").trim().toLowerCase();
    if (name === "" || claim.name.replace(/\s+/g, " ").trim().toLowerCase() !== name) {
      return App.refusal("That name does not match the claim. Give the name the boxes were claimed under.", "name");
    }
    if (claim.status === "cancelled") {
      return App.refusal(`Claim ${claim.code} is already cancelled.`, "code");
    }
    return {
      ok: true,
      claim: claim,
      boxTitle: claim.boxTitle,
      boxes: claim.boxes,
      name: claim.name,
      pickupPoint: claim.pickupPoint,
      windowText: claim.windowText,
    };
  }

  /**
   * Cancel a claim from a check that passed: mark it cancelled and put the boxes back on
   * tonight's board.
   *
   * :param details: The same details as checkCancel().
   * :return: {ok: true, claim, version}, or a refusal from checkCancel().
   */
  cancelClaim(details) {
    const check = this.checkCancel(details);
    if (!check.ok) {
      return check;
    }
    check.claim.status = "cancelled";
    this.stock.set(check.claim.boxId, this.stock.get(check.claim.boxId) + check.claim.boxes);
    this.version += 1;
    this.renderBoard();
    this.renderClaim();
    return {
      ok: true,
      claim: JSON.parse(JSON.stringify(check.claim)),
      version: this.version,
    };
  }

  /**
   * Put the form on a box the visitor pressed, and move to the name field so they can
   * finish the claim themselves.
   *
   * :param boxId: The box the visitor pressed.
   */
  pickFromCard(boxId) {
    this.boxField.value = boxId;
    if (this.nameField && this.nameField.focus) {
      this.nameField.focus();
    }
  }

  /**
   * Find the form field a refusal is about.
   *
   * :param field: The refusal's field name.
   * :return: The form field, or null when the refusal is not about one.
   */
  formField(field) {
    if (field === "boxes") {
      return this.quantityField;
    }
    if (field === "name") {
      return this.nameField;
    }
    if (field === "recipient") {
      return this.recipientField;
    }
    return null;
  }

  /**
   * Handle the claim form: claim with the board the visitor sees, or show the site's
   * message on the field it is about.
   *
   * :param event: The submit event.
   */
  onSubmit(event) {
    event.preventDefault();
    // The number field gives text; the site works in whole numbers.
    const quantity = Number(this.quantityField.value);
    const result = this.claim({
      boxId: this.boxField.value,
      boxes: quantity,
      name: this.nameField.value,
      recipient: this.recipientField.value,
      expectedVersion: this.version,
    });
    if (!result.ok) {
      const field = this.formField(result.field);
      if (field !== null) {
        field.setCustomValidity(result.reason);
        this.form.reportValidity();
      }
      this.error.textContent = result.reason;
      this.error.hidden = false;
      return;
    }
    this.error.hidden = true;
    this.error.textContent = "";
    this.nameField.setCustomValidity("");
    this.quantityField.setCustomValidity("");
    this.status.textContent =
      `Claimed: ${result.claim.boxes} × ${result.claim.boxTitle}, code ${result.claim.code}. Pickup ${result.claim.windowText} at ${result.claim.pickupPoint}.`;
    this.quantityField.value = "1";
    this.nameField.value = "";
    if (this.yourClaim && this.yourClaim.focus) {
      this.yourClaim.focus();
    }
  }

  /**
   * Handle the page's own cancel button for the latest claim.
   */
  onCancelClick() {
    const claim = this.latestClaim();
    if (claim === null) {
      return;
    }
    const result = this.cancelClaim({
      code: claim.code,
      name: claim.name,
    });
    if (!result.ok) {
      this.error.textContent = result.reason;
      this.error.hidden = false;
      return;
    }
    this.error.hidden = true;
    this.error.textContent = "";
    this.status.textContent = `Claim ${result.claim.code} cancelled. The boxes are back on the board.`;
  }

  /**
   * Clear a field's message as soon as the visitor edits it.
   *
   * :param event: The input event.
   */
  clearMessage(event) {
    event.target.setCustomValidity("");
    this.error.hidden = true;
    this.error.textContent = "";
  }
}

// Start only on the site's page. The action bridge (bridge/bridge-actions.js) imports the
// board data, not this file, because its hidden frame has none of the page's elements.
if (typeof document !== "undefined" && document.querySelector("#board")) {
  App.page = new App();
  App.page.start();
}
