// Registers Second Rise's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Each action wraps a method on App.page, the page object script.js exports, so the
// assistant and the page's own form share one set of rules. This module imports
// script.js by the same URL index.html loads it from, so both use the same page state.
import { App } from "./script.js";
import { boxIds } from "./board-data.js";

/**
 * Describes the rescue board's operations as actions the agents can call.
 *
 * The runtime checks arguments against inputSchema before execute runs, and asks the
 * visitor to confirm "irreversible" actions first. Operations refuse bad input by
 * returning {ok: false, reason, field} and change nothing then.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readBoardAction());
    actions.register(SiteActions.claimBoxesAction());
    actions.register(SiteActions.cancelClaimAction());
  }

  /**
   * Describe the read action that returns tonight's board and the visitor's claim.
   *
   * :return: The action definition.
   */
  static readBoardAction() {
    return {
      name: "get_rescue_board",
      description: "Read tonight's rescue board: today's date and time, every box with its shop, contents, servings, dietary labels, allergens, boxes left, pickup window and status, the visitor's latest claim in this tab, the claim rules and the contact details. Call it before answering about what is available, before claiming anything, and again in each turn that needs it: the visitor can also use the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.readBoard,
    };
  }

  /**
   * Return a fresh copy of the board state.
   *
   * :return: The page state as plain JSON data.
   */
  static readBoard() {
    return App.page.getState();
  }

  /**
   * Describe the irreversible claim the visitor must confirm.
   *
   * :return: The action definition.
   */
  static claimBoxesAction() {
    return {
      name: "claim_boxes",
      description: "Put the visitor's name on boxes from tonight's board and take them off the stock. First ask for the name the boxes are held under and whether the claim is for a household or a community kitchen; ask for a number only if they did not say one, and one box if they did not. In the turn you call it, first call website_get_rescue_board and wait for its result: this needs its current version, and results from earlier turns are not kept. Check the box's status is available and that its boxesLeft covers the number. The browser asks the visitor to confirm. The site refuses a stale expectedVersion, a closed window and a number over the stock or the limit. Returns the claim with its code. No payment is taken, nothing is sent to a shop, and the claim lives in this tab only.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["boxId", "boxes", "name", "recipient", "expectedVersion"],
        properties: {
          boxId: {
            type: "string",
            enum: boxIds(),
            description: "A box id from website_get_rescue_board.",
          },
          boxes: {
            type: "integer",
            minimum: 1,
            maximum: 10,
            description: "How many boxes of that kind to claim.",
          },
          name: {
            type: "string",
            minLength: 1,
            maxLength: 80,
            description: "The name the visitor gave for the claim, such as theirs or their kitchen's.",
          },
          recipient: {
            type: "string",
            enum: ["household", "community kitchen"],
            description: "Who the boxes are for, as the visitor said. A household may claim up to 2 boxes of a kind, a community kitchen up to 10.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 0,
            description: "The latest board version in this turn: from website_get_rescue_board, or from a claim or cancellation made after that read.",
          },
        },
      },
      execute: SiteActions.claimBoxes,
    };
  }

  /**
   * Claim through the same operation the page's own form uses.
   *
   * :param args: The validated, visitor-confirmed arguments.
   * :return: The claim, or {ok: false, reason} when the site refuses it.
   * :raises Error: Only on an unexpected failure; the runtime then reports "unknown".
   */
  static claimBoxes(args) {
    return App.page.claim(args);
  }

  /**
   * Describe the irreversible cancellation the visitor must confirm.
   *
   * :return: The action definition.
   */
  static cancelClaimAction() {
    return {
      name: "cancel_claim",
      description: "Cancel a claim made earlier in this browser tab, putting its boxes back on tonight's board. Ask for the claim code and the name it was made under. The browser asks the visitor to confirm. The site refuses a code it does not know in this tab, a name that does not match, and a claim already cancelled. Returns the cancelled claim.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["code", "name"],
        properties: {
          code: {
            type: "string",
            minLength: 1,
            maxLength: 20,
            description: "The claim code, such as SR-1042, from the claim or website_get_rescue_board.",
          },
          name: {
            type: "string",
            minLength: 1,
            maxLength: 80,
            description: "The name the claim was made under, as the visitor gives it.",
          },
        },
      },
      execute: SiteActions.cancelClaim,
    };
  }

  /**
   * Cancel through the same operation the page's own button uses.
   *
   * :param args: The validated, visitor-confirmed arguments.
   * :return: The cancelled claim, or {ok: false, reason} when the site refuses it.
   * :raises Error: Only on an unexpected failure; the runtime then reports "unknown".
   */
  static cancelClaim(args) {
    return App.page.cancelClaim(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
