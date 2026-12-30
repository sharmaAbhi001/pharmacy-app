# Pharmacy app

Website, stock and billing for one medical store. Built with Next.js 16, TypeScript, Tailwind CSS and MongoDB (Mongoose).

- **Website** in English and Hindi: medicine search, licence, pharmacist, contact, QR poster
- **Stock**: medicines, batches, expiry, import from Excel, CSV or PDF, purchases, adjustments
- **Billing**: barcode or name search, loose tablets, GST, discounts, returns, pay later
- **Reports**: gross profit, GST summary, prescription register, files for the accountant

## Start

You need Node.js 22 or newer and a MongoDB Atlas cluster (the free one is enough to try it).

1. In Atlas, create a database user, and allow your IP address under Network Access.
2. Copy `.env.example` to `.env` and fill it in. Keep `/pharmacy` in the connection string: that is the database name.
3. Run:

```bash
npm install
npm run setup    # creates the indexes, the shop and the owner login
npm run dev
```

Open http://localhost:3000/admin. If you already used Phase 1, keep your `.env` and run `npm run setup` once more. Your login stays the same.

First steps in the app: Shop and licence, then Pharmacists, then Add stock, or import the full stock list from a file (link at the bottom of Add stock).

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Starts the app for development |
| `npm run build`, then `npm start` | Builds and runs the production version |
| `npm test` | Runs the tests on a temporary local MongoDB. The first run downloads MongoDB |
| `npm run typecheck`, `npm run lint` | Checks types and code style |
| `npm run setup` | Creates indexes, and the shop and owner if there are none. Safe to run again |
| `npm run reset-password` | Sets a new password for someone who forgot it |
| `npm run backup` | Saves the whole database in `backups/` |
| `npm run restore -- backups/FOLDER` | Loads a backup into a new, empty database |

## Folders

| Folder | What goes in it |
|---|---|
| `src/app/(site)` | The public website. `hi` has the Hindi pages |
| `src/app/admin` | Admin pages, forms and server actions. No business rules here |
| `src/server` | Business rules and database code. Pages and actions call this |
| `src/server/db/models` | One file for each MongoDB collection |
| `src/lib` | Money, dates, bill calculation and text that the browser and the server share |
| `tests` | Tests for the rules in `src/server` and `src/lib` |

## How the important parts work

- **Money** is a whole number of paise. **Quantity** is a whole number of single units, such as tablets. Only `src/lib/money.ts` changes rupees to paise.
- **Stock lives on a batch**, because two batches of one medicine can have a different MRP and expiry.
- **A bill is one transaction** (`src/server/billing/service.ts`). The stock is checked and reduced in one step, so two counters cannot sell the same last strip. If anything fails, nothing is saved.
- **Every bill has a key** made in the browser. If the connection drops and Save is pressed again, the same bill comes back and not a second one.
- **History is only added to, never edited.** `StockMovement` explains every batch quantity, and `LedgerEntry` explains every balance. The tests check that they always match.
- **A bill copies names, prices and GST**, so an old bill does not change when a medicine does.

## Rules to keep

- Every admin page and every server action calls `requireUser()` first. `src/proxy.ts` and the menu are only for convenience, not security.
- Every query for shop data includes `pharmacyId` from the signed-in user, never from the form.
- Change stock only together with `recordMovements`, and a balance only through `addToBalance`, inside a transaction.
- Admin pages put their content in `PageBody`. Actions that change shop data use `runAction`, which also refreshes the website.
- Never commit `.env` or `backups/`.

## Who can do what

Staff can make bills and returns, take customer payments, enter purchases and edit medicines. Only the owner can import or adjust stock, pay suppliers, cancel a purchase, see reports, and change the shop, pharmacists, staff and website settings.

## Before you go live

- Set `SETUP_CODE` (8 or more characters that only you know), deploy, and open `/admin/setup` to create the owner login. Delete `SETUP_CODE` afterwards. Or run `npm run setup` once from a computer.
- Set `MONGODB_URI` in your hosting settings **before the build**. The build reads the shop from the database.
- Set `SITE_URL` before the build too. On Vercel you can leave it out: the app uses the production address. If you add your own domain, deploy once more.
- Use HTTPS. The login cookie is sent only over HTTPS in production.
- Your host must set the `x-forwarded-for` header itself, as Vercel does. The login limit depends on it.
- Take a backup every day, and try a restore once into an empty database. The free Atlas cluster has no backups of its own.
- Print the poster after `SITE_URL` has the real address.

## Not included

- Billing without internet
- Purchases or sales from another state (IGST), and filing GST returns
- More than one shop on one website. The data is already separated by shop, but the website always shows the first one
- Online orders and payments

## One app for many shops

Nothing in the code names a shop. The name, logo, colours, banner, words, licence and stock all come from the database, and the owner changes them in **Shop and licence** and **Website design**. To set up another shop, make a new project in the hosting from this same repository, give it its own `MONGODB_URI` and `SETUP_CODE`, and open `/admin/setup`. Each shop has its own database, so no shop can ever see the bills or customers of another. A push to `main` updates all of them.
