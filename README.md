# Service Time portal

Dashboard, apartment ledgers, payment entry and discrepancy checks for Service Time (Qaiwan Mirador).
A static site for GitHub Pages: no server and no cost. All data sits in `docs/data.enc.json`, encrypted with AES-256-GCM
(key from the password via PBKDF2-SHA256, 310,000 rounds). Without the password the file is unreadable.

## Code
The site's source is in `src/`. `docs/` holds the production build: run `python3 tools/publish.py` after editing `src/` (needs `npm i terser` once).

## Update the data
1. Update the master workbook (`Service Time - Master Data.xlsx`).
2. `pip install openpyxl cryptography`
3. `ST_PASSWORD='…' python3 tools/build_data.py "Service Time - Master Data.xlsx" docs/data.enc.json`
4. Commit and push. The site updates in about a minute.

Changing the password = rebuilding with a new `ST_PASSWORD`. Devices that ticked "keep me signed in" will be asked again.

## New entries
Staff record receipts on the **New entry** page. They are checked (unknown apartment, month already paid, amount above the fee table,
duplicate receipt no.), saved on that device, and counted at once. **Download for cash book** gives an Excel file to paste into the cash book;
the next data rebuild then includes them.

`schema.sql` describes the same tables for a shared live database (e.g. Supabase) if several staff need to enter payments at once.
