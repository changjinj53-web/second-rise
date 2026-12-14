// Second Rise's published board: the shops, tonight's boxes, the rules and the contact
// details. This module holds data only, so the page, the site's actions and the action
// bridge (which runs on a frame with no page) all read the same facts.
//
// The shops, boxes and stock below are sample data for this demonstration site. The page
// keeps tonight's live stock in memory; nothing is ordered and no payment is taken.

export const SITE = {
  name: "Second Rise",
  town: "Riverbend",
  tagline: "Riverbend's end-of-day food rescue",
  contact: {
    email: "hello@secondrise.example",
    phone: "(555) 010-8842",
    hub: "The Old Dairy, 2 Quay Street, Riverbend",
    hours: "The board is published at 16:00. Each box is collected inside its own window.",
    note: "This is a demonstration site. The shops and boxes are examples, and no food is collected or paid for.",
  },
};

export const SHOPS = [
  {
    id: "fable-crumb",
    name: "Fable & Crumb Bakery",
    kind: "Bakery",
    address: "14 Mill Lane",
  },
  {
    id: "green-ledge",
    name: "Green Ledge Grocers",
    kind: "Greengrocer",
    address: "3 Market Row",
  },
  {
    id: "cedar-salt",
    name: "Cedar & Salt Café",
    kind: "Café",
    address: "8 Quay Street",
  },
];

// boxes is tonight's opening stock, before any claim.
export const BOXES = [
  {
    id: "sourdough",
    shopId: "fable-crumb",
    title: "Baker's end-of-day box",
    contents: "2 sourdough loaves and 4 pastries from today's bake",
    serves: "About 4 people",
    allergens: "Wheat, milk, eggs",
    dietary: ["Vegetarian"],
    boxes: 6,
    window: { start: "17:30", end: "19:00" },
  },
  {
    id: "rye-rolls",
    shopId: "fable-crumb",
    title: "Seeded rye and rolls",
    contents: "3 seeded rye loaves and a bag of dinner rolls",
    serves: "About 6 people",
    allergens: "Wheat, sesame",
    dietary: ["Vegan"],
    boxes: 3,
    window: { start: "17:30", end: "19:00" },
  },
  {
    id: "gluten-free",
    shopId: "fable-crumb",
    title: "Gluten-free loaves",
    contents: "2 gluten-free sourdough loaves, baked in a separate area",
    serves: "About 4 people",
    allergens: "Made in a kitchen that also handles wheat, milk and eggs",
    dietary: ["Gluten-free", "Vegetarian"],
    boxes: 2,
    window: { start: "17:30", end: "19:00" },
  },
  {
    id: "veg-crate",
    shopId: "green-ledge",
    title: "Mixed vegetable crate",
    contents: "6–8 kg of seasonal vegetables: roots, greens and whatever did not sell today",
    serves: "About 8 people",
    allergens: "None declared",
    dietary: ["Vegan", "Gluten-free"],
    boxes: 4,
    window: { start: "18:00", end: "19:30" },
  },
  {
    id: "tomato-flat",
    shopId: "green-ledge",
    title: "Ripe tomato flat",
    contents: "4 kg of ripe tomatoes, best used today or tomorrow",
    serves: "About 10 people",
    allergens: "None declared",
    dietary: ["Vegan", "Gluten-free"],
    boxes: 2,
    window: { start: "18:00", end: "19:30" },
  },
  {
    id: "cafe-supper",
    shopId: "cedar-salt",
    title: "Café supper for two",
    contents: "2 boxed soups and 2 sandwiches made this afternoon",
    serves: "2 people",
    allergens: "Wheat, milk, celery",
    dietary: ["Vegetarian"],
    boxes: 3,
    window: { start: "16:30", end: "17:30" },
  },
];

// The rules the site's own functions enforce, and the board shows.
export const RULES = {
  householdMax: 2,
  communityMax: 10,
  recipientTypes: ["household", "community kitchen"],
};

export const HOW_IT_WORKS = [
  {
    step: "1",
    title: "Pick what suits you",
    text: "Each box says what is in it, who it serves and what it may contain. Allergen labels come from the shop that made the food.",
  },
  {
    step: "2",
    title: "Claim it before the window closes",
    text: "Your name goes on the box and you get a claim code. Households can claim up to 2 boxes a night; community kitchens up to 10.",
  },
  {
    step: "3",
    title: "Collect it in the window",
    text: "Bring your own bag and give the claim code at the shop. Boxes not collected by the end of the window go back on the board.",
  },
];

export const POLICIES = [
  {
    title: "Free, with no catch",
    text: "There is no charge, no card and no sign-up. Nobody is asked to prove anything to collect a box.",
  },
  {
    title: "First come, first served",
    text: "Stock is what each shop has left. A claim holds the boxes for that evening's window only.",
  },
  {
    title: "Contents and allergens vary",
    text: "Boxes are surplus from the day's trade, so the exact contents change. Shops label what they used, but their kitchens handle other ingredients too; we cannot promise a trace-free box.",
  },
  {
    title: "No delivery or holding",
    text: "Boxes are collected from the shop inside the window. There is no delivery, no courier and no keeping a box for another day.",
  },
  {
    title: "Data we keep",
    text: "This demonstration site keeps your claim in your own browser tab only. Nothing is sent to a shop, and closing the tab clears it.",
  },
];

/**
 * Find a shop by id.
 *
 * :param id: The shop id.
 * :return: The shop, or null.
 */
export function findShop(id) {
  for (const shop of SHOPS) {
    if (shop.id === id) {
      return shop;
    }
  }
  return null;
}

/**
 * Find a box by id.
 *
 * :param id: The box id.
 * :return: The box, or null.
 */
export function findBox(id) {
  for (const box of BOXES) {
    if (box.id === id) {
      return box;
    }
  }
  return null;
}

/**
 * The ids of every box on the published board, in board order.
 *
 * :return: The box ids.
 */
export function boxIds() {
  const ids = [];
  for (const box of BOXES) {
    ids.push(box.id);
  }
  return ids;
}

/**
 * Format a pickup window, such as "17:30–19:00".
 *
 * :param window: The box's window with start and end times.
 * :return: The window as the page shows it.
 */
export function windowText(window) {
  return `${window.start}–${window.end}`;
}
