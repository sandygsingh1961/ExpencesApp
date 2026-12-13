# Spences — complete API document (build in .NET Core)

One document with everything: login, the generic records API, the item API (vehicles, flats, family, children), every form, and every menu/submenu with its fields and a sample request.

The React app currently runs on localStorage. This is the API it needs so data and login move to a server.
Base path: `/api`. JSON only. Same origin as the app (reverse proxy), so no CORS is needed.

## 1. Authentication (mobile number + OTP)

| Endpoint | Request body | Success | Errors |
|---|---|---|---|
| `POST /api/auth/otp` | `{ "mobile": "9876543210", "purpose": "login" \| "register", "email": "a@b.com" (register only) }` | `200` `{ "sentTo": "a***@b.com" }` (the OTP is emailed) | `400` invalid mobile; `409` already registered (purpose=register); `404` not registered (purpose=login); `429` too many requests |
| `POST /api/auth/login` | `{ "mobile": "...", "otp": "123456" }` | `200` `{ "user": { "name", "mobile", "joinedAt" } }` + `Set-Cookie: session=<JWT>` | `400`/`401` wrong or expired OTP |
| `POST /api/auth/register` | `{ "name": "...", "mobile": "...", "email": "...", "otp": "123456" }` | `200` same as login | `400` validation; `401` wrong OTP; `409` already registered |
| `POST /api/auth/logout` | none | `204`, clears the cookie | |

Rules:
- The OTP is **emailed** (SMTP). Registration collects the email; login sends the code to the address saved on the account. A code only registers the address it was sent to. Limits: 30 s between codes, 5 emails per address per hour. The mobile number is an account id and is not verified.
- Mobile: 10 digits. OTP: 6 digits, random (cryptographic RNG), stored hashed, expires in 5 minutes, single use, locked after 5 wrong tries. In Development print it to the console; in production send an SMS.
- Session: JWT in an `HttpOnly; Secure; SameSite=Strict` cookie named `session`, 8 hours. The token is never in the response body.
- Reject POST/PUT/DELETE that lack the header `X-Requested-With: XMLHttpRequest` (CSRF defence). The app always sends it.
- `401` on any data endpoint makes the app log the user out.

## 2. Records (every form in the app uses these)

One generic resource. A form is identified by a string `key`, and the form values are stored as a JSON object in `data`.

`Record`:
```json
{ "id": 1, "key": "home:vegetable", "data": { "...form values..." }, "createdAt": "2026-11-15T10:00:00Z" }
```

| Endpoint | Request | Response |
|---|---|---|
| `GET /api/records?key={key}` | | `200` `[Record]`, newest first, current user only |
| `POST /api/records` | `{ "key": "...", "data": { } }` | `201` `Record` |
| `PUT /api/records/{id}` | `{ "data": { } }` | `200` `Record` (`404` if not the user's) |
| `DELETE /api/records/{id}` | | `204` |
| `DELETE /api/records?key={key}` | | `204`, removes all of the user's entries for that form |

Notes:
- Every query is filtered by the logged-in user (from the JWT). Never return another user's rows.
- `data` is free-form JSON (text, numbers, dates, and pictures as base64 data URLs). Store it in an `nvarchar(max)`/JSON column. Limit body size (for example 5 MB); for production prefer blob storage for pictures.
- `key` examples: `home:vegetable`, `travel:train`, `village:farming`, `vehicle:two-wheeler:petrol`, `education:child-1:fees`, `insurance:m-self:health`, `maintenance:f-1:electric`, and `custom-<timestamp>` for menus the user adds. Treat it as an opaque string, max 100 chars.

## 3. Database tables

- `Users`: `Id`, `Name`, `Mobile` (unique), `Email` (unique, lower-case), `JoinedAt`
- `OtpCodes`: `Id`, `Mobile`, `Email`, `CodeHash`, `Purpose`, `ExpiresAt`, `Attempts`, `Used`
- `Records`: `Id`, `UserId` (FK), `Key` (indexed with UserId), `DataJson`, `CreatedAt`, `UpdatedAt`

## 4. Non-functional requirements

- JWT validation: signature, issuer, audience, expiry, HS256. `Jwt:Key` is 32+ random chars from user-secrets or an environment variable; refuse to start without it.
- Rate limits: 10 login/OTP calls per minute per IP, 300 per minute overall (`429`).
- HTTPS redirect, HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Cache-Control: no-store`.
- Errors as ASP.NET `ProblemDetails` (`title`, `detail`, `errors`); the app shows `errors` first, then `detail`, then `title`.
- Dev: run on `http://localhost:5100`. The Vite dev server proxies `/api` to it, so no CORS is needed.

## 4a. Conventions for record data

Every menu/submenu saves through the same 5 record endpoints in section 2. What differs is the `key` and the `data` fields. The server should store `data` as JSON and may validate it per `key` using the tables below.

`key` = `{menu}[:{item}]:{section}`. Examples: `home:vegetable`, `travel:train`, `vehicle:two-wheeler:petrol`, `medical:m-spouse:visits`, `maintenance:f-1:electric`, `education:child-2:fees`. Menus the user creates use the key `custom-<timestamp>` with data `{ text, amount }`.

Common rules: all `amount`-style fields are numbers (>= 0). "Required" means the app refuses to save without it. Dates are `yyyy-MM-dd`, months `yyyy-MM`. Upload fields hold base64 data URLs (images/PDF); in production store them as files and return URLs. The server adds `id` and `createdAt` (the app shows `createdAt` as the entry date). Forms with `payment` show Paid/Pending/Overdue from `expiry` (due date); forms with only `expiry` show validity.

## 5. Item endpoints (vehicles, flats, family, children)

Vehicle, Maintenance (flats), Medical and Insurance (family) and Education (children) first ask the user to pick an item. Those items (and their edits: name, owner, vehicle picture) are today in localStorage. To keep them on the server, add one more small resource:

| Endpoint | Purpose |
|---|---|
| `GET /api/items?menu={menuId}` | List the user's items of a menu: `[ { id, menu, name, icon, image?, details: { ... } } ]` |
| `POST /api/items` | Create `{ menu, name, icon?, details }` |
| `PUT /api/items/{id}` | Update name/details/image |
| `DELETE /api/items/{id}` | Delete the item and all its records (keys starting `{menu}:{id}:`) |

In the app today only `name` (and the vehicle picture) can be edited; the other `details` are fixed sample data, so the API can add them as editable later. `details` fields per menu: vehicle `owner, registration, chassis, engine` (+ picture); maintenance `name (flat no), relation (block), owner, floor, area`; medical/insurance `name, relation, age, blood`; education `name, grade, school, roll`.

Optional (also local today): `GET/PUT /api/menus` for the user's custom menus and renamed menus/sections: `[ { id, name, icon, hidden? } ]` and `PUT /api/menus/{id}` `{ name, icon }`; `POST /api/menus` `{ name, icon }`; `DELETE /api/menus/{id}` (also deletes records with that key, which is the existing `DELETE /api/records?key=`).

## 6. Forms available in the app

The app has 7 kinds of form. Each one maps to the endpoints shown.

| # | Form | Where | Fields sent | Validation in the app | API call |
|---|---|---|---|---|---|
| 1 | **Register** | Register page (2 steps: details, then OTP) | `name`, `mobile`, `otp` | name required; mobile `^[6-9]\d{9}$` (10 digits); OTP 6 digits | `POST /api/auth/otp` (purpose=register), then `POST /api/auth/register` |
| 2 | **Login** | Login page (2 steps: mobile, then OTP) | `mobile`, `otp` | same mobile and OTP rules | `POST /api/auth/otp` (purpose=login), then `POST /api/auth/login` |
| 3 | **Logout** | Navbar button | none | | `POST /api/auth/logout` |
| 4 | **Record form** (add / edit / delete an entry) | Every submenu in the 8 menus (the tables below) | the `data` object for that submenu, plus `key` | required fields must be filled; amounts are numbers; for Vehicle damage, `claim` <= `amount` | `POST /api/records`, `PUT /api/records/{id}`, `DELETE /api/records/{id}` |
| 5 | **Add new menu** | Dashboard, "Add new menu" dialog | `name` (max 30 chars, unique, case-insensitive), `icon` (one of 12 emojis) | name required and not already used | `POST /api/menus` (optional, local today) |
| 6 | **Edit menu / section / item** | Dialogs: rename a menu or section (`name`, `icon`); rename a flat, family member or child (`name`); edit a vehicle (`name`, `image`) | as listed | same name rules, image <= 600 px | `PUT /api/menus/{id}`, `PUT /api/items/{id}` (optional, local today) |
| 7 | **Custom menu entry** | A menu the user added | `{ text, amount }` under key `custom-<timestamp>` | both required | same 5 record endpoints; deleting the menu calls `DELETE /api/records?key=` |

**Upload rules (form 4 and 6):** images only (JPEG or PNG, resized in the browser to about 800 px, 600 px for a vehicle picture, saved as JPEG data URLs). Single-file fields: `document`. Multiple-file fields: `damagePhotos` (Vehicle maintenance) and `images` (Vehicle damage). Allow up to a few MB per request, or store files in blob storage and return URLs.

**Reusable form templates.** Many submenus share one template, so the server can validate them with one rule set each:

| Template | Submenus that use it | Fields |
|---|---|---|
| Purchase (grocery) | Home: vegetable, fruit, rice, dal, aata, milk, oil, grocery | `provider` (item), `number` (shop), `buyDate`, `quantity`, `unit`, `amount`, `mode?`, `document?` |
| Utility bill | Home: electric, gas, water, internet, rent; Maintenance: electric, water, society | `provider`, `number` (account), `period` (month), `amount`, `expiry` (due date), `payment`, `mode?`, `document?`, plus extras (`units`, `plan`) |
| Recharge | Home: mobile, DTH | `provider`, `number` (phone), `plan?`, `rechargeDate`, `expiry`, `amount`, `mode?` |
| Household goods | Home: utensils, appliances, furniture | `provider`, `number`, `buyDate`, `quantity`, `amount`, `expiry?` (warranty) |
| Staff payment | Home: maid, cook, laundry, newspaper | `provider`, `number` (phone), `period`, `days?`, `amount`, `payment`, `mode?` |
| Ride | Travel: Ola, Uber, Rapido | `provider` (pickup), `number` (drop), `tripDate`, `rideType`, `distance?`, `amount`, `payment`, `mode?`, `bookingId?` |
| Ticket / booking | Travel: train, bus, flight, hotel, tourist car, metro | see each table below |
| Insurance policy | Insurance: health, life, accident, critical; Vehicle: insurance | `provider`, `number`, `sumInsured`, `amount` (premium), `start`, `expiry`, `nominee?` |
| Child expense | Education: all 5 sections | `title`, `amount`, plus one date or text field |

In the tables, `provider` and `number` are generic field names, and the "label" column shows what each submenu calls them. For example, `provider` is "Pickup Location" for a cab ride and "Doctor Name" for a visit.

## 7. Vehicle (2 Wheeler and 4 Wheeler) in detail

The Vehicle menu first asks which vehicle, then shows 5 sections. Both vehicles use identical forms, only the item id in the key differs.

**Vehicle items** (`GET /api/items?menu=vehicle`):
```json
[
  { "id": "two-wheeler",  "menu": "vehicle", "name": "2 Wheeler", "icon": "🏍️", "image": null,
    "details": { "registration": "MH12AB1234", "chassis": "ME4JC123456789012", "engine": "JC12E1234567" } },
  { "id": "four-wheeler", "menu": "vehicle", "name": "4 Wheeler", "icon": "🚗", "image": null,
    "details": { "registration": "MH12CD5678", "chassis": "MA3EWB1S100123456", "engine": "K12MN1234567" } }
]
```
The owner name shown on the vehicle page is the logged-in user's name (not stored on the vehicle). Editing a vehicle sends `PUT /api/items/{id}` with `{ "name": "...", "image": "<base64 jpeg, max 600 px>" }`.

**Endpoints per vehicle and section** (replace `{v}` with `two-wheeler` or `four-wheeler`):

| Section | List | Add | Edit | Delete one |
|---|---|---|---|---|
| Petrol | `GET /api/records?key=vehicle:{v}:petrol` | `POST /api/records` key `vehicle:{v}:petrol` | `PUT /api/records/{id}` | `DELETE /api/records/{id}` |
| Maintenance | `...key=vehicle:{v}:maintenance` | same | same | same |
| Accidental Damage | `...key=vehicle:{v}:damage` | same | same | same |
| Insurance | `...key=vehicle:{v}:insurance` | same | same | same |
| PUC | `...key=vehicle:{v}:puc` | same | same | same |

Deleting a vehicle item removes all its records: `DELETE /api/records?key=...` once per section, or the server can delete everything with the prefix `vehicle:{v}:`.

The two vehicles keep separate data. Example of the same form for both:
```
POST /api/records  { "key": "vehicle:two-wheeler:petrol",  "data": { "km": 12480, "amount": 500, "liters": 4.8 } }
POST /api/records  { "key": "vehicle:four-wheeler:petrol", "data": { "km": 40210, "amount": 2500, "liters": 24 } }
```
Insurance and PUC carry an `expiry` date, which the app turns into "Valid for N days", "Expires in N days" or "Expired N days ago", so keep it a plain date.

The same pattern applies to Maintenance (flats `f-1`..`f-5`), Medical and Insurance (family `m-self`, `m-spouse`, `m-father`, `m-mother`, `m-child1`, `m-child2`) and Education (`child-1`, `child-2`).

## 8. Every menu and submenu

For each submenu: its record key, its `data` fields, and a sample request body. All use `GET/POST /api/records`, `PUT/DELETE /api/records/{id}` from section 2.

### 🏠 Home  (menu id `home`)
Key is `home:{section}`.

#### kitchen › Vegetable
Key: `home:vegetable`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Vendor |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `unit` | string (enum) | yes | Unit: kg / g / Litre / ml / Dozen / Pieces / Packet |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:vegetable",
  "data": {
    "provider": "Tomato, Onion, Potato",
    "number": "Sabzi Mandi",
    "buyDate": "2026-11-12",
    "quantity": 6,
    "unit": "kg",
    "amount": 320,
    "mode": "Cash"
  }
}
```

#### kitchen › Fruit
Key: `home:fruit`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Vendor |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `unit` | string (enum) | yes | Unit: kg / g / Litre / ml / Dozen / Pieces / Packet |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:fruit",
  "data": {
    "provider": "Apple",
    "number": "Fresh Fruit Stall",
    "buyDate": "2026-11-10",
    "quantity": 2,
    "unit": "kg",
    "amount": 360,
    "mode": "UPI"
  }
}
```

#### kitchen › Rice
Key: `home:rice`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Vendor |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `unit` | string (enum) | yes | Unit: kg / g / Litre / ml / Dozen / Pieces / Packet |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:rice",
  "data": {
    "provider": "Basmati Rice",
    "number": "D-Mart",
    "buyDate": "2026-11-01",
    "quantity": 10,
    "unit": "kg",
    "amount": 980,
    "mode": "UPI"
  }
}
```

#### kitchen › Dal
Key: `home:dal`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Vendor |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `unit` | string (enum) | yes | Unit: kg / g / Litre / ml / Dozen / Pieces / Packet |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:dal",
  "data": {
    "provider": "Toor Dal",
    "number": "D-Mart",
    "buyDate": "2026-11-01",
    "quantity": 3,
    "unit": "kg",
    "amount": 540,
    "mode": "UPI"
  }
}
```

#### kitchen › Aata
Key: `home:aata`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Vendor |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `unit` | string (enum) | yes | Unit: kg / g / Litre / ml / Dozen / Pieces / Packet |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:aata",
  "data": {
    "provider": "Wheat Aata",
    "number": "Local Kirana",
    "buyDate": "2026-10-28",
    "quantity": 10,
    "unit": "kg",
    "amount": 450,
    "mode": "Cash"
  }
}
```

#### kitchen › Milk & Dairy
Key: `home:milk`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Vendor |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `unit` | string (enum) | yes | Unit: kg / g / Litre / ml / Dozen / Pieces / Packet |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:milk",
  "data": {
    "provider": "Full Cream Milk",
    "number": "Amul Parlour",
    "buyDate": "2026-11-14",
    "quantity": 15,
    "unit": "Litre",
    "amount": 900,
    "mode": "UPI"
  }
}
```

#### kitchen › Oil & Spices
Key: `home:oil`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Vendor |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `unit` | string (enum) | yes | Unit: kg / g / Litre / ml / Dozen / Pieces / Packet |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:oil",
  "data": {
    "provider": "Sunflower Oil",
    "number": "D-Mart",
    "buyDate": "2026-11-01",
    "quantity": 5,
    "unit": "Litre",
    "amount": 780,
    "mode": "UPI"
  }
}
```

#### kitchen › Other Grocery
Key: `home:grocery`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Vendor |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `unit` | string (enum) | yes | Unit: kg / g / Litre / ml / Dozen / Pieces / Packet |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:grocery",
  "data": {
    "provider": "Sugar, Tea, Salt",
    "number": "Local Kirana",
    "buyDate": "2026-11-05",
    "quantity": 4,
    "unit": "Packet",
    "amount": 410,
    "mode": "Cash"
  }
}
```

#### bills › Electric Bill
Key: `home:electric`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Electricity Board |
| `number` | string | yes | Consumer No |
| `period` | month (yyyy-MM) | yes | Billing Month |
| `units` | decimal | no | Units Consumed |
| `amount` | decimal | yes | Bill Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | yes | Due Date |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:electric",
  "data": {
    "provider": "MSEDCL",
    "number": "170231558",
    "period": "2026-10",
    "units": 190,
    "amount": 1520,
    "payment": "Paid",
    "mode": "UPI",
    "expiry": "2026-11-07"
  }
}
```

#### bills › Gas Bill
Key: `home:gas`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Gas Agency |
| `number` | string | yes | Consumer No |
| `period` | month (yyyy-MM) | yes | Billing Month |
| `amount` | decimal | yes | Bill Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | yes | Due Date |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:gas",
  "data": {
    "provider": "Bharat Gas",
    "number": "BG-558120",
    "period": "2026-11",
    "amount": 905,
    "payment": "Pending",
    "expiry": "2026-11-20"
  }
}
```

#### bills › Water Bill
Key: `home:water`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Water Board |
| `number` | string | yes | Connection No |
| `period` | month (yyyy-MM) | yes | Billing Month |
| `amount` | decimal | yes | Bill Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | yes | Due Date |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:water",
  "data": {
    "provider": "Municipal Water Board",
    "number": "WC-33012",
    "period": "2026-10",
    "amount": 320,
    "payment": "Paid",
    "mode": "Cash",
    "expiry": "2026-11-05"
  }
}
```

#### bills › Internet
Key: `home:internet`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Provider |
| `number` | string | yes | Customer ID |
| `period` | month (yyyy-MM) | yes | Billing Month |
| `plan` | string | no | Plan |
| `amount` | decimal | yes | Bill Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | yes | Due Date |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:internet",
  "data": {
    "provider": "Airtel Xstream",
    "number": "AX-77120",
    "period": "2026-11",
    "plan": "100 Mbps",
    "amount": 799,
    "payment": "Paid",
    "mode": "Credit Card",
    "expiry": "2026-11-27"
  }
}
```

#### bills › Mobile Recharge
Key: `home:mobile`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Operator / Provider |
| `number` | string (phone) | yes | Mobile / Customer No |
| `plan` | string | no | Plan / Pack |
| `rechargeDate` | date (yyyy-MM-dd) | yes | Recharge Date |
| `expiry` | date (yyyy-MM-dd) | yes | Valid Till |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Receipt |

Example: `POST /api/records`
```json
{
  "key": "home:mobile",
  "data": {
    "provider": "Jio",
    "number": "9876543210",
    "plan": "2 GB/day, 84 days",
    "rechargeDate": "2026-10-05",
    "amount": 799,
    "mode": "UPI",
    "expiry": "2027-01-02"
  }
}
```

#### bills › DTH / OTT
Key: `home:dth`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Operator / Provider |
| `number` | string (phone) | yes | Mobile / Customer No |
| `plan` | string | no | Plan / Pack |
| `rechargeDate` | date (yyyy-MM-dd) | yes | Recharge Date |
| `expiry` | date (yyyy-MM-dd) | yes | Valid Till |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Receipt |

Example: `POST /api/records`
```json
{
  "key": "home:dth",
  "data": {
    "provider": "Tata Play",
    "number": "TP-90012",
    "plan": "Family pack",
    "rechargeDate": "2026-11-02",
    "amount": 550,
    "mode": "UPI",
    "expiry": "2026-12-03"
  }
}
```

#### bills › Rent
Key: `home:rent`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Landlord |
| `number` | string | yes | Property / Flat |
| `period` | month (yyyy-MM) | yes | Billing Month |
| `amount` | decimal | yes | Bill Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | yes | Due Date |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:rent",
  "data": {
    "provider": "Mr. Deshmukh",
    "number": "Flat 4B",
    "period": "2026-11",
    "amount": 18000,
    "payment": "Paid",
    "mode": "NetBanking",
    "expiry": "2026-11-05"
  }
}
```

#### household › Utensils
Key: `home:utensils`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Brand |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `amount` | decimal | yes | Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | no | Warranty Till |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:utensils",
  "data": {
    "provider": "Pressure Cooker 5L",
    "number": "Prestige",
    "buyDate": "2026-09-15",
    "quantity": 1,
    "amount": 1850,
    "mode": "Credit Card",
    "expiry": "2027-09-11"
  }
}
```

#### household › Appliances
Key: `home:appliances`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Brand |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `amount` | decimal | yes | Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | no | Warranty Till |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:appliances",
  "data": {
    "provider": "Mixer Grinder",
    "number": "Philips",
    "buyDate": "2026-08-02",
    "quantity": 1,
    "amount": 3200,
    "mode": "UPI",
    "expiry": "2027-08-02"
  }
}
```

#### household › Furniture
Key: `home:furniture`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Brand |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `amount` | decimal | yes | Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | no | Warranty Till |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:furniture",
  "data": {
    "provider": "Study Table",
    "number": "Urban Ladder",
    "buyDate": "2026-07-20",
    "quantity": 1,
    "amount": 7800,
    "mode": "Credit Card"
  }
}
```

#### household › Cleaning Supplies
Key: `home:cleaning`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Item |
| `number` | string | yes | Shop / Vendor |
| `buyDate` | date (yyyy-MM-dd) | yes | Purchase Date |
| `quantity` | decimal | yes | Quantity |
| `unit` | string (enum) | yes | Unit: kg / g / Litre / ml / Dozen / Pieces / Packet |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "home:cleaning",
  "data": {
    "provider": "Floor cleaner, detergent",
    "number": "D-Mart",
    "buyDate": "2026-11-01",
    "quantity": 5,
    "unit": "Pieces",
    "amount": 640,
    "mode": "UPI"
  }
}
```

#### staff › Maid
Key: `home:maid`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Name |
| `number` | string (phone) | yes | Contact No |
| `period` | month (yyyy-MM) | yes | Month |
| `days` | decimal | no | Days / Visits |
| `amount` | decimal | yes | Salary / Charges (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Receipt |

Example: `POST /api/records`
```json
{
  "key": "home:maid",
  "data": {
    "provider": "Sunita",
    "number": "9822110011",
    "period": "2026-10",
    "days": 28,
    "amount": 2500,
    "payment": "Paid",
    "mode": "Cash"
  }
}
```

#### staff › Cook
Key: `home:cook`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Name |
| `number` | string (phone) | yes | Contact No |
| `period` | month (yyyy-MM) | yes | Month |
| `days` | decimal | no | Days / Visits |
| `amount` | decimal | yes | Salary / Charges (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Receipt |

Example: `POST /api/records`
```json
{
  "key": "home:cook",
  "data": {
    "provider": "Meena",
    "number": "9822110022",
    "period": "2026-10",
    "days": 30,
    "amount": 4000,
    "payment": "Pending"
  }
}
```

#### staff › Laundry
Key: `home:laundry`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Name |
| `number` | string (phone) | yes | Contact No |
| `period` | month (yyyy-MM) | yes | Month |
| `days` | decimal | no | Days / Visits |
| `amount` | decimal | yes | Salary / Charges (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Receipt |

Example: `POST /api/records`
```json
{
  "key": "home:laundry",
  "data": {
    "provider": "Quick Wash",
    "number": "9822110033",
    "period": "2026-10",
    "days": 6,
    "amount": 720,
    "payment": "Paid",
    "mode": "UPI"
  }
}
```

#### staff › Newspaper
Key: `home:newspaper`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Name |
| `number` | string (phone) | yes | Contact No |
| `period` | month (yyyy-MM) | yes | Month |
| `days` | decimal | no | Days / Visits |
| `amount` | decimal | yes | Salary / Charges (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Receipt |

Example: `POST /api/records`
```json
{
  "key": "home:newspaper",
  "data": {
    "provider": "Times of India",
    "number": "9822110044",
    "period": "2026-10",
    "amount": 330,
    "payment": "Paid",
    "mode": "Cash"
  }
}
```

### ✈️ Travel  (menu id `travel`)
Key is `travel:{section}`.

#### Ola
Key: `travel:ola`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Pickup Location |
| `number` | string | yes | Drop Location |
| `tripDate` | date (yyyy-MM-dd) | yes | Trip Date |
| `rideType` | string (enum) | yes | Ride Type: Bike / Auto / Mini / Prime Sedan / SUV |
| `distance` | decimal | no | Distance (km) |
| `amount` | decimal | yes | Fare (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending / Refunded |
| `mode` | string (enum) | no | Payment Mode: UPI / Cash / Credit Card / Wallet / NetBanking / Cheque |
| `bookingId` | string | no | Booking ID |
| `document` | base64 image string | no | Upload Receipt |

Example: `POST /api/records`
```json
{
  "key": "travel:ola",
  "data": {
    "provider": "Home",
    "number": "Airport",
    "tripDate": "2026-10-28",
    "rideType": "Prime Sedan",
    "distance": 24,
    "amount": 780,
    "mode": "UPI",
    "bookingId": "OLA-88231",
    "payment": "Paid"
  }
}
```

#### Uber
Key: `travel:uber`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Pickup Location |
| `number` | string | yes | Drop Location |
| `tripDate` | date (yyyy-MM-dd) | yes | Trip Date |
| `rideType` | string (enum) | yes | Ride Type: Moto / Auto / UberGo / Premier / XL |
| `distance` | decimal | no | Distance (km) |
| `amount` | decimal | yes | Fare (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending / Refunded |
| `mode` | string (enum) | no | Payment Mode: UPI / Cash / Credit Card / Wallet / NetBanking / Cheque |
| `bookingId` | string | no | Booking ID |
| `document` | base64 image string | no | Upload Receipt |

Example: `POST /api/records`
```json
{
  "key": "travel:uber",
  "data": {
    "provider": "Office",
    "number": "Railway Station",
    "tripDate": "2026-11-02",
    "rideType": "UberGo",
    "distance": 11,
    "amount": 310,
    "mode": "Credit Card",
    "bookingId": "",
    "payment": "Paid"
  }
}
```

#### Rapido
Key: `travel:rapido`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Pickup Location |
| `number` | string | yes | Drop Location |
| `tripDate` | date (yyyy-MM-dd) | yes | Trip Date |
| `rideType` | string (enum) | yes | Ride Type: Bike / Auto / Cab |
| `distance` | decimal | no | Distance (km) |
| `amount` | decimal | yes | Fare (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending / Refunded |
| `mode` | string (enum) | no | Payment Mode: UPI / Cash / Credit Card / Wallet / NetBanking / Cheque |
| `bookingId` | string | no | Booking ID |
| `document` | base64 image string | no | Upload Receipt |

Example: `POST /api/records`
```json
{
  "key": "travel:rapido",
  "data": {
    "provider": "Metro Station",
    "number": "Home",
    "tripDate": "2026-11-08",
    "rideType": "Bike",
    "distance": 4,
    "amount": 65,
    "mode": "UPI",
    "bookingId": "",
    "payment": "Paid"
  }
}
```

#### Train
Key: `travel:train`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | From Station |
| `number` | string | yes | To Station |
| `trainName` | string | yes | Train Name / No |
| `pnr` | string | no | PNR No |
| `journeyDate` | date (yyyy-MM-dd) | yes | Journey Date |
| `travelClass` | string (enum) | yes | Class: SL / 3A / 2A / 1A / CC / 2S |
| `passengers` | decimal | yes | Passengers |
| `amount` | decimal | yes | Ticket Fare (₹) |
| `ticketStatus` | string (enum) | yes | Ticket Status: Confirmed / RAC / Waiting / Cancelled |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending / Refunded |
| `mode` | string (enum) | no | Payment Mode: UPI / Cash / Credit Card / Wallet / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Ticket |

Example: `POST /api/records`
```json
{
  "key": "travel:train",
  "data": {
    "provider": "Pune",
    "number": "Mumbai CSMT",
    "trainName": "Deccan Express 11007",
    "pnr": "4521098765",
    "journeyDate": "2026-12-05",
    "travelClass": "CC",
    "passengers": 2,
    "amount": 1180,
    "ticketStatus": "Confirmed",
    "mode": "UPI",
    "payment": "Paid"
  }
}
```

#### Bus
Key: `travel:bus`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | From |
| `number` | string | yes | To |
| `operator` | string | yes | Bus Operator |
| `journeyDate` | date (yyyy-MM-dd) | yes | Journey Date |
| `seatType` | string (enum) | yes | Seat Type: AC Sleeper / Non-AC Sleeper / AC Seater / Non-AC Seater |
| `passengers` | decimal | yes | Passengers |
| `amount` | decimal | yes | Ticket Fare (₹) |
| `ticketNo` | string | no | Ticket No |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending / Refunded |
| `mode` | string (enum) | no | Payment Mode: UPI / Cash / Credit Card / Wallet / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Ticket |

Example: `POST /api/records`
```json
{
  "key": "travel:bus",
  "data": {
    "provider": "Pune",
    "number": "Goa",
    "operator": "Neeta Travels",
    "journeyDate": "2026-12-20",
    "seatType": "AC Sleeper",
    "passengers": 3,
    "amount": 4500,
    "ticketNo": "NT-9012",
    "mode": "UPI",
    "payment": "Pending"
  }
}
```

#### Tourist Car
Key: `travel:tourist`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Pickup Location |
| `number` | string | yes | Destination |
| `agency` | string | yes | Agency / Driver |
| `contact` | string (phone) | no | Driver Contact |
| `startDate` | date (yyyy-MM-dd) | yes | Start Date |
| `endDate` | date (yyyy-MM-dd) | no | End Date |
| `carType` | string (enum) | yes | Car Type: Hatchback / Sedan / SUV / Tempo Traveller |
| `distance` | decimal | no | Total Distance (km) |
| `amount` | decimal | yes | Total Cost (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending / Refunded |
| `mode` | string (enum) | no | Payment Mode: UPI / Cash / Credit Card / Wallet / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Receipt / Booking |

Example: `POST /api/records`
```json
{
  "key": "travel:tourist",
  "data": {
    "provider": "Pune",
    "number": "Mahabaleshwar",
    "agency": "Sharma Tours",
    "contact": "9822001122",
    "startDate": "2026-09-12",
    "endDate": "2026-09-14",
    "carType": "SUV",
    "distance": 280,
    "amount": 9800,
    "mode": "Cash",
    "payment": "Paid"
  }
}
```

#### Plane
Key: `travel:flight`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | From (Airport) |
| `number` | string | yes | To (Airport) |
| `airline` | string | yes | Airline |
| `flightNo` | string | yes | Flight No |
| `pnr` | string | no | PNR No |
| `travelDate` | date (yyyy-MM-dd) | yes | Travel Date |
| `travelClass` | string (enum) | yes | Class: Economy / Premium Economy / Business |
| `passengers` | decimal | yes | Passengers |
| `amount` | decimal | yes | Ticket Fare (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending / Refunded |
| `mode` | string (enum) | no | Payment Mode: UPI / Cash / Credit Card / Wallet / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Ticket |

Example: `POST /api/records`
```json
{
  "key": "travel:flight",
  "data": {
    "provider": "Pune (PNQ)",
    "number": "Delhi (DEL)",
    "airline": "IndiGo",
    "flightNo": "6E-2145",
    "pnr": "XK29PL",
    "travelDate": "2027-01-14",
    "travelClass": "Economy",
    "passengers": 2,
    "amount": 11800,
    "mode": "UPI",
    "payment": "Paid"
  }
}
```

#### Hotel Stay
Key: `travel:hotel`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Hotel Name |
| `number` | string | yes | City |
| `checkIn` | date (yyyy-MM-dd) | yes | Check-in |
| `checkOut` | date (yyyy-MM-dd) | yes | Check-out |
| `rooms` | decimal | yes | Rooms |
| `amount` | decimal | yes | Total Bill (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending / Refunded |
| `mode` | string (enum) | no | Payment Mode: UPI / Cash / Credit Card / Wallet / NetBanking / Cheque |
| `bookingId` | string | no | Booking ID |
| `document` | base64 image string | no | Upload Booking / Bill |

Example: `POST /api/records`
```json
{
  "key": "travel:hotel",
  "data": {
    "provider": "Hotel Sea Breeze",
    "number": "Goa",
    "checkIn": "2026-12-20",
    "checkOut": "2026-12-23",
    "rooms": 2,
    "amount": 18600,
    "mode": "Credit Card",
    "bookingId": "HB-77120",
    "payment": "Paid"
  }
}
```

#### Metro / Local
Key: `travel:metro`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | From |
| `number` | string | yes | To |
| `tripDate` | date (yyyy-MM-dd) | yes | Trip Date |
| `transport` | string (enum) | yes | Transport: Metro / Local Train / City Bus / Auto |
| `amount` | decimal | yes | Fare (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending / Refunded |
| `mode` | string (enum) | no | Payment Mode: UPI / Cash / Credit Card / Wallet / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Ticket |

Example: `POST /api/records`
```json
{
  "key": "travel:metro",
  "data": {
    "provider": "Shivajinagar",
    "number": "Swargate",
    "tripDate": "2026-11-10",
    "transport": "Metro",
    "mode": "UPI",
    "amount": 30,
    "payment": "Paid"
  }
}
```

### 🌾 Village  (menu id `village`)
Key is `village:{section}`.

#### trips › Village Visit
Key: `village:trip`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | From (City) |
| `number` | string | yes | To (Village) |
| `tripDate` | date (yyyy-MM-dd) | yes | Travel Date |
| `returnDate` | date (yyyy-MM-dd) | no | Return Date |
| `transport` | string (enum) | yes | Travelled By: Bus / Train / Own Car / Bike / Taxi / Cab / Plane |
| `passengers` | decimal | yes | Passengers |
| `amount` | decimal | yes | Travel Cost (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Ticket / Receipt |

Example: `POST /api/records`
```json
{
  "key": "village:trip",
  "data": {
    "provider": "Pune",
    "number": "Shirur Village",
    "tripDate": "2026-10-30",
    "returnDate": "2026-11-04",
    "transport": "Own Car",
    "passengers": 4,
    "amount": 2800,
    "mode": "UPI"
  }
}
```

#### trips › Money Sent Home
Key: `village:money`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Sent To |
| `number` | string | yes | Purpose |
| `sendDate` | date (yyyy-MM-dd) | yes | Date |
| `amount` | decimal | yes | Amount Sent (₹) |
| `mode` | string (enum) | yes | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `refNo` | string | no | Reference / UTR No |
| `document` | base64 image string | no | Upload Transfer Receipt |

Example: `POST /api/records`
```json
{
  "key": "village:money",
  "data": {
    "provider": "Father",
    "number": "Monthly household support",
    "sendDate": "2026-11-01",
    "amount": 10000,
    "mode": "UPI",
    "refNo": "UTR2611015541"
  }
}
```

#### farm › Farming
Key: `village:farming`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Work / Item |
| `number` | string | yes | Field / Plot |
| `workDate` | date (yyyy-MM-dd) | yes | Date |
| `category` | string (enum) | yes | Expense Type: Seeds / Fertilizer / Pesticide / Labour / Tractor / Equipment / Irrigation / Water / Pump Electricity / Other |
| `quantity` | decimal | no | Quantity |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "village:farming",
  "data": {
    "provider": "Wheat seeds",
    "number": "North field",
    "workDate": "2026-11-02",
    "category": "Seeds",
    "quantity": 40,
    "amount": 3200,
    "mode": "Cash"
  }
}
```

#### farm › Crop Sales
Key: `village:crops`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Crop |
| `number` | string | yes | Buyer / Mandi |
| `saleDate` | date (yyyy-MM-dd) | yes | Sale Date |
| `quantity` | decimal | yes | Quantity (quintal) |
| `rate` | decimal | yes | Rate per Quintal (₹) |
| `amount` | decimal | yes | Amount Received (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Sale Receipt |

Example: `POST /api/records`
```json
{
  "key": "village:crops",
  "data": {
    "provider": "Soybean",
    "number": "Latur Mandi",
    "saleDate": "2026-10-18",
    "quantity": 12,
    "rate": 4800,
    "amount": 57600,
    "mode": "NetBanking"
  }
}
```

#### farm › Cattle & Dairy
Key: `village:cattle`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Animal / Herd |
| `number` | string | no | Vendor / Vet |
| `workDate` | date (yyyy-MM-dd) | yes | Date |
| `category` | string (enum) | yes | Type: Fodder / Medicine / Vet Visit / Purchase / Sale / Other |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "village:cattle",
  "data": {
    "provider": "Cow - Lakshmi",
    "number": "Dr. Patil (Vet)",
    "workDate": "2026-11-08",
    "category": "Vet Visit",
    "amount": 600,
    "mode": "Cash"
  }
}
```

#### farm › Labour
Key: `village:labour`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Worker Name |
| `number` | string (phone) | no | Contact No |
| `work` | string | yes | Work Done |
| `days` | decimal | yes | Days |
| `wage` | decimal | yes | Wage per Day (₹) |
| `amount` | decimal | yes | Total Paid (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Receipt |

Example: `POST /api/records`
```json
{
  "key": "village:labour",
  "data": {
    "provider": "Ramesh",
    "number": "9822334455",
    "work": "Harvesting",
    "days": 5,
    "wage": 500,
    "amount": 2500,
    "payment": "Paid",
    "mode": "Cash"
  }
}
```

#### house › House & Land
Key: `village:land`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Description |
| `number` | string | no | Khata / Survey / Consumer No |
| `category` | string (enum) | yes | Type: House Repair / Construction / Property Tax / Land Revenue / Electricity Bill / Water / Borewell / Other |
| `amount` | decimal | yes | Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | no | Due Date |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill / Receipt |

Example: `POST /api/records`
```json
{
  "key": "village:land",
  "data": {
    "provider": "House roof repair",
    "number": "",
    "category": "House Repair",
    "amount": 8500,
    "payment": "Paid",
    "mode": "Cash"
  }
}
```

#### house › Panchayat & Docs
Key: `village:docs`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Document / Dues |
| `number` | string | no | Reference No |
| `category` | string (enum) | yes | Type: Ration Card / Aadhaar / Voter ID / Caste / Income Certificate / Panchayat Tax / Land Record (7/12) / Other |
| `issueDate` | date (yyyy-MM-dd) | yes | Date |
| `expiry` | date (yyyy-MM-dd) | no | Valid Till |
| `amount` | decimal | no | Fee Paid (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Document |

Example: `POST /api/records`
```json
{
  "key": "village:docs",
  "data": {
    "provider": "Ration card renewal",
    "number": "RC-77812",
    "category": "Ration Card",
    "issueDate": "2026-09-10",
    "amount": 50,
    "mode": "Cash",
    "expiry": "2028-10-15"
  }
}
```

#### house › Medical
Key: `village:medical`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Doctor / Clinic |
| `number` | string | yes | Patient |
| `visitDate` | date (yyyy-MM-dd) | yes | Date |
| `reason` | string | yes | Reason / Diagnosis |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Prescription / Bill |

Example: `POST /api/records`
```json
{
  "key": "village:medical",
  "data": {
    "provider": "Dr. Kulkarni Clinic",
    "number": "Mother",
    "visitDate": "2026-11-03",
    "reason": "Fever and cold",
    "amount": 400,
    "mode": "Cash"
  }
}
```

#### social › Events & Festivals
Key: `village:events`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Event |
| `number` | string | no | Family / Host |
| `category` | string (enum) | yes | Type: Marriage / Festival / Puja / Havan / Birthday / Naming / Funeral / Terahvi / Other |
| `eventDate` | date (yyyy-MM-dd) | yes | Event Date |
| `amount` | decimal | yes | Amount Spent (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill / Photo |

Example: `POST /api/records`
```json
{
  "key": "village:events",
  "data": {
    "provider": "Diwali Puja",
    "number": "Family",
    "category": "Festival",
    "eventDate": "2026-11-08",
    "amount": 6500,
    "mode": "Cash"
  }
}
```

#### social › Gifts & Contributions
Key: `village:gifts`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Given To |
| `number` | string | yes | Occasion |
| `giftDate` | date (yyyy-MM-dd) | yes | Date |
| `giftType` | string (enum) | yes | Gift Type: Cash / Gift / Clothes / Sweets / Other |
| `amount` | decimal | yes | Amount (₹) |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Photo |

Example: `POST /api/records`
```json
{
  "key": "village:gifts",
  "data": {
    "provider": "Cousin Sneha",
    "number": "Wedding",
    "giftDate": "2026-10-22",
    "giftType": "Cash",
    "amount": 2100,
    "mode": "Cash"
  }
}
```

### 🛠️ Maintenance  (menu id `maintenance`)
Chooser items (flatId): `f-1` Flat 101, `f-2` Flat 102, `f-3` Flat 201, `f-4` Flat 202, `f-5` Flat 301. Every section below is stored **per item**, so the key is `maintenance:{flatId}:{section}`, for example `maintenance:f-1:electric`.

#### Electric Bill
Key: `maintenance:{flatId}:electric`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Electricity Board |
| `number` | string | yes | Consumer No |
| `period` | month (yyyy-MM) | yes | Billing Month |
| `units` | decimal | no | Units Consumed |
| `amount` | decimal | yes | Bill Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | yes | Due Date |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "maintenance:f-1:electric",
  "data": {
    "provider": "MSEDCL",
    "number": "170231558",
    "period": "2026-10",
    "units": 182,
    "amount": 1450,
    "payment": "Paid",
    "mode": "UPI",
    "expiry": "2026-11-03"
  }
}
```

#### Gas
Key: `maintenance:{flatId}:gas`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Gas Agency |
| `number` | string | yes | Consumer / Booking No |
| `booked` | date (yyyy-MM-dd) | yes | Refill Date |
| `amount` | decimal | yes | Amount (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "maintenance:f-1:gas",
  "data": {
    "provider": "Bharat Gas",
    "number": "BG-558120",
    "booked": "2026-10-20",
    "amount": 905,
    "payment": "Paid",
    "mode": "Cash"
  }
}
```

#### Water Bill
Key: `maintenance:{flatId}:water`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Water Board |
| `number` | string | yes | Connection No |
| `period` | month (yyyy-MM) | yes | Billing Month |
| `amount` | decimal | yes | Bill Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | yes | Due Date |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "maintenance:f-1:water",
  "data": {
    "provider": "Municipal Water Board",
    "number": "WC-33012",
    "period": "2026-10",
    "amount": 320,
    "payment": "Pending",
    "expiry": "2026-11-11"
  }
}
```

#### Maintenance Bill
Key: `maintenance:{flatId}:society`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Society / Association |
| `number` | string | yes | Receipt No |
| `period` | month (yyyy-MM) | yes | Billing Month |
| `amount` | decimal | yes | Bill Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | yes | Due Date |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "maintenance:f-1:society",
  "data": {
    "provider": "Green Heights Society",
    "number": "RC-2210",
    "period": "2026-11",
    "amount": 2500,
    "payment": "Pending",
    "expiry": "2026-11-25"
  }
}
```

#### Paint
Key: `maintenance:{flatId}:paint`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Painter / Contractor |
| `number` | string (phone) | yes | Contact No |
| `area` | string | yes | Area / Rooms Painted |
| `workDate` | date (yyyy-MM-dd) | yes | Work Date |
| `amount` | decimal | yes | Cost (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill / Work Photo |

Example: `POST /api/records`
```json
{
  "key": "maintenance:f-1:paint",
  "data": {
    "provider": "Raju Painters",
    "number": "9822012345",
    "area": "Hall and bedroom",
    "workDate": "2026-08-10",
    "amount": 14500,
    "payment": "Paid",
    "mode": "Cheque"
  }
}
```

#### Repairs
Key: `maintenance:{flatId}:repairs`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Technician / Vendor |
| `number` | string (phone) | yes | Contact No |
| `work` | string | yes | Work Done |
| `workDate` | date (yyyy-MM-dd) | yes | Work Date |
| `amount` | decimal | yes | Cost (₹) |
| `payment` | string (enum) | yes | Payment Status: Paid / Pending |
| `mode` | string (enum) | no | Payment Mode: Cash / UPI / Credit Card / NetBanking / Cheque |
| `document` | base64 image string | no | Upload Bill / Work Photo |

Example: `POST /api/records`
```json
{
  "key": "maintenance:f-1:repairs",
  "data": {
    "provider": "Sai Plumbing",
    "number": "9811122233",
    "work": "Bathroom tap and pipe leak",
    "workDate": "2026-09-18",
    "amount": 850,
    "payment": "Paid",
    "mode": "NetBanking"
  }
}
```

### 🏥 Medical  (menu id `medical`)
Chooser items (memberId): `m-self` Self, `m-spouse` Spouse, `m-father` Father, `m-mother` Mother, `m-child1` Aarav, `m-child2` Diya. Every section below is stored **per item**, so the key is `medical:{memberId}:{section}`, for example `medical:m-self:visits`.

#### Doctor Visits
Key: `medical:{memberId}:visits`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Doctor Name |
| `number` | string | yes | Clinic / Hospital |
| `visitDate` | date (yyyy-MM-dd) | yes | Visit Date |
| `diagnosis` | string | yes | Reason / Diagnosis |
| `amount` | decimal | yes | Fee Paid (₹) |
| `nextVisit` | date (yyyy-MM-dd) | no | Next Visit |
| `document` | base64 image string | no | Upload Prescription / Receipt |

Example: `POST /api/records`
```json
{
  "key": "medical:m-self:visits",
  "data": {
    "provider": "Dr. Sharma",
    "number": "City Care Clinic",
    "visitDate": "2026-04-18",
    "diagnosis": "General check-up",
    "amount": 500,
    "nextVisit": "2026-10-18"
  }
}
```

#### Medicines
Key: `medical:{memberId}:medicines`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Medicine Name |
| `number` | string | yes | Dosage / Frequency |
| `doctor` | string | no | Prescribed By |
| `start` | date (yyyy-MM-dd) | yes | Start Date |
| `end` | date (yyyy-MM-dd) | no | End Date |
| `amount` | decimal | yes | Cost (₹) |
| `document` | base64 image string | no | Upload Prescription |

Example: `POST /api/records`
```json
{
  "key": "medical:m-self:medicines",
  "data": {
    "provider": "Vitamin D3",
    "number": "1 capsule weekly",
    "doctor": "Dr. Sharma",
    "start": "2026-04-01",
    "end": "2026-07-01",
    "amount": 150
  }
}
```

#### Lab Reports
Key: `medical:{memberId}:labs`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Test Name |
| `number` | string | yes | Lab Name |
| `testDate` | date (yyyy-MM-dd) | yes | Test Date |
| `result` | string | no | Result / Remark |
| `amount` | decimal | yes | Cost (₹) |
| `document` | base64 image string | no | Upload Report |

Example: `POST /api/records`
```json
{
  "key": "medical:m-self:labs",
  "data": {
    "provider": "Complete Blood Count",
    "number": "Apollo Diagnostics",
    "testDate": "2026-04-10",
    "result": "All values normal",
    "amount": 450
  }
}
```

#### Vaccination
Key: `medical:{memberId}:vaccines`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Vaccine |
| `number` | string | yes | Dose |
| `given` | date (yyyy-MM-dd) | yes | Date Given |
| `nextDue` | date (yyyy-MM-dd) | no | Next Due |
| `clinic` | string | no | Clinic / Hospital |
| `amount` | decimal | no | Cost (₹) |
| `document` | base64 image string | no | Upload Certificate |

Example: `POST /api/records`
```json
{
  "key": "medical:m-self:vaccines",
  "data": {
    "provider": "Flu Shot",
    "number": "Yearly",
    "given": "2025-11-05",
    "nextDue": "2026-11-05",
    "clinic": "City Care Clinic",
    "amount": 600
  }
}
```

#### Hospital Bills
Key: `medical:{memberId}:hospital`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Hospital |
| `number` | string | yes | Bill No |
| `admitted` | date (yyyy-MM-dd) | yes | Admission Date |
| `discharged` | date (yyyy-MM-dd) | no | Discharge Date |
| `reason` | string | yes | Reason |
| `amount` | decimal | yes | Total Bill (₹) |
| `claimed` | decimal | no | Insurance Claimed (₹) |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "medical:m-father:hospital",
  "data": {
    "provider": "City Care Hospital",
    "number": "BL-77120",
    "admitted": "2026-03-10",
    "discharged": "2026-03-13",
    "reason": "Knee surgery",
    "amount": 42000,
    "claimed": 38500
  }
}
```

### 🛡️ Insurance  (menu id `insurance`)
Chooser items (memberId): `m-self` Self, `m-spouse` Spouse, `m-father` Father, `m-mother` Mother, `m-child1` Aarav, `m-child2` Diya. Every section below is stored **per item**, so the key is `insurance:{memberId}:{section}`, for example `insurance:m-self:health`.

#### Health
Key: `insurance:{memberId}:health`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Insurance Company |
| `number` | string | yes | Policy No |
| `sumInsured` | decimal | yes | Sum Insured (₹) |
| `amount` | decimal | yes | Premium Amount (₹) |
| `start` | date (yyyy-MM-dd) | yes | Start Date |
| `expiry` | date (yyyy-MM-dd) | yes | Valid Till |
| `nominee` | string | no | Nominee |
| `document` | base64 image string | no | Upload Policy Copy |

Example: `POST /api/records`
```json
{
  "key": "insurance:m-self:health",
  "data": {
    "provider": "Star Health",
    "number": "SH-4471",
    "sumInsured": 500000,
    "amount": 9800,
    "start": "2025-12-01",
    "nominee": "Spouse",
    "expiry": "2027-06-03"
  }
}
```

#### Life
Key: `insurance:{memberId}:life`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Insurance Company |
| `number` | string | yes | Policy No |
| `sumInsured` | decimal | yes | Sum Assured (₹) |
| `amount` | decimal | yes | Premium Amount (₹) |
| `start` | date (yyyy-MM-dd) | yes | Start Date |
| `expiry` | date (yyyy-MM-dd) | yes | Maturity Date |
| `nominee` | string | no | Nominee |
| `document` | base64 image string | no | Upload Policy Copy |

Example: `POST /api/records`
```json
{
  "key": "insurance:m-self:life",
  "data": {
    "provider": "LIC",
    "number": "LIC-882310",
    "sumInsured": 2500000,
    "amount": 24000,
    "start": "2024-03-15",
    "nominee": "Spouse",
    "expiry": "2043-04-20"
  }
}
```

#### Accident
Key: `insurance:{memberId}:accident`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Insurance Company |
| `number` | string | yes | Policy No |
| `sumInsured` | decimal | yes | Cover Amount (₹) |
| `amount` | decimal | yes | Premium Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | yes | Valid Till |
| `document` | base64 image string | no | Upload Policy Copy |

Example: `POST /api/records`
```json
{
  "key": "insurance:m-self:accident",
  "data": {
    "provider": "ICICI Lombard",
    "number": "PA-30021",
    "sumInsured": 1000000,
    "amount": 1200,
    "expiry": "2026-12-10"
  }
}
```

#### Critical Illness
Key: `insurance:{memberId}:critical`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Insurance Company |
| `number` | string | yes | Policy No |
| `sumInsured` | decimal | yes | Sum Insured (₹) |
| `amount` | decimal | yes | Premium Amount (₹) |
| `start` | date (yyyy-MM-dd) | yes | Start Date |
| `expiry` | date (yyyy-MM-dd) | yes | Valid Till |
| `nominee` | string | no | Nominee |
| `document` | base64 image string | no | Upload Policy Copy |

Example: `POST /api/records`
```json
{
  "key": "insurance:m-self:critical",
  "data": {
    "provider": "Max Life",
    "number": "CI-55120",
    "sumInsured": 1000000,
    "amount": 7400,
    "start": "2025-08-01",
    "nominee": "Spouse",
    "expiry": "2027-03-15"
  }
}
```

#### Health Card
Key: `insurance:{memberId}:card`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Insurer / TPA |
| `number` | string | yes | Card No |
| `policyNo` | string | yes | Policy No |
| `expiry` | date (yyyy-MM-dd) | yes | Valid Till |
| `helpline` | string | no | Cashless Helpline |
| `hospital` | string | no | Preferred Network Hospital |
| `document` | base64 image string | no | Upload Card (Front / Back) |

Example: `POST /api/records`
```json
{
  "key": "insurance:m-self:card",
  "data": {
    "provider": "Medi Assist (TPA)",
    "number": "MA-90012345",
    "policyNo": "SH-4471",
    "helpline": "1800-425-0001",
    "hospital": "City Care Hospital",
    "expiry": "2027-06-03"
  }
}
```

#### Claims
Key: `insurance:{memberId}:claims`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Insurance Company |
| `number` | string | yes | Claim No |
| `hospital` | string | yes | Hospital |
| `claimDate` | date (yyyy-MM-dd) | yes | Claim Date |
| `amount` | decimal | yes | Claimed Amount (₹) |
| `approved` | decimal | no | Approved Amount (₹) |
| `status` | string (enum) | yes | Status: Submitted / In Review / Approved / Settled / Rejected |
| `document` | base64 image string | no | Upload Claim Document |

Example: `POST /api/records`
```json
{
  "key": "insurance:m-self:claims",
  "data": {
    "provider": "Star Health",
    "number": "CLM-2026-118",
    "hospital": "City Care Hospital",
    "claimDate": "2026-03-12",
    "amount": 42000,
    "approved": 38500,
    "status": "Settled"
  }
}
```

### 🎓 Education  (menu id `education`)
Chooser items (childId): `child-1` Aarav, `child-2` Diya. Every section below is stored **per item**, so the key is `education:{childId}:{section}`, for example `education:child-1:fees`.

#### School Fees
Key: `education:{childId}:fees`
| data field | type | required | label / options |
|---|---|---|---|
| `title` | string | yes | Fee Type |
| `amount` | decimal | yes | Fees Amount (₹) |
| `receipt` | string | no | Receipt No |
| `paidOn` | date (yyyy-MM-dd) | yes | Paid On |
| `document` | base64 image string | no | Upload Fee Receipt |

Example: `POST /api/records`
```json
{
  "key": "education:child-1:fees",
  "data": {
    "title": "Term 1 tuition fee",
    "amount": 12000,
    "receipt": "RC-1042",
    "paidOn": "2026-04-10"
  }
}
```

#### Picnic
Key: `education:{childId}:picnic`
| data field | type | required | label / options |
|---|---|---|---|
| `title` | string | yes | Picnic Place |
| `amount` | decimal | yes | Picnic Amount (₹) |
| `picnicDate` | date (yyyy-MM-dd) | yes | Picnic Date |

Example: `POST /api/records`
```json
{
  "key": "education:child-1:picnic",
  "data": {
    "title": "Zoo picnic",
    "amount": 500,
    "picnicDate": "2026-05-02"
  }
}
```

#### Stationery
Key: `education:{childId}:stationery`
| data field | type | required | label / options |
|---|---|---|---|
| `title` | string | yes | Item |
| `quantity` | decimal | no | Quantity |
| `amount` | decimal | yes | Amount (₹) |
| `purchased` | date (yyyy-MM-dd) | yes | Purchase Date |

Example: `POST /api/records`
```json
{
  "key": "education:child-1:stationery",
  "data": {
    "title": "Notebooks and pens",
    "quantity": 12,
    "amount": 650,
    "purchased": "2026-05-10"
  }
}
```

#### Project
Key: `education:{childId}:project`
| data field | type | required | label / options |
|---|---|---|---|
| `title` | string | yes | Project Name |
| `subject` | string | no | Subject |
| `amount` | decimal | yes | Project Cost (₹) |
| `due` | date (yyyy-MM-dd) | yes | Submission Date |

Example: `POST /api/records`
```json
{
  "key": "education:child-1:project",
  "data": {
    "title": "Solar system model",
    "subject": "Science",
    "amount": 400,
    "due": "2026-05-14"
  }
}
```

#### Annual Function
Key: `education:{childId}:function`
| data field | type | required | label / options |
|---|---|---|---|
| `title` | string | yes | Event / Item |
| `role` | string | no | Role / Costume |
| `amount` | decimal | yes | Amount (₹) |
| `eventDate` | date (yyyy-MM-dd) | yes | Event Date |

Example: `POST /api/records`
```json
{
  "key": "education:child-1:function",
  "data": {
    "title": "Annual day dance",
    "role": "Costume",
    "amount": 800,
    "eventDate": "2026-05-18"
  }
}
```

### 🚗 Vehicle  (menu id `vehicle`)
Chooser items (vehicleId): `two-wheeler` 2 Wheeler, `four-wheeler` 4 Wheeler. Every section below is stored **per item**, so the key is `vehicle:{vehicleId}:{section}`, for example `vehicle:two-wheeler:petrol`.

#### Petrol
Key: `vehicle:{vehicleId}:petrol`
| data field | type | required | label / options |
|---|---|---|---|
| `km` | decimal | yes | Current Kilometers |
| `amount` | decimal | yes | Petrol Amount (₹) |
| `liters` | decimal | yes | Petrol Liters (L) |
| `document` | base64 image string | no | Upload Bill |

Example: `POST /api/records`
```json
{
  "key": "vehicle:two-wheeler:petrol",
  "data": {
    "km": 12480,
    "amount": 500,
    "liters": 4.8
  }
}
```

#### Maintenance
Key: `vehicle:{vehicleId}:maintenance`
| data field | type | required | label / options |
|---|---|---|---|
| `amount` | decimal | yes | Maintenance Expenses (₹) |
| `remark` | string | no | Remark |
| `document` | base64 image string | no | Upload Maintenance Bill |
| `damagePhotos` | base64 image array | no | Damage Photos |

Example: `POST /api/records`
```json
{
  "key": "vehicle:two-wheeler:maintenance",
  "data": {
    "amount": 850,
    "remark": "Engine oil change"
  }
}
```

#### Accidental Damage
Key: `vehicle:{vehicleId}:damage`
| data field | type | required | label / options |
|---|---|---|---|
| `amount` | decimal | yes | Damage Amount (₹) |
| `claim` | decimal | no | Insurance Claim Amount (₹) |
| `images` | base64 image array | no | Damage Images |

Example: `POST /api/records`
```json
{
  "key": "vehicle:two-wheeler:damage",
  "data": {
    "amount": 3500,
    "claim": 2500
  }
}
```

#### Insurance
Key: `vehicle:{vehicleId}:insurance`
| data field | type | required | label / options |
|---|---|---|---|
| `provider` | string | yes | Insurance Company |
| `number` | string | yes | Policy No |
| `amount` | decimal | yes | Premium Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | yes | Valid Till |
| `document` | base64 image string | no | Upload Insurance Policy |

Example: `POST /api/records`
```json
{
  "key": "vehicle:two-wheeler:insurance",
  "data": {
    "provider": "HDFC ERGO",
    "number": "POL-2025-48213",
    "amount": 1850,
    "expiry": "2027-06-13"
  }
}
```

#### PUC
Key: `vehicle:{vehicleId}:puc`
| data field | type | required | label / options |
|---|---|---|---|
| `number` | string | yes | Certificate No |
| `amount` | decimal | yes | PUC Amount (₹) |
| `expiry` | date (yyyy-MM-dd) | yes | Valid Till |
| `document` | base64 image string | no | Upload PUC Certificate |

Example: `POST /api/records`
```json
{
  "key": "vehicle:two-wheeler:puc",
  "data": {
    "number": "PUC-MH-884210",
    "amount": 100,
    "expiry": "2026-12-05"
  }
}
```

