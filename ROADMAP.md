# Roadmap — Inventory Intelligence

Phased plan to build smart inventory management on top of the existing ERP + Magento integrations.

---

## Phase 1 — Demand Intelligence (shipped)

Uses 12–24 months of `powerbi_ventas_vista` data. No new integrations required.

| Feature | Status | Details |
|---|---|---|
| ABC Classification | Done | Products and categories ranked by cumulative revenue contribution (A = top 80%, B = next 15%, C = bottom 5%) |
| Seasonality Index | Done | Monthly index relative to annual average; flags current month as peak / normal / low |
| Velocity Analysis | Done | 90-day unit rotation ratio vs. catalog average; identifies hot sellers (≥ 2×) and slow movers (≤ 0.25×) |
| Inventory tab | Done | New sidebar section with KPI cards, ABC bars, seasonality chart, and velocity table |

---

## Phase 2 — Stock Visibility

**New integration required:** Magento `/V1/products/{sku}/stockItems` — currently not queried.

| Feature | Dependency | Details |
|---|---|---|
| Current stock by SKU | Magento stock API | Pull `qty` (on-hand) and `is_in_stock` per SKU |
| Days of stock cover | Phase 2 stock + Phase 1 velocity | `days_cover = qty_on_hand / daily_avg_velocity` |
| Reorder alerts | Days of stock cover | Configurable threshold (default: 15 days). Alert badge in sidebar when critical SKUs found |
| ERP ↔ Magento SKU mapping | Manual table or fuzzy match | `descrip_arti` in ERP ≠ Magento SKU; needs a mapping layer to join the two data sources |

---

## Phase 3 — Demand Forecasting

Statistical time-series models in the existing Node.js backend. No Python service required.

| Feature | Method | Details |
|---|---|---|
| Category-level forecast (30/60/90 days) | Holt-Winters exponential smoothing | Uses 24 months of ERP monthly revenue by `agrupacion_1` |
| Seasonality-adjusted forecast | Phase 1 indices × trend component | Applies seasonal multiplier to baseline trend projection |
| Forecast chart overlay | Recharts dashed line | Projected revenue overlaid on historical monthly bar chart |
| Forecast stored in Supabase | `channel_snapshots` table | Reuses existing snapshot infrastructure; cached at generation time |
| Chat integration | Claude Managed Agent tool | New `get_inventory_forecast` tool so the AI chat can answer "how much should I stock of X?" |

---

## Phase 4 — Replenishment Suggestions (optional)

| Feature | Dependency | Details |
|---|---|---|
| Lead time configuration | Manual input per supplier | Days from order to receipt; stored in Supabase |
| Reorder point calculator | Phase 2 + Phase 3 + lead time | `ROP = avg_daily_demand × lead_time_days + safety_stock` |
| Purchase suggestion table | All above | Estimated units to order per SKU to cover next 60 days |
| Export to CSV | — | Download purchase suggestion list for manual ERP entry |

---

## Notes

- Phases 1–3 require no external ML libraries; all models run in Node.js using arithmetic on existing SQL data.
- Phase 4 ROI depends on supplier data availability and willingness to maintain lead times manually.
- A Python/FastAPI microservice with Prophet could replace Phase 3's statistical models if higher accuracy is needed at scale — architecture allows it as a drop-in service behind the same `/api/inventory/forecast` endpoint.
