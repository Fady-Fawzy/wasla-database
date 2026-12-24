# Automatic material movement

The system works out which materials should move between warehouses and projects. A Super Admin or Material Admin only approves or rejects.

| Situation | What the system suggests |
| --- | --- |
| A project requests a material that a warehouse holds | Warehouse → Project |
| A closed project still holds a material that an active project needs | Project → Project |
| A closed project holds a material nobody needs | Project → Warehouse |

One request can be served by several sources, closed projects and warehouses together, in a single suggestion.

## Suggestions are calculated, decisions are stored

A suggestion is never saved. Each time the list is opened, it is calculated from open requests, warehouse stock, the stock left on closed projects and the transfers already recorded.

- **Approve** records one `Approved` transfer per source, with the administrator who approved it. Stock moves later, when the transfer is marked `Completed`.
- **Reject** records `Rejected` transfers, so the same movement is not suggested again.

This needs no extra table or column: the design uses the existing transfer tables.

## Rules

**Who is served first:** request priority (Urgent, High, Normal, Low), then the needed-by date, then the request date, then the request number.

**Where the material comes from:**

1. Surplus on closed projects, so it does not travel back through a warehouse.
2. Warehouse stock. One warehouse that covers the whole line is preferred, otherwise the line is split, starting with the warehouse that has the most.
3. Whatever is left is shown as a shortage.

**Where surplus goes back to:** the warehouse that last supplied that material to the project, or the lowest warehouse number.

**Terms:**

| Term | Meaning |
| --- | --- |
| Available in a warehouse | Quantity in stock, minus transfers recorded but not completed |
| Surplus on a closed project | Allocated, minus consumed, minus transfers recorded but not completed |
| Covered | Requested quantity that has an approved or completed transfer |
| Delivered | Requested quantity that has a completed transfer |

A request becomes `Approved` when every line is covered and `Fulfilled` when every line is delivered.

## Difficult cases

| Case | What happens |
| --- | --- |
| Two administrators approve overlapping suggestions | Each material code is locked and the suggestion is calculated again, so one succeeds and the other gets `409` |
| Stock changes between approval and completion | Completion returns `409 INSUFFICIENT_STOCK` and nothing moves |
| The destination project closes or goes on hold | `409 TRANSFER_DESTINATION_INACTIVE` |
| A closed project is reopened | Its surplus suggestions disappear, because it is no longer closed |

## Accepted limits

- A transfer does not say whether it was suggested or entered by hand.
- The link from a transfer to the request it serves is calculated (first in, first out), not stored.
- The reason for a rejection is not stored.
- A suggestion reserves nothing until it is approved.

The code is in [backend/src/modules/material-movement](../../backend/src/modules/material-movement), with notes on each file.
