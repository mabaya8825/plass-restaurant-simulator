PLASS RESTAURANT SIMULATOR — The Willow Kitchen & Grill
Version 5.0 | synthetic educational business, not actual financial records

WINDOWS QUICK START
1. Extract this ZIP to G:\My Drive\PLASS Restaurant Simulator (or any folder).
2. Double-click Launch Restaurant Simulator.bat. Python 3.10+ is needed.
   Keep the command window open while viewing the local browser interface.
3. To regenerate all data, use Generate Restaurant Database.bat.
   The generator is deterministic with default seed 8212022. No dependencies.
4. To check the database run: python verify.py

HISTORY
Opening: Jan 1, 2022. Current fifth operating year: 2026.
Dataset includes 2022–2028, with daily seasonality, first-year customer ramp,
second-year stabilization, occasional demand shocks, holidays, inflation,
party sizes, menu items, discounts, refunds, gratuities and tax.
Upscale 45-item menu is priced in 2026 dollars and backcast to opening-year
prices; ingredient costs are also backcast and inflated. Hours are 11 AM–11 PM
Pacific daily. Weekday crews work Mon–Thu and weekend crews Fri–Sun, with
10 AM–6 PM and 3 PM–11 PM shifts; salaried managers keep five-day schedules.
Employee replacement inherits the position schedule. Dine-in special holiday
tip probabilities are distinct; the chance of 100%+ tips is five times higher
than regular days (0.25% vs 0.05%), and 1,000–5,000% remains exceptionally rare.
The UI uses Pacific time, displays open orders and completed receipts up to
the current moment, and closed-day financial statements through yesterday.
Future data is concealed in the interface, not cryptographically private:
anyone with the raw files can inspect all years.

ACCOUNTING
Amounts in data/*.json are integer USD cents. Daily movement and balances are
signed debit-positive / credit-negative. Journal entries are grouped daily;
individual customer sale records reconcile to underlying aggregate postings.
Opening funding comprises $225,000 equity and $240,000 in two separate loans. Additional working-capital loans are generated automatically if cash becomes low.
Fixed asset lots track quantities, purchase invoices, planned replacement,
disposal and replacement links. Book depreciation is straight-line to zero
over assumed useful lives, with replacement at scheduled end; maintenance
events are randomly simulated, not separate machine-specific repair tickets.
Food stock is modeled in dollar value rather than SKU-level quantities.
Payroll is generated from individual employees, work shifts, fixed hourly or
salary compensation, and occasional turnover. The 38 permanent positions are
continuously staffed; departing employees are replaced without expanding headcount.
Hourly overtime is modeled after 40 weekly hours; salary accrues across the year.
Wages and 12% illustrative employer burden accrue daily and settle every 14 days.
Each receipt assigns a server working during the order and payment times. 50% of
the tip goes to the primary server (rounded to cents); the other half is pooled
among other crew working that day, weighted by hours, excluding management.
Tips are distributed daily, not counted as restaurant revenue. No annual wage
raises, employee withholdings, actual tax filing, or statutory payroll reporting
are simulated. Click an employee, then View W-2-style annual earnings statement for separate
annual wage and gratuity sections, monthly totals, and combined earnings.
The employee annual earnings statement is W-2-style educational
information based on wage payment date and daily tip distribution date.
Financials, payroll and loan payment views support custom within-year date ranges.
Tax rates (sales 8%, income 22%) are illustrative, not actual jurisdictional
requirements. This is not a real tax return and does not model tax elections,
tax credits, or legally prescribed depreciation schedules.
Invoices identify fictional suppliers and payroll and tax payments.
Customer table assignments are simulated, not an exact seat-occupancy engine.

APP
Menu shows year-to-date item units, receipt counts, and popularity rank.
Menu & Sales Analysis supports current year, selected dates, or all elapsed years,
category and item filters, daily-average monthly seasonality, and annual history.
All reports stop at the last closed day; item gross sales exclude discounts,
refunds, tax and tips. menu_analytics.py creates per-year compact daily rollups
from receipt files and runs automatically after regeneration.
index.html and app.js provide a mobile-friendly static interface with the
PLASS eucalyptus-style navigation and original generated restaurant photograph.
The interface can be deployed as static files on a host, but this ZIP is a
local prototype; no GitHub deployment, App Manager integration, or production
future-data security is included. Share and PLASS Apps pages are placeholders
until the deployment URL and directory are configured.

FILES
generate.py: standard-library-only database generator
verify.py: integrity and reconciliation checks
payroll.py: employee roster, fixed compensation, time clock, tip and wage logic
test_app.js: Node rendering smoke test (optional)
data/employees.json: roster with employment dates and compensation
data/employees/E-*.json: individual shifts, earnings, tips and pay statements
data/manifest.json: date range, counts, schema metadata
data/daily.json: daily metrics, account movements, balances and events
data/months/YYYY-MM.json: receipt items, vendor invoices, journal entries
data/assets.json: complete fixed asset register
data/loans.json: loan amortization history
data/menu.json: menu, price/cost and popularity weights
restaurant.jpg: generated fictional restaurant interior
