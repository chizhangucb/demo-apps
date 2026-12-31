import type { Task } from "@/lib/types";

/** Six small diffs, each with one seeded bug. Written for this demo. */
export const REVIEW_TASKS: Task[] = [
  {
    id: "bounds",
    title: "Last item skipped",
    code: `function lastN(items, n) {
  const out = [];
  for (let i = items.length - n; i < items.length - 1; i++) out.push(items[i]);
  return out;
}`,
    bug: "The loop stops at items.length - 1, so the final item is never returned (off-by-one).",
  },
  {
    id: "null",
    title: "Missing user",
    code: `async function greet(id) {
  const user = await db.users.find(id);
  return "Hello, " + user.name.trim();
}`,
    bug: "find may return null for an unknown id, so user.name throws a TypeError. Needs a null check.",
  },
  {
    id: "sqli",
    title: "Query built from input",
    code: `app.get("/search", (req, res) => {
  const sql = "SELECT * FROM orders WHERE customer = '" + req.query.name + "'";
  db.query(sql, (err, rows) => res.json(rows));
});`,
    bug: "SQL injection: user input is concatenated into the query. Use a parameterised query.",
  },
  {
    id: "await",
    title: "Save not awaited",
    code: `async function checkout(cart) {
  cart.status = "paid";
  cart.save();
  await sendReceipt(cart.email);
  return cart.id;
}`,
    bug: "cart.save() returns a promise that is not awaited, so a failed save is lost and the receipt can go out for an unsaved cart.",
  },
  {
    id: "leak",
    title: "File never closed",
    code: `def read_config(path):
    f = open(path)
    data = json.load(f)
    if "version" not in data:
        raise ValueError("no version")
    f.close()
    return data`,
    bug: "The file handle leaks when the ValueError (or json.load) raises. Use a with block.",
  },
  {
    id: "race",
    title: "Shared counter",
    code: `let issued = 0;
app.post("/ticket", async (req, res) => {
  const n = issued;
  await audit.log("ticket", n);
  issued = n + 1;
  res.json({ ticket: n });
});`,
    bug: "Race: two requests can read the same n before either writes, so duplicate ticket numbers. Needs an atomic increment or a lock.",
  },
];
