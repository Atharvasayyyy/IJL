/**
 * Moving an order through its stages (issue → receive → … → deliver) and other changes.
 * Every change adds a history line and increases `rev`.
 */
import { work } from "../../shared/time.ts";
import type { Order } from "./order.create.ts";
import { moveInput } from "./order.schema.ts";

/** Current stage name: a process label, "Delivery" or "Delivered". */
export function stage(o: Order) {
  return o.delivered ? "Delivered" : (o.steps[o.index]?.label ?? "Delivery");
}

/** Applies one operation to the order (changes `o` in place). Throws if not allowed now. */
export function change(o: Order, body: unknown, actor: string, at: string) {
  const { op, reason, artisan, to, due, weight } = moveInput.parse(body);
  const v = o.visits.at(-1)!;
  const guard = (condition: unknown, message = "Refresh and check the current stage") => {
    if (!condition) throw Error(message);
  };
  guard(!o.delivered && at >= o.history.at(-1)!.at);
  guard(!o.hold || ["resume", "note", "promise"].includes(op), "Resume this job first");
  let detail = reason;

  // Close the current stage visit.
  const close = () => {
    v.exit = at;
    v.outBy = actor;
    v.bench = work(v.entered, at, o.calendar);
    if (weight) v.gramsOut = weight;
    if (reason) v.reason = reason;
  };

  switch (op) {
    case "note":
      guard(reason, "Add a note");
      break;
    case "hold":
      guard(reason, "Add a block reason");
      o.hold = reason;
      break;
    case "resume":
      guard(o.hold);
      detail = o.hold;
      o.hold = "";
      break;
    case "promise":
      guard(reason && due && due >= at, "Enter a future promise and a reason");
      detail = o.due + " → " + due + " · " + reason;
      o.due = due!;
      break;
    case "assign":
      guard(!o.sent && artisan);
      v.artisan = artisan;
      detail = artisan;
      break;
    case "issue":
    case "rework":
      guard(!o.sent);
      if (op === "rework")
        guard(
          reason && to !== undefined && to <= o.index && to < o.steps.length,
          "Select a previous process and give the reason",
        );
      else guard(o.index < o.steps.length);
      close();
      o.index = op === "issue" ? o.index + 1 : to!;
      o.sent = at;
      detail = v.label + " → " + stage(o) + (reason ? " · " + reason : "");
      break;
    case "receive": {
      guard(o.sent);
      const s = o.steps[o.index];
      o.visits.push({
        id: s?.id ?? "delivery",
        label: stage(o),
        mins: s?.mins ?? 0,
        entered: at,
        by: actor,
        artisan,
        wait: work(o.sent, at, o.calendar),
        receivedFrom: o.sent,
        ...(weight ? { gramsIn: weight } : {}),
      });
      o.sent = "";
      detail = [stage(o), artisan, reason].filter(Boolean).join(" · ");
      break;
    }
    case "deliver":
      guard(!o.sent && o.index === o.steps.length && reason, "Receive at delivery and record collection proof");
      close();
      o.delivered = at;
      o.proof = reason;
      break;
  }
  o.history.push({ at, action: op, actor, detail });
  o.rev++;
}
