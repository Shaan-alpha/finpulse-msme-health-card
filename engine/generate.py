"""FinPulse — synthetic MSME data generator + financial health scoring engine.

Generates a realistic synthetic portfolio of Indian MSMEs with alternate-data
signals (GST, UPI, bank/AA, EPFO) and computes a multidimensional Financial
Health Score (0-900) with pillar breakdowns and reason codes.

Output: ../app/public/portfolio.json  (consumed by the React dashboard)

Free-tools-only: stdlib + numpy. Deterministic via fixed seed.
"""

import json
import math
import random
from pathlib import Path

random.seed(42)

SECTORS = [
    ("Textiles & Apparel", 0.9), ("Food Processing", 1.0), ("Auto Components", 1.1),
    ("Pharma & Chemicals", 1.15), ("Electronics Assembly", 1.05), ("Logistics", 0.95),
    ("Handicrafts", 0.75), ("Agri Trading", 0.85), ("IT Services", 1.2),
    ("Construction Materials", 0.9), ("Retail (Kirana+)", 0.8), ("Packaging", 1.0),
]
STATES = ["Rajasthan", "Maharashtra", "Gujarat", "Tamil Nadu", "Karnataka",
          "Uttar Pradesh", "Delhi NCR", "West Bengal", "Telangana", "Punjab"]
FIRST = ["Shree", "Om", "Laxmi", "Ganga", "Surya", "Vijay", "Amar", "Nav",
         "Bharat", "Royal", "Prime", "Apex", "Uday", "Kiran", "Sarthak"]
SECOND = ["Industries", "Enterprises", "Traders", "Exports", "Fabricators",
          "Agrotech", "Solutions", "Works", "Mills", "Foods", "Textiles", "Udyog"]

MONTHS = ["2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12",
          "2026-01", "2026-02", "2026-03", "2026-04", "2026-05", "2026-06"]


def clamp(v, lo, hi):
    return max(lo, min(hi, v))


def gen_msme(i):
    sector, sector_mult = random.choice(SECTORS)
    # archetype: 0 = healthy, 1 = seasonal-but-sound, 2 = stressed, 3 = thin-file NTC
    archetype = random.choices([0, 1, 2, 3], weights=[38, 25, 22, 15])[0]
    base_rev = random.uniform(4, 260) * sector_mult  # lakhs / month
    age_years = round(random.uniform(0.7, 2.5) if archetype == 3 else random.uniform(1.5, 22), 1)

    growth = {0: 0.012, 1: 0.004, 2: -0.010, 3: 0.018}[archetype] + random.uniform(-0.004, 0.004)
    vol = {0: 0.07, 1: 0.22, 2: 0.16, 3: 0.13}[archetype]

    gst_sales, upi_inflow, cash_balance_days = [], [], []
    bounced, filings_late = 0, 0
    for m, month in enumerate(MONTHS):
        seasonal = 1 + (0.28 * math.sin((m + i) / 12 * 2 * math.pi) if archetype == 1 else 0)
        rev = base_rev * ((1 + growth) ** m) * seasonal * random.uniform(1 - vol, 1 + vol)
        gst_sales.append(round(rev, 2))
        digital_share = clamp(random.gauss({0: 0.55, 1: 0.45, 2: 0.35, 3: 0.62}[archetype], 0.1), 0.05, 0.95)
        upi_inflow.append(round(rev * digital_share, 2))
        cash_balance_days.append(round(clamp(random.gauss({0: 34, 1: 22, 2: 9, 3: 18}[archetype], 6), 1, 90)))
        if archetype == 2 and random.random() < 0.28:
            bounced += 1
        if random.random() < {0: 0.03, 1: 0.10, 2: 0.34, 3: 0.15}[archetype]:
            filings_late += 1

    epfo_employees = 0 if base_rev < 8 else int(clamp(base_rev * random.uniform(0.25, 0.7), 2, 240))
    epfo_regular = archetype != 2 and random.random() > 0.15
    existing_debt = round(base_rev * random.uniform(0.5, {0: 3.5, 1: 4.5, 2: 8.0, 3: 2.0}[archetype]), 1)
    itr_available = archetype != 3 and random.random() > 0.1

    # ---- pillar scores (0-100) ----
    rev_growth = (gst_sales[-1] / max(gst_sales[0], 0.01)) - 1
    p_revenue = clamp(55 + rev_growth * 160 - vol * 60, 5, 98)

    avg_days = sum(cash_balance_days) / len(cash_balance_days)
    p_cashflow = clamp(avg_days * 2.1 - bounced * 9 + (sum(upi_inflow) / max(sum(gst_sales), 0.01)) * 26, 4, 98)

    p_compliance = clamp(92 - filings_late * 10 + (6 if itr_available else -8), 5, 98)

    debt_to_rev = existing_debt / max(sum(gst_sales) / 12, 0.01)
    p_leverage = clamp(95 - debt_to_rev * 11, 5, 98)

    p_stability = clamp(30 + age_years * 3.4 + (12 if epfo_regular else -6) +
                        min(epfo_employees, 60) * 0.25, 5, 98)

    pillars = {
        "revenue": round(p_revenue), "cashflow": round(p_cashflow),
        "compliance": round(p_compliance), "leverage": round(p_leverage),
        "stability": round(p_stability),
    }
    weights = {"revenue": 0.25, "cashflow": 0.25, "compliance": 0.18,
               "leverage": 0.17, "stability": 0.15}
    composite = round(sum(pillars[k] * w for k, w in weights.items()) * 9)  # 0-900

    band = ("Prime" if composite >= 660 else
            "Standard" if composite >= 520 else
            "Watch" if composite >= 380 else "High Risk")

    reasons = []
    if rev_growth > 0.10: reasons.append("Consistent GST-reported revenue growth over 12m")
    if rev_growth < -0.05: reasons.append("Declining GST turnover trend (-{:.0f}% YoY run-rate)".format(abs(rev_growth) * 100))
    if bounced >= 2: reasons.append(f"{bounced} inward cheque/NACH bounces in 12m (AA bank feed)")
    if avg_days < 12: reasons.append("Thin cash buffer: avg balance covers <12 days of outflow")
    if avg_days > 28: reasons.append("Healthy liquidity buffer (>28 days of expenses)")
    if filings_late >= 3: reasons.append(f"{filings_late} delayed GSTR-3B filings in 12m")
    if filings_late == 0: reasons.append("100% on-time GST filing record")
    if debt_to_rev > 6: reasons.append("Elevated leverage vs monthly turnover")
    if not itr_available: reasons.append("No ITR history — scored on alternate data only (NTC)")
    if epfo_regular and epfo_employees > 0: reasons.append(f"Regular EPFO remittance for {epfo_employees} employees")
    if archetype == 1: reasons.append("Seasonal revenue pattern detected; scored on deseasonalised trend")

    eligible_limit = 0
    if band in ("Prime", "Standard"):
        eligible_limit = round((sum(gst_sales) / 12) * (2.2 if band == "Prime" else 1.3), 1)

    return {
        "id": f"MSME-{1000 + i}",
        "name": f"{random.choice(FIRST)} {random.choice(SECOND)}",
        "sector": sector, "state": random.choice(STATES),
        "ageYears": age_years, "ntc": archetype == 3 or not itr_available,
        "months": MONTHS, "gstSales": gst_sales, "upiInflow": upi_inflow,
        "cashDays": cash_balance_days, "bounces": bounced, "lateFilings": filings_late,
        "epfoEmployees": epfo_employees, "existingDebtL": existing_debt,
        "pillars": pillars, "score": composite, "band": band,
        "reasons": reasons[:5], "eligibleLimitL": eligible_limit,
    }


def main():
    portfolio = [gen_msme(i) for i in range(500)]
    bands = {}
    for p in portfolio:
        bands[p["band"]] = bands.get(p["band"], 0) + 1
    ntc_scored = sum(1 for p in portfolio if p["ntc"] and p["band"] in ("Prime", "Standard"))
    meta = {
        "generated": "2026-07-11", "count": len(portfolio), "bands": bands,
        "ntcTotal": sum(1 for p in portfolio if p["ntc"]), "ntcBankable": ntc_scored,
        "weights": {"revenue": 25, "cashflow": 25, "compliance": 18, "leverage": 17, "stability": 15},
    }
    out = Path(__file__).resolve().parents[1] / "app" / "public" / "portfolio.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"meta": meta, "msmes": portfolio}), encoding="utf-8")
    print(f"Wrote {len(portfolio)} MSMEs -> {out}")
    print("Band distribution:", bands)
    print(f"NTC firms scored bankable via alternate data: {ntc_scored}/{meta['ntcTotal']}")


if __name__ == "__main__":
    main()
