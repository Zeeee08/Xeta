-- Summarize items and choose one review before joining back to orders.
WITH item_totals AS (
    SELECT i.order_id,
           COUNT(*) AS item_count,
           SUM(i.price) AS total_price,
           SUM(i.freight_value) AS total_freight,
           CASE WHEN COUNT(DISTINCT i.seller_id) = 1 THEN MIN(i.seller_id)
                ELSE 'Multiple sellers' END AS seller,
           CASE WHEN COUNT(DISTINCT COALESCE(t.product_category_name_english,
                                            p.product_category_name, 'Unknown')) = 1
                THEN MIN(COALESCE(t.product_category_name_english,
                                  p.product_category_name, 'Unknown'))
                ELSE 'Multiple categories' END AS category
    FROM olist_items i
    LEFT JOIN olist_products p ON p.product_id = i.product_id
    LEFT JOIN olist_categories t ON t.product_category_name = p.product_category_name
    GROUP BY i.order_id
),
ranked_reviews AS (
    SELECT order_id, review_score,
           ROW_NUMBER() OVER (PARTITION BY order_id
               ORDER BY review_answer_timestamp DESC, review_creation_date DESC,
                        review_id, review_score) AS review_rank
    FROM olist_reviews
    WHERE review_score BETWEEN 1 AND 5
)
SELECT o.order_id, o.order_status, o.order_purchase_timestamp AS purchased_at,
       o.order_approved_at AS approved_at,
       o.order_delivered_carrier_date AS shipped_at,
       o.order_delivered_customer_date AS delivered_at,
       o.order_estimated_delivery_date AS estimated_at,
       i.item_count, i.total_price, i.total_freight, i.seller, i.category,
       r.review_score
FROM olist_orders o
LEFT JOIN item_totals i ON i.order_id = o.order_id
LEFT JOIN ranked_reviews r ON r.order_id = o.order_id AND r.review_rank = 1
