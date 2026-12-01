# Xeta — Customer satisfaction in e-commerce

An independent data analysis project using **MySQL, Python, and React** to study how delivery timing, product categories, and sellers relate to customer reviews. It combines a reproducible SQL-to-Python pipeline, an HTML report with Excel-compatible CSV exports, and a simple dashboard for exploring historical orders.

> **Scope:** This is an analysis of the public Olist dataset, not a live order-tracking service. The dashboard searches a small set of historical examples. Practice ratings are saved only in your browser and never enter the analysis.

## Findings

| Measure | Result |
| --- | ---: |
| Source orders | 99,441 |
| Eligible delivered orders with valid dates, items, and a review | 95,824 |
| Orders arriving on time or early | 93.3% |
| 1–2 star rate, on time or early | 9.3% |
| 1–2 star rate, late | 62.4% |

The low-rating rate rises with longer delays: **32.1%** for 1–3 days late, **67.7%** for 4–7 days late, and **79.3%** for 8 or more days late. This supports a practical recommendation: monitor delivery delays alongside low ratings, and investigate categories and sellers with sufficient order volume before deciding where to intervene.

A logistic regression trained on earlier orders and tested on **19,180 later orders** achieved ROC AUC **0.616** using category, seller, item count, price, and freight. Adding observed delivery lateness raised it to **0.696**. This is an **explanatory comparison**: delivery timing is known after purchase. The data is observational, so neither the rate difference nor the model establishes causation.

## Screenshots

| Overview | Analysis |
| --- | --- |
| ![Xeta dashboard overview](docs/screenshots/xeta-overview.jpg) | ![Delivery timing and rating charts](docs/screenshots/xeta-analysis.jpg) |

![Historical order timeline and practice rating](docs/screenshots/xeta-order-example.jpg)

## How it works

```text
Olist CSV files → MySQL tables → one-row-per-order SQL query → Python analysis
                                                        ├→ HTML report + CSV summaries
                                                        └→ React dashboard data
```

The source is the [Olist Brazilian E-Commerce Public Dataset](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce), covering anonymized orders from 2016–2018. Product names are absent, so the dashboard shows product **categories**. The project imports five CSV tables. SQL aggregates line items and chooses the latest valid review before joining them to orders; this prevents multi-item orders or multiple reviews from multiplying records. Python applies eligibility checks, defines a late order as delivery **after the promised calendar date**, calculates grouped rates, and evaluates the models with a chronological train/test split beginning **2018-05-27** for the test period.

Category and seller rankings use single-category or single-seller orders with at least **100 orders** in a group. Their rates are descriptive; group mix and other unmeasured factors may explain part of a difference. Missing or invalid records are excluded from the analysis cohort. The dashboard's example orders are a small sample and do not represent the full dataset.

## Reproduce in VS Code

Requirements: **Python 3.11–3.14**, **Docker Desktop**, and **Node.js 20.19+ or 22.12+**. Open this repository in VS Code and use **Terminal → New Terminal**. The commands below assume macOS or a Unix-like shell.

1. Install Python dependencies and start MySQL.

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   python -m pip install -r requirements.txt
   cp -n .env.example .env
   docker compose up -d --wait
   ```

2. Download the public dataset and run the pipeline.

   ```bash
   mkdir -p data/raw
   curl -fL https://www.kaggle.com/api/v1/datasets/download/olistbr/brazilian-ecommerce -o data/olist.zip
   unzip -n data/olist.zip -d data/raw
   python analyze.py
   ```

   If Kaggle requires sign-in, download the ZIP from the dataset page and extract its CSVs into `data/raw`. A subsequent run can skip the import with `python analyze.py --reuse-db`. The import recreates the five `olist_*` tables, so use the dedicated local database from `compose.yaml`.

3. Open the report or React dashboard in separate terminals.

   ```bash
   python -m http.server 8000 --bind 127.0.0.1 --directory reports
   ```

   Open [the report](http://127.0.0.1:8000/) to inspect detailed rankings and download `category_summary.csv` or `seller_summary.csv` for Excel. For the dashboard, run:

   ```bash
   cd dashboard
   npm install
   npm run dev
   ```

   Open the local URL printed by Vite, usually [localhost:5173](http://localhost:5173/). Search an example such as **#35A972D7**, type **elec** for a category suggestion, or browse the example list. Run `npm run build` in `dashboard/` to verify the production build. Stop the local servers with **Ctrl+C** and MySQL with `docker compose stop`.

## Repository guide

| File | Purpose |
| --- | --- |
| `database.py` | Loads source CSVs into MySQL and configures the connection. |
| `orders.sql` | Produces the order-level analytical dataset. |
| `analyze.py` | Cleans data, measures rates, evaluates models, and exports dashboard data. |
| `report.py` | Renders the HTML report and links to Excel-compatible CSV summaries. |
| `dashboard/src/` | React dashboard and styles. |

The raw dataset, generated reports and dashboard JSON, database files, virtual environment, and local `.env` credentials are ignored by Git. Run `python analyze.py` before starting the dashboard in a fresh clone.

## Possible extensions

- Schedule the pipeline and compare each new cohort with the historical baseline.
- Add an Excel workbook or Power Query view that refreshes from the generated CSVs.
- Explore a grounded AI summary of the report only after the underlying metrics and data checks are stable.
