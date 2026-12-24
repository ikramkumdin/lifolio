import * as db from "./db";
import type { EventType, Item } from "./types";
import { DONE, today } from "./types";

// Save an item and write the right line in the activity log.
export async function saveItem(next: Item, prev?: Item) {
  if (!prev) {
    await db.putItem(next);
    await db.logEvent({ itemId: next.id, type: "created", text: `${next.kind === "wish" ? "Added to wishlist" : "Started"}: ${next.title}` });
    return;
  }
  if (next.status !== prev.status) {
    if (DONE.has(next.status) && !DONE.has(prev.status)) {
      next.completedDate = next.completedDate || today();
      next.progress = 100;
      await db.putItem(next);
      await db.logEvent({ itemId: next.id, type: "completed", text: `${next.status}: ${next.title}` });
      return;
    }
    await db.putItem(next);
    await db.logEvent({ itemId: next.id, type: "status", text: `${next.title}: ${next.status}` });
    return;
  }
  await db.putItem(next);
}

export async function logFor(item: Item, type: EventType, text: string) {
  await db.logEvent({ itemId: item.id, type, text });
}
