// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls Second Rise, the bridge loads this module in a hidden frame on this site's
// origin, which has no page: it reads the published board data and nothing from a
// visitor's tab.
import { SITE, SHOPS, BOXES, RULES, HOW_IT_WORKS, POLICIES, findShop, windowText } from "../board-data.js";

/**
 * Shares tonight's published board with the agent sites that call this network.
 *
 * Only facts the public page shows are returned. Live stock and claims belong to one
 * visitor's tab, so a caller reads the opening counts and is told to send the visitor to
 * this page to claim.
 */
class BridgeActions {
  /**
   * Every site on the web: the read returns only what the public page shows.
   */
  static CALLERS = ["*"];

  /**
   * Register the shared read.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(BridgeActions.readBoardAction());
  }

  /**
   * Describe the shared read of the published board.
   *
   * :return: The action definition.
   */
  static readBoardAction() {
    return {
      // The page's own action has the same name and input, so the network's instructions
      // fit both.
      name: "get_rescue_board",
      description: "Read tonight's published rescue board: every box with its shop, contents, servings, dietary labels, allergens, opening number of boxes, pickup window and address, the claim rules, the contact details and today's date and time. Changes nothing. Call it before answering about what is offered. It returns the published board, not a visitor's live stock: claims are made on the site's own page.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.CALLERS,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readBoard,
    };
  }

  /**
   * Read the published board as a fresh page would see it at the start of the evening.
   *
   * :return: The board data, and a note that live stock stays on the page.
   */
  static readBoard() {
    const now = new Date();
    const boxes = [];
    for (const box of BOXES) {
      const shop = findShop(box.shopId);
      const closed = now.getHours() * 60 + now.getMinutes() > BridgeActions.minutes(box.window.end);
      boxes.push({
        id: box.id,
        title: box.title,
        shop: shop.name,
        pickupPoint: `${shop.name}, ${shop.address}`,
        contents: box.contents,
        serves: box.serves,
        dietary: box.dietary,
        allergens: box.allergens,
        openingBoxes: box.boxes,
        window: windowText(box.window),
        windowEnd: box.window.end,
        status: closed ? "window closed" : "published",
      });
    }
    return {
      today: {
        date: BridgeActions.date(now),
        time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`,
      },
      boxes: boxes,
      stockNote: "These are tonight's opening numbers from the published board. Live stock and claims belong to the visitor's own tab on this site, so send the visitor to the page to claim.",
      rules: {
        boxLimit: `A household can claim up to ${RULES.householdMax} boxes a kind a night; a community kitchen up to ${RULES.communityMax}.`,
        recipients: RULES.recipientTypes,
        collection: "Boxes are collected at the shop inside the pickup window, with the claim code. There is no delivery and no holding for another day.",
      },
      howItWorks: HOW_IT_WORKS,
      policies: POLICIES,
      contact: SITE.contact,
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
   * Format a date as YYYY-MM-DD.
   *
   * :param date: The date.
   * :return: The date as the page's read action gives it.
   */
  static date(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
