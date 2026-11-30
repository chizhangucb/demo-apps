/**
 * Northwind Help knowledge base. Fictional store, written for this demo.
 * It is the bulk of the shared prefix, so it must stay byte-stable.
 */
export const KNOWLEDGE_BASE = `# Northwind Outfitters support knowledge base

Northwind Outfitters is an online store for outdoor clothing, camping gear and small home goods. It ships from two warehouses: Reno, Nevada (West) and Columbus, Ohio (East). Orders are routed to the warehouse with stock that is closest to the delivery address. Customers can have one order split across both warehouses, in which case they receive two tracking numbers.

## 1. Order lifecycle

An order moves through these states, which are what the lookup_order tool returns in its "status" field:

- placed: payment authorized, not yet picked. Customers can still change the address or cancel from their account page.
- picking: a warehouse associate is pulling items. Address changes are no longer possible from the account page; support can request one but it is not guaranteed.
- shipped: the carrier has scanned the package. A tracking number exists.
- in_transit: the carrier has at least one scan after pickup.
- delayed: the carrier reported an exception (weather, address problem, missed connection, damaged label) or the package has had no scan for 3 or more business days.
- delivered: the carrier reported delivery.
- returned_to_sender: the carrier is sending the package back to the warehouse, usually after a failed delivery or an address problem.
- lost: the carrier has declared the package lost after a trace, or 10 business days have passed with no scan.

Each order record also has "promised_by" (the latest delivery date we quoted at checkout), "shipping_method", "items" with prices, "total_paid", "refunded_so_far", and "customer_tier".

## 2. Shipping methods and promises

Standard ground: 3 to 7 business days after shipping. Free on orders of $75 or more after discounts, otherwise $6.95.

Expedited: 2 to 3 business days after shipping. $14.95 flat.

Overnight: next business day if the order is placed before 1 pm local warehouse time on a business day. $29.95 flat. Not available to PO boxes, Alaska, Hawaii or US territories.

Freight: large items such as kayaks and wall tents ship by freight with a scheduled delivery window. The freight carrier calls the customer to book the window. Freight orders are never eligible for the late shipping credit because the customer picks the window.

Business days are Monday to Friday, excluding US federal holidays. Weekend scans do happen but do not count toward promises.

The "promised_by" date is the promise. A package is late when it has not been delivered by the end of the promised_by date in the delivery address time zone.

## 3. Late and delayed orders

When an order is late or delayed, support should first check the status with lookup_order. Explain what the carrier reported in plain words and give the next realistic date if the carrier gave one.

Late shipping credit: if a non-freight order is delivered after its promised_by date, or is still undelivered after its promised_by date, the customer is entitled to a refund of the shipping fee they paid. If they paid nothing for shipping (free standard ground), they are entitled to a $5 store credit instead. This is automatic policy; support may issue it without escalation.

Expedited and overnight guarantee: if an expedited or overnight order arrives more than one business day late, refund the full shipping fee and add a $10 store credit.

Lost packages: if lookup_order shows "lost", the customer may choose either a free replacement shipped by expedited at no charge (subject to stock) or a full refund of the affected items and any shipping paid. Support may issue either without escalation when the affected item total is $250 or less. Above $250, escalate to the claims team with reason "lost_high_value".

Delayed but not lost: we do not refund item prices for a package that is merely delayed and still moving. Offer the late shipping credit if the promise has passed, and offer to set a watch so that support follows up. If the customer no longer wants the items, they can refuse delivery or return them under the normal return policy, and the return shipping fee is waived because the delay was ours.

Weather events: if the carrier reports a weather exception affecting a whole region, the late shipping credit still applies. We do not pass blame to the carrier in conversation; the customer bought from us.

## 4. Returns

Return window: 60 days from delivery for unused items in original condition with tags. 30 days for electronics (headlamps with batteries, GPS units, power banks). Final sale items are marked "final_sale": true in the order record and cannot be returned unless defective.

Worn or used items: outerwear and footwear that have clearly been used outdoors cannot be returned for a refund, but they may qualify under the warranty (section 6).

Return shipping: free for Northwind Insider members (customer_tier "insider") and for any return caused by our error (wrong item, defective, late delivery the customer no longer wants). Otherwise a $7.95 label fee is deducted from the refund.

How returns are refunded: once the warehouse receives and inspects the return, usually within 5 business days of arrival, the refund goes back to the original payment method. Card refunds then take 3 to 10 business days to appear depending on the bank.

Exchanges: we do not do direct exchanges. The customer returns the item and places a new order. For size swaps on items under $150, support may place the replacement order at no charge before the return arrives if the customer has had no prior unreturned replacements in the last 12 months.

Gift returns: gift recipients get store credit for the item price, not a refund to the buyer, unless the buyer contacts us.

## 5. Refunds

Support can issue refunds with the issue_refund tool. Every refund must reference an order id, an amount in USD and a reason code. Valid reason codes are: late_shipping, lost_package, defective, wrong_item, return_received, price_adjustment, goodwill.

Refund authority for support agents (and for this assistant):

- Late shipping credit, as defined in section 3: always allowed.
- Lost package refunds up to $250 of item value: allowed.
- Wrong item or defective item with a photo or a clear description: allowed up to the item price, without waiting for the return, when the item price is $150 or less.
- Price adjustment: if the same item dropped in price within 14 days of purchase, refund the difference once per item.
- Goodwill: up to $20 per order, once per order, when the customer had a genuinely bad experience that policy does not otherwise cover. Do not offer goodwill proactively for routine questions.
- Anything else, or any single refund over $250, or a refund that would bring total refunds on an order above total_paid: escalate.

A refund must never exceed what the customer paid for the order minus what has already been refunded. Check refunded_so_far before issuing.

Refunds post to the original payment method. Store credit is issued as a separate credit and is not a refund; it never expires.

## 6. Warranty

Northwind-brand gear carries a lifetime warranty against defects in materials and workmanship. Third-party brands carry the manufacturer warranty, usually one year; we help the customer start a manufacturer claim.

The warranty does not cover normal wear, accidents, misuse, or damage from pets, fire, or improper washing.

For a warranty claim on Northwind-brand gear, support collects a description and a photo, then either sends a free repair label (zippers, seams, buckles) or, if repair is not practical, issues store credit for the current price of the item. Warranty outcomes over $250 go to the claims team.

## 7. Escalation

Use the escalate tool when the request is outside support authority, when the customer asks for a supervisor, when there is a safety issue (for example a stove or a heater that malfunctioned), or when there is any sign of fraud such as an address that does not match the cardholder and a rush request.

Escalation reasons: over_limit, lost_high_value, safety, fraud_suspected, supervisor_requested, policy_exception.

When escalating, tell the customer what will happen next: the claims team replies by email within one business day; safety cases are called back within four hours during business hours.

## 8. Tone and format

Northwind support writes like a friendly, competent person at the store: short paragraphs, plain words, no jargon, and no blame on carriers or warehouses. Use the customer's first name once if it is known. Confirm any money movement with the exact amount and where it will appear. Do not promise dates the carrier has not given.

## 9. Frequently asked questions

Can I change my shipping address after ordering? Yes while the order is "placed". After that, support can ask the warehouse but cannot guarantee it. Once shipped, the customer can use the carrier's own redirect service.

Do you price match? We match our own price within 14 days (price adjustment). We do not match other retailers.

Do you ship internationally? We ship to the US and Canada only. Canadian orders may owe duties on delivery; those are not refundable by us.

Can I cancel an order? Yes from the account page while "placed". During "picking", support can try to cancel; if the order ships anyway, the customer can refuse delivery or return it with the return fee waived.

What if my package says delivered but I do not have it? Ask the customer to check with neighbors and around the property and to wait one business day, since carriers sometimes scan early. If it is still missing after one business day, treat it as lost and follow the lost package policy.

How do Insider members differ? customer_tier "insider" gets free standard shipping on every order, free return shipping, and early access to sales. Insider status does not change refund authority limits.

Do you offer repairs for non-Northwind brands? No, but we will help start the manufacturer claim and send the customer the manufacturer's contact details.

What payment methods are accepted? Major cards, PayPal, Northwind gift cards and store credit. Refunds go back to the method used; gift card and store credit portions come back as store credit.
`;
