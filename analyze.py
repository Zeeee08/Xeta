"""Build an order-level analysis and evaluate a logistic regression."""

import argparse
import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sqlalchemy import text

from database import ROOT, connect, import_tables
from report import write_report


def clean_orders(orders):
    if not orders["order_id"].is_unique:
        raise ValueError("The SQL query should return exactly one row per order.")
    eligible = orders["order_status"].eq("delivered")
    eligible &= orders["delivered_at"].ge(orders["purchased_at"])
    eligible &= orders["estimated_at"].notna() & orders["review_score"].notna()
    eligible &= orders["item_count"].gt(0)
    clean = orders.loc[eligible].copy()

    # Olist's promise is a calendar date, so arrival later that day is on time.
    clean["delay_days"] = (
        clean["delivered_at"].dt.normalize() - clean["estimated_at"].dt.normalize()
    ).dt.days
    clean["is_late"] = clean["delay_days"].gt(0).astype(int)
    clean["low_rating"] = clean["review_score"].le(2).astype(int)
    return clean


def compare_groups(orders, column, minimum=1):
    groups = orders.groupby(column, observed=True).agg(
        orders=("order_id", "size"),
        late_rate=("is_late", "mean"),
        low_rate=("low_rating", "mean"),
    )
    return groups.loc[groups["orders"].ge(minimum)]


def fit_models(orders):
    ordered = orders.sort_values("purchased_at")
    cutoff = ordered.iloc[int(len(ordered) * 0.8)]["purchased_at"].normalize()
    train = ordered.loc[ordered["purchased_at"].lt(cutoff)]
    test = ordered.loc[ordered["purchased_at"].ge(cutoff)]
    category_and_seller = ["category", "seller"]
    numeric = ["item_count", "total_price", "total_freight"]
    results = []
    for label, use_delay in (("Order details", False), ("Order details + late delivery", True)):
        features = [
            ("details", StandardScaler(), numeric),
            ("groups", OneHotEncoder(min_frequency=100, handle_unknown="infrequent_if_exist"),
             category_and_seller),
        ]
        if use_delay:
            features.append(("late", "passthrough", ["is_late"]))
        model = make_pipeline(ColumnTransformer(features), LogisticRegression(max_iter=1000))
        model.fit(train, train["low_rating"])
        probabilities = model.predict_proba(test)[:, 1]
        results.append((label, roc_auc_score(test["low_rating"], probabilities),
                        average_precision_score(test["low_rating"], probabilities)))

    late_coefficient = model.named_steps["logisticregression"].coef_[0, -1]
    return {
        "results": results,
        "odds_ratio": float(np.exp(late_coefficient)),
        "cutoff": cutoff.date(),
        "test_count": len(test),
        "baseline": test["low_rating"].mean(),
    }


def export_dashboard(orders, clean, categories, delays, model):
    """Export a small browsable set of public orders and full-dataset charts."""
    status_labels = {
        "created": "Preparing", "approved": "Preparing", "processing": "Preparing",
        "invoiced": "Preparing", "shipped": "Shipped", "delivered": "Delivered",
        "canceled": "Canceled", "unavailable": "Unavailable",
    }
    orders = orders.assign(tracking_status=orders["order_status"].map(status_labels).fillna("Unknown"))
    sample = orders.sort_values(["purchased_at", "order_id"], ascending=[False, True]).copy()
    sample["sample_rank"] = sample.groupby("tracking_status", sort=False).cumcount()
    sample = sample.loc[sample["sample_rank"].lt(6)].sort_values("sample_rank", kind="stable")

    def day(value):
        return value.date().isoformat() if pd.notna(value) else None

    tracking_orders = [{
        "id": row.order_id,
        "status": row.tracking_status,
        "category": row.category if pd.notna(row.category) else "Unknown",
        "items": int(row.item_count) if pd.notna(row.item_count) else None,
        "price": float(row.total_price) if pd.notna(row.total_price) else None,
        "purchased": day(row.purchased_at),
        "approved": day(row.approved_at),
        "shipped": day(row.shipped_at),
        "delivered": day(row.delivered_at),
        "estimated": day(row.estimated_at),
        "originalRating": int(row.review_score) if pd.notna(row.review_score) else None,
    } for row in sample.itertuples()]

    data = {
        "orders": tracking_orders,
        "sourceOrders": len(orders),
        "onTimeRate": 1 - float(clean["is_late"].mean()),
        "averageRating": float(clean["review_score"].mean()),
        "ratedOrders": len(clean),
        "ratingCounts": [int(clean["review_score"].eq(score).sum()) for score in range(1, 6)],
        "timingCounts": [int(clean["is_late"].eq(value).sum()) for value in (0, 1)],
        "lateLowRatingRate": float(clean.loc[clean["is_late"].eq(1), "low_rating"].mean()),
        "onTimeLowRatingRate": float(clean.loc[clean["is_late"].eq(0), "low_rating"].mean()),
        "categorySummary": [
            {"name": name, "orders": int(row.orders), "lowRate": float(row.low_rate)}
            for name, row in categories.nlargest(5, "orders").iterrows()
        ],
        "delaySummary": [
            {"name": str(name), "orders": int(row.orders), "lowRate": float(row.low_rate)}
            for name, row in delays.iterrows()
        ],
        "model": {
            "detailsAuc": model["results"][0][1],
            "deliveryAuc": model["results"][1][1],
            "testOrders": model["test_count"],
            "cutoff": model["cutoff"].isoformat(),
        },
    }
    target = ROOT / "dashboard" / "public" / "analysis.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(data, allow_nan=False), encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data-dir", type=Path, default=ROOT / "data" / "raw")
    parser.add_argument("--reuse-db", action="store_true", help="Skip importing the CSVs.")
    args = parser.parse_args()

    engine = connect()
    try:
        if not args.reuse_db:
            import_tables(engine, args.data_dir)
        with engine.connect() as connection:
            orders = pd.read_sql_query(
                text((ROOT / "orders.sql").read_text()), connection,
                parse_dates=["purchased_at", "approved_at", "shipped_at", "delivered_at", "estimated_at"],
            )
    finally:
        engine.dispose()

    clean = clean_orders(orders)
    clean["delay_group"] = pd.cut(
        clean["delay_days"], [-float("inf"), -1, 0, 3, 7, float("inf")],
        labels=["Early", "On promise date", "1–3 days late", "4–7 days late", "8+ days late"],
    )
    categories = compare_groups(clean.loc[clean["category"].ne("Multiple categories")],
                                "category", minimum=100).drop("Unknown", errors="ignore")
    sellers = compare_groups(clean.loc[clean["seller"].ne("Multiple sellers")],
                             "seller", minimum=100)
    output = ROOT / "reports"
    output.mkdir(exist_ok=True)
    for name, table in (("category_summary", categories), ("seller_summary", sellers)):
        table.sort_values("low_rate", ascending=False).to_csv(output / f"{name}.csv")
    timing = compare_groups(clean, "is_late")
    delays = compare_groups(clean, "delay_group")
    model = fit_models(clean)
    report = write_report(output, len(orders), clean, timing, delays, categories, sellers, model)
    export_dashboard(orders, clean, categories, delays, model)
    print(f"Analyzed {len(clean):,} of {len(orders):,} orders.")
    print(f"Report: {report}")


if __name__ == "__main__":
    main()
