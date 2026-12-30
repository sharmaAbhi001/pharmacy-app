import { Batch } from "./batch";
import { LedgerEntry } from "./ledger-entry";
import { LoginAttempt } from "./login-attempt";
import { Medicine } from "./medicine";
import { Party } from "./party";
import { Pharmacist } from "./pharmacist";
import { Pharmacy } from "./pharmacy";
import { Purchase } from "./purchase";
import { Sale } from "./sale";
import { SaleReturn } from "./sale-return";
import { Session } from "./session";
import { SiteImage } from "./site-image";
import { StockCheck } from "./stock-check";
import { StockMovement } from "./stock-movement";
import { User } from "./user";

const ALL = [
  Pharmacy, Pharmacist, User, Session, LoginAttempt, Medicine, Batch, StockMovement,
  StockCheck, Party, LedgerEntry, Purchase, Sale, SaleReturn, SiteImage,
];

// Creates collections and indexes. Safe to run again.
export async function prepareDatabase() {
  for (const model of ALL) {
    await model.createCollection();
    await model.createIndexes();
  }
}
