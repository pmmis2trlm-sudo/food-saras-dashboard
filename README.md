# Food SARAS 1.0 Dashboard — TRLM

Interactive dashboard for **Food SARAS 1.0** (05–14 Dec 2026, Swami Vivekananda Maidan, Agartala).

**What's in it**
- An opening screen with the Food SARAS and TRLM logos rolling slowly. Click a logo (or the button) to open the dashboard.
- Event banners as a sliding backdrop, with 7 KPI tiles.
- Charts: members by district, beds by venue, product value, food category mix, district × venue, bus × venue, top blocks.
- District cards. Each opens a popup with block-wise numbers, stall-wise members, stay and bus.
- A stall map (rows A–G). Click any stall to see its SHG and members.
- Accommodation venue cards, bus cards with a Call button and food category cards, all with icons.
- **Find a Participant**: search by name, SHG, block or stall. Click a row for that person's stall, stay, bed and bus.

**Privacy:** member phone numbers and LokOS codes are **not** published. Bus operator numbers are shown so participants can call their bus.

---

## Folder contents

```
food-saras-dashboard/
├── index.html          ← the dashboard
├── data.js             ← snapshot of the sheet (04 Dec 2026) – used when live feed is off
├── assets/             ← logos, banners, food photos
└── apps-script/Code.gs ← optional live-data feed from the Google Sheet
```

---

## PART A — Publish on GitHub Pages (10 minutes)

1. Sign in at **github.com** and click **+ → New repository**.
   - Repository name: `food-saras-dashboard`
   - Set it to **Public**, then click **Create repository**.
2. On the new repo page, click **"uploading an existing file"**.
3. Unzip `food-saras-dashboard.zip` on your computer. Open the folder and **drag everything inside it** (`index.html`, `data.js`, `README.md`, and the `assets` and `apps-script` folders) into the upload box.
   > Upload the *contents* of the folder, not the folder itself. `index.html` must sit at the top level of the repo.
4. Scroll down and click **Commit changes**.
5. Go to **Settings → Pages**.
   - Source: **Deploy from a branch**
   - Branch: **main**, folder **/ (root)**, then click **Save**.
6. Wait 1–2 minutes and refresh the page. Your link will appear:
   `https://<your-github-username>.github.io/food-saras-dashboard/`

At this point the dashboard works and shows the **snapshot** data (the yellow "Snapshot" badge at the top right).

---

## PART B — Make it LIVE from the Google Sheet (recommended during the mela)

With this, any change in the sheet (stall, bed, bus) shows on the dashboard within about 2 minutes. The sheet itself stays **private**.

1. Open the Food SARAS Google Sheet and go to **Extensions → Apps Script**.
2. Delete any code in `Code.gs`, then paste the full contents of `apps-script/Code.gs`. Click **Save** (💾).
3. Select `testBuild` in the function dropdown and click **Run**. Allow the permissions when asked.
   **View → Logs** should show counts, for example `Participants: 400+`.
4. Click **Deploy → New deployment** and click ⚙ → **Web app**:
   - Description: `Food SARAS live feed`
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Click **Deploy**, then copy the **Web app URL** (it ends in `/exec`).
5. In GitHub, open `index.html` → ✏️ (Edit). Find this near the bottom:
   ```js
   API_URL: "",
   ```
   Paste your URL between the quotes:
   ```js
   API_URL: "https://script.google.com/macros/s/AKfy.../exec",
   ```
   Click **Commit changes**.
6. Reload your GitHub Pages link after a minute. The badge turns **green "Live"**. The page refreshes itself every 5 minutes, and the 🔄 button refreshes it right away.

> **If you change Code.gs later:** go to **Deploy → Manage deployments → ✏️ → Version: New version → Deploy**. Otherwise the old code keeps running.

---

## Keep the sheet layout stable

The live feed finds the following blocks on `Master_Sheet`. You can add rows, but keep these headings:

| Block | How the script finds it |
|---|---|
| Accommodation venues | A2 downward, until the first empty cell in column A |
| Bus list + riders | Column E rows starting with `BUS-`, with column F as the rider count |
| Food vendors | Column G |
| District-wise allotment | The row where column A = **District Name**, until **Total** |
| Bus × venue | The row where column A = **Bus**, until **Total** |
| Block-wise | AM:AQ until **Total**, then the block product-value table below it |
| Category × district | AR:BH (Nos / Value pairs) |
| Participants | Each district sheet from row 3 (C = stall, D = block, E = SHG, G = member, J = category, Q = stay, R = bed, S = bus), plus `Out side States` and `TRLM-SHG Coordinators` |

---

## Updating the snapshot without Apps Script

If you don't use the live feed, edit `data.js` on GitHub. The numbers are plain text, and each participant is one line in the form `stall|block|SHG|member|category|venue|bed|bus`.

Designed by: Debashish Datta
