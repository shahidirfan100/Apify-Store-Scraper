## Selected APIs

### 1. Store listings
- Endpoint: `https://api.apify.com/v2/store`
- Method: GET
- Auth: none for public listings
- Pagination: `offset` + `limit`
- Filters: `username`, `search`, `category`, `pricingModel`
- Verified live: 2026-11-26
- Fields returned: `id`, `title`, `name`, `username`, `description`, `pictureUrl`, `userPictureUrl`, `userFullName`, `notice`, `categories`, `readmeSummary`, `isVerified`, `currentPricingInfo`, `stats`, `url`
- `stats` on this endpoint only has `totalUsers`, `totalRuns`, `totalUsers7Days`, `totalUsers30Days`, `totalUsers90Days`, `actorReviewRating`, `actorReviewCount`.
- `sortBy` is deprecated and ignored. Sorting is done client-side, except the default relevance order that the Store already returns.

### 2. Actor detail (run statistics)
- Endpoint: `https://api.apify.com/v2/acts/{actorId}` (`actorId` is the Store item `id`, or `username~name`)
- Method: GET
- Auth: none for public Actors; 401/404 for private or unknown Actors
- Verified live: 2026-11-26
- Adds the full `stats` block: `totalBuilds`, `totalRuns`, `totalUsers`, `totalUsers7Days`, `totalUsers30Days`, `totalUsers90Days`, `totalMetamorphs`, `lastRunStartedAt`, `actorReviewCount`, `actorReviewRating`, `bookmarkCount`, `publicActorRunStats30Days`.
- `publicActorRunStats30Days` contains `ABORTED`, `FAILED`, `SUCCEEDED`, `TIMED-OUT`, `TOTAL`.
- Per the API schema, these run counts cover the last 30 days, only for public Actors, and exclude runs started by the Actor owner.

## Flow

1. Build the Store URL from the selected filters.
2. `GET /v2/store` page (limit 50).
3. Map Store items to dataset fields.
4. Apply pricing and developer filters client-side.
5. `GET /v2/acts/{id}` for each surviving item (concurrency 5) and merge its `stats` block.
6. Sort the collected items, slice to `results_wanted`, and push in batches of 50.

Single points of failure:
- Store page request: fails the run on network error or invalid JSON (intentional, nothing to save).
- Empty Store page: retried up to 3 times with backoff when `offset` is still below the reported total, then the run stops.
- Actor detail request: isolated per item. A page logs one warning with the failure count and continues with the Store-only stats.

## Runtime Notes
- Works with direct got-scraping HTTP requests.
- Headers: `Accept: application/json`, `Accept-Language`, `User-Agent`.
- Cookies and tokens are not required for either endpoint.
- The number of detail requests equals the number of collected items, so large `results_wanted` / `max_pages` runs make more requests.
- Keyword search returns at most one page of 100 ranked results; `offset` does not paginate search results.
- Category IDs are case-insensitive; legacy keys such as `SOCIAL_MEDIA` are accepted.

## Failure Log
- 2026-11-26: Store items were missing 30-day run outcomes (`FAILED`, `ABORTED`, `SUCCEEDED`, `TIMED-OUT`, `TOTAL`). The Store list endpoint does not expose them. Fixed by merging `stats` from `GET /v2/acts/{id}`; `bookmarkCount`, `actorReviewCount`, and `actorReviewRating` now also populate from the same response.
- 2026-11-26: `sortBy` is documented as deprecated and ignored by `/v2/store`. Popular and recently updated sorting now use the enriched `stats` fields.
- 2026-11-26: A 600-item cloud run collected only 100 items because `/v2/store` returned an empty page at `offset=100` while reporting `total=507`. The same offset returned items when retried. Empty pages below the reported total are now retried up to 3 times with backoff.
- 2026-11-26: `publicActorRunStats30Days` is omitted for Actors with zero public runs in the window (for example a new Actor with `totalRuns: 0`). Those rows now receive `0` for each 30-day counter so every dataset item has the columns.
