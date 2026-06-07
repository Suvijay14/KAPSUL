# International Finance — Master Reference
**SKEMA Business School** | SKEMA Finance Department

## Executive Summary

International finance examines how firms and investors operate across borders under exchange rate risk, differing interest rates, and regulatory regimes. The course covers FX market mechanics, parity conditions (PPP, IRP, Fisher), balance of payments, and hedging instruments. The fundamental tension: markets are increasingly integrated, but currencies, regulations, and political risks remain distinctly national.

## Module 1 — The Foreign Exchange Market

### Market structure
- **Spot market:** Delivery T+2 (T+1 for USD/CAD). Daily turnover ~$7.5 trillion (BIS Triennial Survey 2022)
- **Forward market:** Contract today for future delivery at agreed rate. Used for hedging.
- **Swap market:** Simultaneous spot + forward transaction. Largest FX segment (~50% of volume)

### Quotation conventions
- **European (indirect):** USD/EUR = 0.92 means 1 USD = 0.92 EUR
- **American (direct):** EUR/USD = 1.09 means 1 EUR = 1.09 USD
- **Cross rates:** EUR/GBP derived from EUR/USD and GBP/USD

### Bid-ask spread
Market makers profit from spread. Major pairs (EUR/USD): 1-2 pips. Exotic pairs: 50-200 pips.

**ECB reference rates:** Published daily at 16:00 CET. EUR/USD is the most traded pair globally (~24% of volume).

## Module 2 — Balance of Payments (BOP)

BOP = Current Account + Capital Account + Financial Account (≈ 0 with statistical discrepancy)

### Current Account components
1. **Trade balance** — Exports minus imports of goods
2. **Services** — Tourism, shipping, IP royalties
3. **Primary income** — Dividends, interest, wages
4. **Secondary income** — Remittances, foreign aid

France current account: typically deficit (-1% to -2% of GDP). Germany surplus (+5-7%). US large deficit (-3%).

### Capital & Financial Account
- FDI (greenfield, M&A)
- Portfolio investment (stocks, bonds)
- Reserve assets (central bank FX holdings)

**Twin deficit hypothesis:** Fiscal deficit + current account deficit correlate (US pattern). Not universal (Germany runs fiscal surplus + CA surplus).

## Module 3 — Parity Conditions

### Purchasing Power Parity (PPP)

**Absolute PPP:** S = P_domestic / P_foreign (same basket of goods)

**Relative PPP:** %ΔS ≈ π_domestic - π_foreign

Example: If French inflation is 2.5% and US inflation is 3.0%, EUR should appreciate ~0.5% against USD.

**Big Mac Index (Economist):** Informal PPP test. EUR/USD implied by Big Mac prices often diverges from market rate — short-run deviations persist for years.

**OECD PPP data:** Used for cross-country GDP comparisons (GDP at PPP vs. nominal). China's GDP at PPP exceeds US; nominal GDP still lower.

### Covered Interest Rate Parity (CIRP)

(1 + r_d) = (F/S) × (1 + r_f)

Where: r_d = domestic rate, r_f = foreign rate, S = spot, F = forward.

**No arbitrage condition:** Forward premium/discount exactly offsets interest differential.

Example: If EUR rate = 3%, USD rate = 5%, EUR/USD forward should trade at premium to offset higher USD yield.

### Uncovered Interest Rate Parity (UIRP)

E[%ΔS] = r_d - r_f

Investors expect currency of high-rate country to depreciate. Empirically weak in short run (carry trade profits), stronger long run.

### International Fisher Effect

Nominal rate differential ≈ expected inflation differential. Links PPP and interest rates.

## Module 4 — Exchange Rate Determination

### Short run: Asset market approach
Exchange rates adjust to equilibrate money demand/supply across countries. Driven by:
- Interest rate differentials (carry trade)
- Risk appetite (safe haven flows to CHF, JPY, USD in crises)
- Central bank intervention

### Medium run: Overshooting model (Dornbusch, 1976)
Prices sticky short run → exchange rate "overshoots" new equilibrium, then gradually adjusts.

### Long run: PPP and productivity
Balassa-Samuelson effect: Productivity gains in tradables → real appreciation in developing economies.

## Module 5 — Transaction, Translation, Economic Exposure

| Type | Definition | Example |
|------|-----------|---------|
| **Transaction** | FX risk on specific contract | Airbus sells aircraft in USD, costs in EUR |
| **Translation** | Consolidation of foreign subs | LVMH Japan earnings converted to EUR |
| **Economic** | Competitive position affected by FX | French wine vs. Chilean wine when EUR weakens |

**Hedging decision framework:**
- Hedge transaction exposure (clear cash flow risk)
- Translation exposure often not hedged (paper gain/loss)
- Economic exposure hardest — requires strategic response (pricing, sourcing)

## Module 6 — Hedging Instruments

### Forward contracts
- Obligation to exchange at agreed rate
- Customized, OTC, no upfront premium
- Formula: Forward = Spot × (1 + r_d×T) / (1 + r_f×T) for simple case

### Currency futures
- Exchange-traded, standardized, daily mark-to-market
- CME EUR/USD futures: €125,000 contract size

### Currency options
- **Call:** Right to buy currency (hedge payables)
- **Put:** Right to sell currency (hedge receivables)
- Premium = insurance cost. Asymmetric payoff.

### Currency swaps
- Exchange principal + interest in two currencies
- Used for long-term hedging and funding optimization

### Natural hedging
- Match revenue and cost currencies
- Operational hedging: diversify production geographically

**Example (SKEMA case):** A French exporter with $10M receivables due in 90 days. EUR/USD spot = 1.08. Forward = 1.07.
- Unhedged: If EUR rises to 1.12, receives €8.93M. If EUR falls to 1.03, receives €9.71M.
- Hedged at forward 1.07: Certainty of €9.35M regardless of spot movement.

## Module 7 — International Capital Budgeting

Discount foreign cash flows at risk-adjusted rate. Methods:

1. **Home currency approach:** Convert FC cash flows to HC using forecast rates, discount at HC WACC
2. **Foreign currency approach:** Discount FC cash flows at FC cost of capital

**Political risk:** Adjust discount rate or cash flows for country risk premium. Sovereign spread over US Treasuries as proxy.

**OECD country risk classifications:** Used by multinationals for hurdle rate adjustments.

## Module 8 — Eurozone Specifics

- **ECB monetary policy:** Deposit facility rate, main refinancing rate, marginal lending rate
- **TARGET2:** Real-time gross settlement system for euro payments
- **Eurobond market:** €8+ trillion outstanding — world's second largest bond market
- **Brexit impact:** GBP volatility increased 30-40%; UK-EU trade friction raised transaction costs

**ECB FX reserves:** ~€850 billion. Intervention rare but signals policy stance.

## Key Formulas

| Formula | Expression |
|---------|-----------|
| Forward (simple) | F = S × (1 + r_d × T/360) / (1 + r_f × T/360) |
| PPP (relative) | %ΔS = π_d - π_f |
| Real exchange rate | q = S × P_f / P_d |
| Cross rate | EUR/GBP = (EUR/USD) / (GBP/USD) |
| Hedging cost | Forward premium/discount = (F - S) / S |

## Data Sources for Analysis

- **World Bank:** GDP growth, inflation, trade (% GDP) by country
- **OECD:** Quarterly GDP, composite leading indicators, FDI flows
- **ECB:** Exchange rates, interest rates, balance of payments (euro area)
- **IMF:** WEO forecasts, COFER (currency composition of reserves), Article IV reports
- **BIS:** FX turnover, cross-border banking statistics

## France Macro Context (reference data)

- France GDP growth: typically 1.0-2.5% (World Bank, annual)
- France inflation: ECB target 2%; historical range 1-3%
- France trade openness: ~65% of GDP
- EUR/USD: most liquid pair; ECB daily reference rate published

## Exam Preparation

1. Calculate forward rate given spot and interest rates (CIRP)
2. Determine if currency is over/undervalued using PPP
3. Design hedging strategy for a multinational with mixed currency exposure
4. Analyze BOP implications of a trade war scenario
5. Evaluate FDI decision incorporating political risk premium

## Glossary

- **Arbitrage:** Riskless profit from price discrepancies
- **Carry trade:** Borrow low-rate currency, invest high-rate currency
- **Clean float:** No central bank intervention
- **Currency board:** Fixed rate with full reserve backing (Hong Kong)
- **Trilemma (Mundell-Fleming):** Cannot simultaneously have fixed FX, free capital flows, and independent monetary policy
