"""Render a self-contained HTML report from the analysis results."""

from html import escape


def ranking_table(groups, label):
    rows = []
    for name, row in groups.nlargest(10, "low_rate").iterrows():
        name = escape(str(name))
        if label == "Seller":
            name = f'<code title="{name}">{name[:8]}…</code>'
        else:
            name = name.replace("_", " ").capitalize()
        rows.append(f"<tr><td>{name}</td><td>{row.orders:,.0f}</td>"
                    f"<td>{row.late_rate:.1%}</td><td>{row.low_rate:.1%}</td></tr>")
    return (
        f'<div class="scroll"><table><thead><tr><th scope="col">{label}</th>'
        '<th scope="col">Orders</th><th scope="col">Late</th>'
        f'<th scope="col">Low-rated</th></tr></thead><tbody>{"".join(rows)}</tbody></table></div>'
    )


def write_report(output, raw_count, orders, timing, delays, categories, sellers, model):
    on_time, late = timing.loc[0], timing.loc[1]
    bars = "".join(
        f'<div class="bar-row"><span>{escape(str(label))} <small>({row.orders:,.0f})</small></span>'
        f'<div class="track" aria-hidden="true"><div style="width:{row.low_rate:.2%}"></div></div>'
        f'<strong>{row.low_rate:.1%}</strong></div>'
        for label, row in delays.iterrows()
    )
    scores = "".join(f"<tr><td>{label}</td><td>{auc:.3f}</td><td>{ap:.3f}</td></tr>"
                     for label, auc, ap in model["results"])
    report = output / "index.html"
    report.write_text(f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Delivery delays and customer reviews | Olist analysis</title>
<style>
* {{ box-sizing: border-box }}
body {{ margin: 0; background: #f4f4ed; color: #182b26; font: 16px/1.55 system-ui, sans-serif }}
main {{ max-width: 1080px; padding: 48px 24px; margin: auto }}
header {{ border-top: 5px solid #286453; padding-top: 18px }}
h1 {{ font: 700 clamp(2.3rem, 6vw, 4.2rem)/1 Georgia, serif; margin: 12px 0 }}
h2 {{ font: 700 1.65rem Georgia, serif; margin: 0 0 12px }}
p {{ max-width: 74ch }}
.eyebrow {{ color: #286453; font-weight: 700 }}
.grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 370px), 1fr)); gap: 16px }}
.metrics {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(135px, 1fr)); gap: 12px }}
.metric, section {{ background: white; border: 1px solid #d5ded6; border-radius: 12px; padding: 20px }}
.metric strong {{ display: block; font-size: 1.8rem; color: #20634f }}
section {{ margin-top: 16px }}
.bar-row {{ display: grid; grid-template-columns: 160px minmax(25px, 1fr) 56px; gap: 8px; align-items: center; margin: 9px 0 }}
.track {{ height: 12px; border-radius: 20px; background: #edf2eb; overflow: hidden }}
.track div {{ height: 100%; background: #348069; border-radius: 20px }}
small {{ color: #475b51 }}
table {{ border-collapse: collapse; width: 100% }}
.scroll {{ overflow: auto }}
th, td {{ border-bottom: 1px solid #e1e9e3; padding: 7px; text-align: right }}
th:first-child, td:first-child {{ text-align: left; overflow-wrap: anywhere }}
a {{ color: #20634f }}
@media (max-width: 480px) {{ main {{ padding: 24px 12px }} .bar-row {{ grid-template-columns: 112px 1fr 48px; font-size: .85rem }} }}
</style>
</head>
<body><main>
<header>
<div class="eyebrow">Independent data analysis · Olist marketplace</div>
<h1>Delivery delays and customer reviews</h1>
<p>Among reviewed, delivered orders, {late.low_rate:.1%} of late orders received 1–2 stars,
compared with {on_time.low_rate:.1%} of orders that arrived on time or early.
That is a gap of {(late.low_rate - on_time.low_rate) * 100:.1f} percentage points.</p>
</header>
<div class="metrics">
<div class="metric"><strong>{raw_count:,}</strong>Source orders</div>
<div class="metric"><strong>{len(orders):,}</strong>Analyzed orders</div>
<div class="metric"><strong>{orders.is_late.mean():.1%}</strong>Arrived late</div>
<div class="metric"><strong>{orders.low_rating.mean():.1%}</strong>Received 1–2 stars</div>
</div>
<section>
<h2>Low-rating rate by delivery timing</h2>
<p>Each row shows the share of orders receiving 1–2 stars. Counts appear in parentheses.</p>
{bars}
</section>
<div class="grid">
<section><h2>Product categories</h2>
<p>Highest low-rating rates among single-category groups with at least 100 orders.</p>
{ranking_table(categories, "Category")}
<p><a href="category_summary.csv">Download category summary</a></p></section>
<section><h2>Sellers</h2>
<p>Highest low-rating rates among single-seller groups with at least 100 orders.</p>
{ranking_table(sellers, "Seller")}
<p><a href="seller_summary.csv">Download seller summary</a></p></section>
</div>
<section>
<h2>Logistic regression</h2>
<p>The models were trained on earlier orders and tested on {model["test_count"]:,} orders placed
on or after {model["cutoff"]}. Both models use category, seller, item count, price and freight.
The second also uses late delivery, which is observed after purchase.</p>
<div class="scroll"><table>
<thead><tr><th scope="col">Model</th><th scope="col">ROC AUC</th><th scope="col">Average precision</th></tr></thead>
<tbody><tr><td>Constant score baseline</td><td>0.500</td><td>{model["baseline"]:.3f}</td></tr>{scores}</tbody>
</table></div>
<p>The fitted model estimates {model["odds_ratio"]:.2f}× the odds of a low rating for late
orders at the same modeled values of the other features. This is an observational association.</p>
</section>
<section>
<h2>How orders were counted</h2>
<p>MySQL combines five CSV tables into one row per order, using the latest valid review when
an order has more than one. The analysis includes delivered orders with valid dates, a review
and item data. An order is late if it arrives after the promised calendar date. Orders spanning
multiple sellers or categories use separate buckets in the model. Seller and category rankings
are descriptive and may reflect differences in the kinds of orders each group handles.</p>
<p><a href="https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce">Olist dataset source</a></p>
</section>
</main></body></html>
""", encoding="utf-8")
    return report
