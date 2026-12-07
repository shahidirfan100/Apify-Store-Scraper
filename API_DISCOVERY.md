## Selected APIs

### 1. Store listings
- Endpoint: `https://api.apify.com/v2/store`
- Method: GET
- Auth: none for public listings
- Pagination: `offset` + `limit` (verified up to `limit=200`)
- Filters: `username`, `search`, `category`, `pricingModel`
- Verified live: 2026-12-07
- Fields returned: `id`, `title`, `name`, `username`, `description`, `pictureUrl`, `userPictureUrl`, `userFullName`, `notice`, `categories`, `readmeSummary`, `isVerified`, `currentPricingInfo`, `stats`, `url`
- `stats` on this endpoint only has `totalUsers`, `totalRuns`, `totalUsers7Days`, `totalUsers30Days`, `totalUsers90Days`, `actorReviewRating`, `actorReviewCount`.
- `currentPricingInfo` only contains `pricingModel` and `pricingPerEvent`. There is no `createdAt`, `startedAt`, or `lastRunStartedAt` on this endpoint.
- `pricingModel` accepts `FREE` and `PAY_PER_EVENT` only. `PAY_PER_USAGE` and `RENTAL` return HTTP 400; `PRICE_PER_DATASET_ITEM` returns 0 items. The two live models partition the Store (128,913 + 2,786 of 131,699 items on 2026-12-07), so pricing is filtered server-side.
- `category` uses IDs such as `SOCIAL_MEDIA`, `AI`, `AGENTS`, `LEAD_GENERATION`, `ECOMMERCE`, `SEO_TOOLS`, `JOBS`, `MCP_SERVERS`, `NEWS`, `REAL_ESTATE`, `DEVELOPER_TOOLS`, `TRAVEL`, `VIDEOS`, `AUTOMATION`, `INTEGRATIONS`, `OPEN_SOURCE`, `OTHER`. `E_COMMERCE` is invalid and returns HTTP 400; `ECOMMERCE` is the live ID.
- `search` returns a single ranked page of at most 100 items. `total` mirrors the page size and `offset` is ignored, so a keyword run never paginates.
- `sortBy` is deprecated and ignored. Sorting is done client-side, except the default relevance order that the Store already returns.

### 2. Actor detail (run statistics)
- Endpoint: `https://api.apify.com/v2/acts/{actorId}` (`actorId` is the Store item `id`, or `username~name`)
- Method: GET
- Auth: none for public Actors; 401/404 for private or unknown Actors
- Verified live: 2026-12-07
- Adds the full `stats` block: `totalBuilds`, `totalRuns`, `totalUsers`, `totalUsers7Days`, `totalUsers30Days`, `totalUsers90Days`, `totalMetamorphs`, `lastRunStartedAt`, `actorReviewCount`, `actorReviewRating`, `bookmarkCount`, `publicActorRunStats30Days`.
- `publicActorRunStats30Days` contains `ABORTED`, `FAILED`, `SUCCEEDED`, `TIMED-OUT`, `TOTAL`.
- Per the API schema, these run counts cover the last 30 days, only for public Actors, and exclude runs started by the Actor owner.
- Top-level `createdAt` and `modifiedAt` are the listing creation and last-update timestamps. They are the only dates available, so `Newest` and `Recently updated` sort on them.
- 60 concurrent detail requests returned 59 × 200 and 1 × 429, so `STATS_CONCURRENCY` stays at 5 and 429 is retried with backoff.

## Flow

1. Resolve the target: a non-empty keyword wins, otherwise an explicitly typed URL, otherwise the schema-default profile URL. The default URL is dropped when a category, pricing model, or developer filter is selected so the filter is not narrowed to the default owner.
2. Build the Store URL from the selected filters and request a page (`limit` 50, or 100 for a keyword search).
3. Map Store items to dataset fields and apply the developer filter client-side (only `Maintained by Community` needs it; `Maintained by Apify` becomes `username=apify` server-side).
4. `GET /v2/acts/{id}` for each surviving item (concurrency 5) and merge `stats`, `createdAt`, `modifiedAt`, `bookmarkCount`, and review fields.
5. Relevance runs push each page immediately (batches of 50). Other sorts collect up to `max_pages`, sort that sample, slice to `results_wanted`, and push in batches of 50.

Single points of failure:
- Store page request: fails the run on network error or invalid JSON (intentional, nothing to save).
- Empty Store page: retried up to 3 times with backoff when `offset` is still below the reported total, then the run stops.
- Actor detail request: isolated per item. A page logs one warning with the failure count and continues with the Store-only stats.

## Runtime Notes
- Works with direct got-scraping HTTP requests.
- Headers: `Accept: application/json`, `Accept-Language`, `User-Agent`.
- Cookies and tokens are not required for either endpoint.
- The number of detail requests equals the number of collected items, so large `results_wanted` / `max_pages` runs make more requests. Non-relevance sorts request one detail page per listing in the scanned window.
- Keyword search returns at most 100 ranked results; `results_wanted` above 100 or `max_pages` above 1 cannot add more.
- Category IDs are case-insensitive; older keys such as `SOCIAL_MEDIA`, `AI`, and `MCP_SERVERS` are still accepted.

## Failure Log
- 2026-12-07: `category=E_COMMERCE` returned HTTP 400 and failed the run. `ECOMMERCE` is the live ID; the normalizer now maps the `E-commerce` label to it.
- 2026-12-07: `pricingModel=PAY_PER_USAGE` and `RENTAL` were filtered client-side against values that never occur, producing an empty dataset after 10 wasted pages. Both options were removed; `FREE` and `PAY_PER_EVENT` are now sent to the Store API.
- 2026-12-07: `developers=Maintained by Apify` scanned the whole Store and dropped every item because the owner filter was never applied. It now sends `username=apify`.
- 2026-12-07: `Newest` sorted on `currentPricingInfo.createdAt` / `startedAt`, fields the Store list endpoint does not return, so the order was unchanged. It now sorts on `createdAt` from the actor detail endpoint; `Recently updated` uses `modifiedAt`.
- 2026-12-07: a category-only run inherited the prefilled profile URL and returned only that owner's actors. The default URL no longer applies when an explicit filter is set.
- 2026-12-07: keyword runs requested 50 items and stopped, leaving 50 of the available 100 ranked results unused. Keyword pages now request the maximum of 100.
- 2026-11-26: Store items were missing 30-day run outcomes (`FAILED`, `ABORTED`, `SUCCEEDED`, `TIMED-OUT`, `TOTAL`). The Store list endpoint does not expose them. Fixed by merging `stats` from `GET /v2/acts/{id}`; `bookmarkCount`, `actorReviewCount`, and `actorReviewRating` now also populate from the same response.
- 2026-11-26: `sortBy` is documented as deprecated and ignored by `/v2/store`. Popular and recently updated sorting now use the enriched `stats` fields.
- 2026-11-26: A 600-item cloud run collected only 100 items because `/v2/store` returned an empty page at `offset=100` while reporting `total=507`. The same offset returned items when retried. Empty pages below the reported total are now retried up to 3 times with backoff.
- 2026-11-26: `publicActorRunStats30Days` is omitted for Actors with zero public runs in the window (for example a new Actor with `totalRuns: 0`). Those rows now receive `0` for each 30-day counter so every dataset item has the columns.
