export const store = `Hi, we are a small clothing brand looking to launch
an online store.

We need customers to browse products, select sizes
and colours, add items to their cart and place orders.

We want online payments and delivery tracking.
Customers should be able to order without creating
an account.

We don't need a mobile application.

Our budget is ₹45,000 and we want everything ready
by next month.

We might introduce international shipping later.
Currently, we only deliver within India.

We already have a logo but haven't prepared the
product photographs yet.`

export const storeFacts = [
  ["launch an online store", "work"],
  ["browse products", "work"],
  ["select sizes and colours", "work"],
  ["add items to their cart", "work"],
  ["place orders", "work"],
  ["online payments", "work"],
  ["delivery tracking", "work"],
  ["order without creating an account", "work"],
  ["We don't need a mobile application", "exclusion"],
  ["Our budget is ₹45,000", "constraint"],
  ["by next month", "constraint"],
  ["We might introduce international shipping later", "future"],
  ["Currently, we only deliver within India", "constraint"],
  ["We already have a logo", "asset"],
  ["haven't prepared the product photographs yet", "dependency"],
] as const
