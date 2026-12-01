"""Import the five Olist tables used by the analysis."""

import os
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv
from sqlalchemy import DateTime, Float, Integer, String, URL, create_engine, text

ROOT = Path(__file__).resolve().parent
TABLES = {
    "olist_orders": ("olist_orders_dataset.csv", {
        "order_id": String(32), "order_status": String(20),
        "order_purchase_timestamp": DateTime(),
        "order_approved_at": DateTime(),
        "order_delivered_carrier_date": DateTime(),
        "order_delivered_customer_date": DateTime(),
        "order_estimated_delivery_date": DateTime(),
    }),
    "olist_items": ("olist_order_items_dataset.csv", {
        "order_id": String(32), "seller_id": String(32), "product_id": String(32),
        "price": Float(), "freight_value": Float(),
    }),
    "olist_products": ("olist_products_dataset.csv", {
        "product_id": String(32), "product_category_name": String(100),
    }),
    "olist_categories": ("product_category_name_translation.csv", {
        "product_category_name": String(100), "product_category_name_english": String(100),
    }),
    "olist_reviews": ("olist_order_reviews_dataset.csv", {
        "review_id": String(32), "order_id": String(32), "review_score": Integer(),
        "review_creation_date": DateTime(), "review_answer_timestamp": DateTime(),
    }),
}


def connect():
    load_dotenv(ROOT / ".env")
    return create_engine(URL.create(
        "mysql+pymysql",
        host=os.getenv("MYSQL_HOST", "127.0.0.1"),
        port=int(os.getenv("MYSQL_PORT", "3307")),
        username=os.getenv("MYSQL_USER", "olist"),
        password=os.getenv("MYSQL_PASSWORD", "olist-local-dev"),
        database=os.getenv("MYSQL_DATABASE", "olist_analysis"),
        query={"charset": "utf8mb4"},
    ))


def import_tables(engine, data_dir):
    missing = [file for file, _ in TABLES.values() if not (data_dir / file).is_file()]
    if missing:
        raise SystemExit(f"Missing files in {data_dir}: {', '.join(missing)}")

    for table, (file, types) in TABLES.items():
        dates = [name for name, kind in types.items() if isinstance(kind, DateTime)]
        rows = pd.read_csv(data_dir / file, usecols=list(types), parse_dates=dates)
        rows.to_sql(table, engine, if_exists="replace", index=False,
                    dtype=types, method="multi", chunksize=2000)
        print(f"Imported {len(rows):,} rows into {table}", flush=True)

    with engine.begin() as connection:
        for table, column in (
            ("olist_orders", "order_id"), ("olist_items", "order_id"),
            ("olist_products", "product_id"), ("olist_categories", "product_category_name"),
            ("olist_reviews", "order_id"),
        ):
            connection.execute(text(f"CREATE INDEX lookup_key ON {table} ({column})"))
