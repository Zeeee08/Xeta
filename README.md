# Olist delivery delays and customer reviews

This bachelor’s data analysis project asks whether delivery delays, product
categories and sellers are associated with 1–2 star reviews. It uses the
[Brazilian E-Commerce Public Dataset published by Olist](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce).

MySQL joins five CSV tables into one row per order. Python cleans the results,
compares low-rating rates and fits logistic regression. The HTML report contains
the results, a chart and downloadable category and seller summaries.

## Run from VS Code on macOS

Open the project folder in VS Code, then open **Terminal → New Terminal**.
Use Python 3.11–3.14. For a fresh setup, install and start Docker Desktop
before the database step.

1. Create a Python environment and install the dependencies.

   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   python -m pip install -r requirements.txt
   ```

2. Start a local MySQL database with Docker Compose. If a MySQL instance is
   already listening on port 3307 for this project, use that instance and
   check the settings in `.env.example`.

   ```bash
   cp -n .env.example .env
   docker compose up -d --wait
   ```

   With a different existing MySQL instance, create a dedicated database and
   give the project user privileges on that database. Set the connection
   details in `.env`. The importer recreates its five `olist_*` tables
   each time it runs.

3. Download and unpack the dataset.

   ```bash
   mkdir -p data/raw
   curl -fL https://www.kaggle.com/api/v1/datasets/download/olistbr/brazilian-ecommerce -o data/olist.zip
   unzip -n data/olist.zip -d data/raw
   ```

   If Kaggle prompts for sign-in, download the ZIP from the dataset page and
   extract it into `data/raw`.

4. Build and view the report.

   ```bash
   python analyze.py
   python -m http.server 8000 --bind 127.0.0.1 --directory reports
   ```

   Open [the local report](http://127.0.0.1:8000/) in your browser. Stop the
   report server with **Ctrl+C**. After the first import you can rebuild the
   report with `python analyze.py --reuse-db`. Use `docker compose stop`
   to stop the Docker database while keeping its imported data.

## Read the code

- `database.py` imports the CSVs and configures the MySQL connection.
- `orders.sql` groups items and picks the latest valid review before joining.
- `analyze.py` creates the analysis cohort, calculates group rates and tests
  logistic regression on later orders.
- `report.py` generates `reports/index.html`.

Low ratings are 1 or 2 stars. Late delivery means arrival after the promised
calendar date. The sample includes delivered orders with valid dates, items
and a review. Rankings cover single-category or single-seller orders with
at least 100 orders per group. Odds ratios describe associations in this
dataset. Delivery timing is available after purchase.

## Push changes to GitHub

The configured remote for this workspace is
[Zeeee08/Xeta](https://github.com/Zeeee08/Xeta).
Run the following in the VS Code terminal after signing in to GitHub.

```bash
git status
git remote -v
git add .gitignore .env.example compose.yaml requirements.txt database.py orders.sql analyze.py report.py README.md
git diff --cached --stat
git commit -m "Build Olist delivery and ratings analysis"
git push -u origin main
```

The raw dataset, generated reports, local database files, virtual environment
and `.env` credentials are ignored by Git.
