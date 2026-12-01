import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  BarChart3, CalendarDays, Check, ChevronDown, CircleCheck, ClipboardList, Copy, Package,
  PackageCheck, Search, Star, Truck,
} from 'lucide-react'
import './styles.css'

const number = new Intl.NumberFormat('en-US')
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })
const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const fullDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const formatDate = (value, formatter = fullDate) => value ? formatter.format(new Date(value)) : 'Unavailable'
const percent = value => `${(value * 100).toFixed(1)}%`
const categoryName = name => name === 'Unknown' ? 'Category unavailable'
  : name.replaceAll('_', ' ').replace(/^./, letter => letter.toUpperCase())
const ratingKey = 'xeta-practice-ratings-v1'
const pageSize = 5

function Status({ status }) {
  return <span className={`status status-${status.toLowerCase()}`}><i aria-hidden="true" />{status}</span>
}

function findOrders(orders, query, status) {
  const match = query.trim().toLowerCase().replace(/^#\s*/, '')
  return orders.filter(order =>
    (!status || order.status === status) &&
    (!match || order.id.includes(match) || categoryName(order.category).toLowerCase().includes(match))
  )
}

function OrderSearch({ orders, query, onChange, onSearch }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const term = query.trim().toLowerCase()
  const categories = [...new Set(orders
    .map(order => order.category)
    .filter(category => !['Unknown', 'Multiple categories'].includes(category))
    .map(categoryName))]
  const suggestions = term.length >= 2
    ? categories.filter(category => category.toLowerCase().includes(term)).sort().slice(0, 5)
    : []
  const expanded = open && suggestions.length > 0

  function choose(value) {
    setOpen(false)
    setActive(-1)
    onSearch(value)
  }

  function handleKeys(event) {
    if (event.key === 'Escape' && expanded) {
      event.preventDefault()
      setOpen(false)
      setActive(-1)
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && suggestions.length) {
      event.preventDefault()
      setOpen(true)
      setActive(index => event.key === 'ArrowDown'
        ? (index + 1) % suggestions.length
        : index <= 0 ? suggestions.length - 1 : index - 1)
    } else if (event.key === 'Enter' && expanded && active >= 0) {
      event.preventDefault()
      choose(suggestions[active])
    }
  }

  return <form className="search" role="search" onSubmit={event => {
    event.preventDefault()
    choose(query)
  }}>
    <Search size={20} aria-hidden="true" />
    <input type="text" inputMode="search" role="combobox" aria-label="Order number or product category"
      aria-describedby="order-search-help" aria-autocomplete="list" aria-expanded={expanded}
      aria-controls={expanded ? 'category-suggestions' : undefined}
      aria-activedescendant={expanded && active >= 0 ? `category-option-${active}` : undefined}
      autoComplete="off" placeholder="Order number or category" value={query}
      onFocus={() => setOpen(true)} onBlur={() => { setOpen(false); setActive(-1) }}
      onKeyDown={handleKeys} onChange={event => {
        onChange(event.target.value)
        setOpen(true)
        setActive(-1)
      }} />
    <button type="submit" disabled={!orders.length}>Search</button>
    {expanded && <ul className="suggestions" id="category-suggestions" role="listbox" aria-label="Product categories">
      {suggestions.map((category, index) => <li key={category} id={`category-option-${index}`}
        role="option" aria-selected={active === index} onPointerDown={event => event.preventDefault()}
        onClick={() => choose(category)}>
        <Package size={16} aria-hidden="true" />{category}
      </li>)}
    </ul>}
  </form>
}

function OrderList({ filtered, statuses, selectedId, onSelect, status, setStatus, page, setPage }) {
  return <section className="card order-list" aria-labelledby="orders-title">
    <div className="card-heading">
      <div>
        <h2 id="orders-title" tabIndex={-1}>Example orders</h2>
        <p>The code starting with # is the order number.</p>
      </div>
      <label className="select">
        <select aria-label="Filter by status" value={status} onChange={event => {
          setStatus(event.target.value)
          setPage(0)
        }}>
          <option value="">All statuses</option>
          {statuses.map(value => <option key={value}>{value}</option>)}
        </select>
        <ChevronDown size={16} aria-hidden="true" />
      </label>
    </div>
    <ul className="orders">
      {filtered.slice(page * pageSize, (page + 1) * pageSize).map(order =>
        <li key={order.id}>
          <button className="order-row" aria-pressed={selectedId === order.id} onClick={() => onSelect(order.id)}>
            <span className="order-icon"><Package size={19} aria-hidden="true" /></span>
            <span className="order-name">
              <strong>{categoryName(order.category)}</strong>
              <small>#{order.id.slice(0, 8).toUpperCase()} · {formatDate(order.purchased, shortDate)}</small>
            </span>
            <Status status={order.status} />
          </button>
        </li>
      )}
    </ul>
    {!filtered.length && <p className="empty" role="status">No example orders match. Try another ID, category, or status.</p>}
    <div className="pagination">
      <span aria-live="polite">{filtered.length ? `${page * pageSize + 1}–${Math.min((page + 1) * pageSize, filtered.length)} of ${filtered.length}` : '0 orders'}</span>
      <div>
        <button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
        <button disabled={(page + 1) * pageSize >= filtered.length} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  </section>
}

function RatingForm({ order, saved, saveRating }) {
  const [stars, setStars] = useState(saved?.stars ?? 0)
  const [comment, setComment] = useState(saved?.comment ?? '')
  const [message, setMessage] = useState('')
  const dirty = stars !== (saved?.stars ?? 0) || comment !== (saved?.comment ?? '')
  const delivered = order.status === 'Delivered'

  return <section className="rating" aria-labelledby="rating-title">
    <h3 id="rating-title">Delivery rating</h3>
    <p>{order.originalRating === null ? 'No original customer rating.' : `Original customer rating: ${order.originalRating} out of 5 stars.`} Your practice rating does not change the analysis.</p>
    {delivered ? <form onSubmit={event => {
      event.preventDefault()
      if (stars && dirty) setMessage(saveRating(order.id, { stars, comment }) ? 'Your practice rating was saved.' : 'This browser could not save your rating.')
    }}>
      <fieldset>
        <legend>Your practice rating</legend>
        <div className="stars">
          {[1, 2, 3, 4, 5].map(value => <label key={value} className={value <= stars ? 'filled' : ''}>
            <input type="radio" name="stars" value={value} checked={value === stars} onChange={() => {
              setStars(value)
              setMessage('')
            }} aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`} />
            <Star size={24} aria-hidden="true" />
          </label>)}
        </div>
      </fieldset>
      <textarea aria-label="Optional rating comment" placeholder="Add a comment (optional)" maxLength={300}
        value={comment} onChange={event => { setComment(event.target.value); setMessage('') }} />
      <div className="rating-actions">
        <button className="primary" disabled={!stars || !dirty}>Save rating</button>
        {saved && <button className="secondary" type="button" onClick={() => {
          if (saveRating(order.id, null)) {
            setStars(0)
            setComment('')
            setMessage('Your practice rating was removed.')
          } else {
            setMessage('This browser could not remove your rating.')
          }
        }}>Remove rating</button>}
        <small>Saved in this browser.</small>
      </div>
      <span className="saved" role="status">{message}</span>
    </form> : <p>A practice rating is available after delivery.</p>}
  </section>
}

function OrderNumber({ id }) {
  const [message, setMessage] = useState('')

  async function copyNumber() {
    try {
      await navigator.clipboard.writeText(id)
      setMessage('Order number copied.')
    } catch {
      setMessage('Select the order number to copy it manually.')
    }
  }

  return <div className="full-id">
    <dt>Full order number</dt>
    <dd><code>{id}</code><button type="button" className="copy-number" onClick={copyNumber}>
      <Copy size={14} aria-hidden="true" /> Copy number
    </button></dd>
    <span role="status">{message}</span>
  </div>
}

function OrderDetails({ order, saved, saveRating }) {
  const steps = [
    ['Order placed', order.purchased, ClipboardList],
    ['Payment approved', order.approved, CircleCheck],
    ['Shipped', order.shipped, Truck],
    ['Delivered', order.delivered, PackageCheck],
  ]
  const ended = ['Canceled', 'Unavailable'].includes(order.status)
  const timing = order.delivered && order.estimated
    ? order.delivered > order.estimated ? 'Delivered late' : 'Delivered on time'
    : null

  return <section id="tracking-details" className="card tracking" aria-labelledby="tracking-title">
    <div className="card-heading">
      <div><p className="order-reference">ORDER #{order.id.slice(0, 8).toUpperCase()}</p>
        <h2 id="tracking-title" tabIndex={-1}>Delivery timeline</h2></div>
      <Status status={order.status} />
    </div>
    <div className="shipment">
      <CalendarDays size={19} aria-hidden="true" />
      <div><small>Estimated delivery</small><strong>{formatDate(order.estimated)}</strong></div>
      {timing && <span className={`delivery-label ${timing.endsWith('late') ? 'is-late' : ''}`}>{timing}</span>}
    </div>
    <ol className="timeline">
      {steps.map(([label, day, Icon]) => <li key={label} className={day ? 'complete' : ''}>
        <span className="step-icon"><Icon size={16} aria-hidden="true" /></span>
        <div><strong>{label}</strong><small>{day ? formatDate(day) : ended ? 'Not recorded' : 'No date recorded'}</small></div>
        {day && <Check className="step-check" size={17} aria-label="Recorded" />}
      </li>)}
    </ol>
    <dl className="order-facts">
      <div><dt>Items</dt><dd>{order.items ?? 'Unavailable'}</dd></div>
      <div><dt>Item subtotal</dt><dd>{order.price === null ? 'Unavailable' : money.format(order.price)}</dd></div>
      <OrderNumber key={order.id} id={order.id} />
    </dl>
    <RatingForm key={order.id} order={order} saved={saved} saveRating={saveRating} />
  </section>
}

function Insights({ data }) {
  const peak = Math.max(...data.ratingCounts)
  return <section id="insights" aria-labelledby="insights-title">
    <div className="section-title"><h2 id="insights-title">Customer satisfaction analysis</h2>
      <p>Based on {number.format(data.ratedOrders)} delivered Olist orders with usable dates, item data, and reviews.</p></div>
    <div className="insight-callout">
      <strong>Late delivery is linked with lower satisfaction</strong>
      <span>{percent(data.lateLowRatingRate)} of late orders received 1–2 stars, compared with {percent(data.onTimeLowRatingRate)} of orders delivered on time or early.</span>
    </div>
    <div className="insight-grid">
      <article className="card chart-card">
        <h3>Did orders arrive on time?</h3>
        <div className="donut-layout">
          <div className="donut" style={{ '--on-time': percent(data.onTimeRate) }}>
            <div><strong>{percent(data.onTimeRate)}</strong><small>on time or early</small></div>
          </div>
          <ul className="legend">
            {['On time or early', 'Late'].map((label, index) => <li key={label}>
              <i className={index === 0 ? 'on-time' : 'late'} aria-hidden="true" />
              <span>{label}</span><strong>{number.format(data.timingCounts[index])}</strong>
            </li>)}
          </ul>
        </div>
      </article>
      <article className="card chart-card">
        <h3>How did customers rate orders?</h3>
        <ul className="rating-chart">
          {[5, 4, 3, 2, 1].map(score => <li key={score}>
            <span>{score} <Star size={13} aria-label="stars" /></span>
            <span className="chart-track" aria-hidden="true"><i style={{ width: percent(data.ratingCounts[score - 1] / peak) }} /></span>
            <strong>{number.format(data.ratingCounts[score - 1])}</strong>
          </li>)}
        </ul>
      </article>
      <article className="card chart-card">
        <h3>Low ratings by delivery delay</h3>
        <p>Share of orders with 1–2 stars in each arrival group.</p>
        <ul className="analysis-bars">{data.delaySummary.map(row =>
          <li key={row.name}><span>{row.name}</span><div className="chart-track" aria-hidden="true"><i style={{width: percent(row.lowRate)}} /></div><strong>{percent(row.lowRate)}</strong></li>
        )}</ul>
      </article>
      <article className="card chart-card">
        <h3>Most ordered categories</h3>
        <p>Low-rating rate among single-category orders.</p>
        <ul className="analysis-bars">{data.categorySummary.map(row =>
          <li key={row.name}><span>{categoryName(row.name)}</span><div className="chart-track" aria-hidden="true"><i style={{width: percent(row.lowRate)}} /></div><strong>{percent(row.lowRate)}</strong></li>
        )}</ul>
      </article>
    </div>
    <div className="card methods-card">
      <h3>What the model adds</h3>
      <p>A logistic regression trained on earlier orders and tested on {number.format(data.model.testOrders)} later orders improved its ROC AUC from {data.model.detailsAuc.toFixed(3)} to {data.model.deliveryAuc.toFixed(3)} when delivery lateness was included. This measures association after delivery, not a causal effect or a prediction available at checkout.</p>
      <p><strong>Practical next step:</strong> monitor late delivery and low-rating rates together, then review categories and sellers with enough orders to investigate. The SQL and Python pipeline regenerates these summaries as Excel-compatible CSV files.</p>
    </div>
  </section>
}

function App() {
  const [data, setData] = useState(null)
  const [error, setError] = useState(false)
  const [selectedId, setSelectedId] = useState('')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(0)
  const [ratings, setRatings] = useState(() => {
    try { return JSON.parse(localStorage.getItem(ratingKey)) ?? {} }
    catch { return {} }
  })

  useEffect(() => {
    const controller = new AbortController()
    fetch(`${import.meta.env.BASE_URL}analysis.json`, { signal: controller.signal, cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error('Analysis unavailable')
        return response.json()
      })
      .then(result => {
        if (!result.orders?.length) throw new Error('Tracking data unavailable')
        setData(result)
        setSelectedId((result.orders.find(order => order.status === 'Delivered') ?? result.orders[0]).id)
      })
      .catch(error => { if (error.name !== 'AbortError') setError(true) })
    return () => controller.abort()
  }, [])

  function saveRating(id, rating) {
    const updated = { ...ratings }
    if (rating) updated[id] = rating
    else delete updated[id]
    try { localStorage.setItem(ratingKey, JSON.stringify(updated)) }
    catch { return false }
    setRatings(updated)
    return true
  }

  const orders = data?.orders ?? []
  const statuses = [...new Set(orders.map(order => order.status))].sort()
  const filtered = findOrders(orders, query, status)
  const selectedOrder = filtered.find(order => order.id === selectedId)
  const example = orders.find(order => order.status === 'Delivered')?.id.slice(0, 8).toUpperCase()

  function runSearch(searchText) {
    const matches = findOrders(orders, searchText, '')
    setQuery(searchText)
    setStatus('')
    setPage(0)
    const order = searchText.trim() && matches.length === 1 ? matches[0] : null
    if (order) setSelectedId(order.id)
    requestAnimationFrame(() => {
      document.getElementById(order ? 'tracking-title' : 'orders-title')?.focus()
    })
  }

  return <>
    <header className="site-header">
      <div className="shell">
        <a className="brand" href="#overview"><span><Package size={21} aria-hidden="true" /></span> Xeta</a>
        <nav aria-label="Main navigation"><a href="#insights"><BarChart3 size={16} aria-hidden="true" /> Analysis</a><a href="#orders">Example orders</a></nav>
      </div>
    </header>
    <main className="shell" id="overview">
      <section className="hero">
        <div className="hero-content">
          <h1>Customer satisfaction in e-commerce</h1>
          <p>Explore how delivery performance and product categories relate to customer reviews, then inspect historical example orders.</p>
          <OrderSearch orders={orders} query={query} onSearch={runSearch} onChange={value => {
            setQuery(value); setStatus(''); setPage(0)
          }} />
          <div className="search-help" id="order-search-help">
            Search the historical examples below by order number or product category. This is a data exploration demo, not live tracking.
            {example && <div className="demo-links">
              <button className="search-example" onClick={() => runSearch(example)}>Try order #{example}</button>
              <a href="#orders">Browse demo orders</a>
            </div>}
          </div>
          {data && query.trim() && <div className="search-feedback" role="status">
            {filtered.length === 0 ? 'No matching orders in this demo.'
              : `${filtered.length} matching ${filtered.length === 1 ? 'order' : 'orders'}.`}
          </div>}
        </div>
        <div className="hero-decoration" aria-hidden="true">
          <div className="hero-art">
            <span className="orbit orbit-one"></span><span className="orbit orbit-two"></span>
            <span className="parcel"><Package size={89} strokeWidth={1.35} /></span>
            <span className="parcel-check"><Check size={26} strokeWidth={3} /></span>
          </div>
        </div>
      </section>
      {error && <p className="card empty" role="alert">Tracking data is unavailable. Run <code>python analyze.py</code> from the project root and refresh this page.</p>}
      {!error && !data && <p className="card empty" role="status">Loading orders…</p>}
      {data && <>
        <dl className="stats">
          <div className="card"><span><Package size={20} aria-hidden="true" /></span><div><dt>Orders in dataset</dt><dd>{number.format(data.sourceOrders)}</dd></div></div>
          <div className="card"><span><Truck size={20} aria-hidden="true" /></span><div><dt>On time or early</dt><dd>{percent(data.onTimeRate)}</dd></div></div>
          <div className="card"><span><Star size={20} aria-hidden="true" /></span><div><dt>Average customer rating</dt><dd>{data.averageRating.toFixed(1)} <small>/ 5</small></dd></div></div>
        </dl>
        <Insights data={data} />
        <div className="tracking-grid" id="orders">
          <OrderList filtered={filtered} statuses={statuses} selectedId={selectedId} onSelect={id => {
            setSelectedId(id)
            if (matchMedia('(max-width: 760px)').matches) document.getElementById('tracking-details')?.scrollIntoView()
          }} status={status} setStatus={setStatus} page={page} setPage={setPage} />
          {selectedOrder && <OrderDetails order={selectedOrder} saved={ratings[selectedOrder.id]} saveRating={saveRating} />}
        </div>
      </>}
      <footer>Historical Olist orders, 2016–2018 · Example ratings stay in this browser · <a href="https://www.kaggle.com/datasets/olistbr/brazilian-ecommerce">Dataset source</a></footer>
    </main>
  </>
}

createRoot(document.getElementById('root')).render(<App />)
