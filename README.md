# Xeta · E-commerce customer satisfaction analysis

Xeta is a first-semester project using MySQL, Python and React to investigate
how delivery delays, product categories and sellers relate to customer reviews
in e-commerce. The dashboard visualizes the analysis and lets visitors inspect
historical example orders. The repeatable pipeline also exports CSV summaries
that open in Excel.

## Results

The source contains 99,441 orders. The analysis uses 95,824 delivered orders
with usable dates, item data and a review. Late orders received 1–2 stars
62.4% of the time, versus 9.3% for orders delivered on time or early. In a
test on later orders, adding delivery lateness increased the logistic model's
ROC AUC from 0.616 to 0.696. These are associations in historical data.
Delivery lateness is known after purchase, so the second model is an
explanatory comparison.

## Screenshots

### Order search

![Xeta overview and example order search](docs/screenshots/xeta-overview.jpg)

### Delivery timeline and ratings

![An example order with delivery milestones and a practice rating form](docs/screenshots/xeta-order-example.jpg)

### Delivery insights

![Xeta charts for delivery timing, ratings, product categories and model results](docs/screenshots/xeta-analysis.jpg)

## About the data

The [Olist Brazilian E-Commerce Public Dataset](https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce)
contains anonymized orders from 2016–2018. Product names are not available in
the data, so the interface displays product categories.

MySQL joins orders, items, products, categories and reviews. The SQL aggregates
items before joining and selects one review per order, preventing multi-item
orders from inflating metrics. Python filters records with missing or invalid
values, defines lateness by the promised calendar date, calculates category
and seller rates, and trains logistic regression using a chronological split.
The HTML report and CSV files provide an independent view of the results.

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

## Run the React dashboard

Try order `35A972D7`, or type `elec` to see the Electronics suggestion.
You can use the short number from the order list or copy the full number from
the delivery timeline. The tracker covers a historical sample. Practice ratings
and comments are stored in the current browser.

Use Node.js 20.19+ or 22.12+. From the project root, after running the Python
analysis above, open a second VS Code terminal and run:

```bash
cd dashboard
npm install
npm run dev
```

Open [localhost:5173](http://localhost:5173/). Use `npm run build` in the
same directory to create a production build. The Python pipeline writes
`dashboard/public/analysis.json` with up to six historical examples per
status and aggregate chart data. Run `python analyze.py` once if your database
was imported before the approval and shipping timestamps were added. Rerun
`python analyze.py --reuse-db` after updating the database, then refresh
the dashboard. Rebuild if you are serving the production build.

## Read the code

- `database.py` imports the CSVs and configures the MySQL connection.
- `orders.sql` groups items and picks the latest valid review before joining.
- `analyze.py` creates the analysis cohort, calculates group rates and tests
  logistic regression on later orders.
- `report.py` generates `reports/index.html`.
- `dashboard/src/main.jsx` renders the Xeta dashboard and example order tracker.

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
git add .gitignore .env.example compose.yaml requirements.txt database.py orders.sql analyze.py report.py README.md dashboard docs/screenshots
git diff --cached --stat
git commit -m "Improve Xeta customer satisfaction analysis"
git push -u origin main
```

The raw dataset, generated reports, local database files, virtual environment
and `.env` credentials are ignored by Git.
