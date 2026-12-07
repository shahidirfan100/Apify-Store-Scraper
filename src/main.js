import { Actor, log } from 'apify';
import { Dataset } from 'crawlee';
import { gotScraping } from 'got-scraping';

import {
    normalizeCategory,
    normalizeDevelopers,
    normalizeInteger,
    normalizePricingModel,
    normalizeSort,
    normalizeText,
    parseFiltersFromUrl,
    pruneEmpty,
} from './normalize.js';

const STORE_API_URL = 'https://api.apify.com/v2/store';
const ACTOR_API_URL = 'https://api.apify.com/v2/acts';
const PAGE_SIZE = 50;
const SEARCH_PAGE_SIZE = 100; // Keyword search returns a single ranked page of at most 100 items.
const STATS_CONCURRENCY = 5;
const PUSH_BATCH_SIZE = 50;
const EMPTY_PAGE_RETRIES = 3;
const REQUEST_RETRIES = 3;
const RETRY_DELAY_MS = 400;

// Matches the input schema `default`. A default profile must not narrow an explicit keyword or filter run.
const DEFAULT_URL = 'https://apify.com/shahidirfan';

const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:147.0) Gecko/20100101 Firefox/147.0';

const sleep = (ms) => new Promise((resolve) => {
    setTimeout(resolve, ms);
});

const REQUEST_OPTIONS = {
    headers: {
        Accept: 'application/json',
        'Accept-Language': 'en-US,en;q=0.9',
        'User-Agent': USER_AGENT,
        ...(process.env.APIFY_TOKEN ? { Authorization: `Bearer ${process.env.APIFY_TOKEN}` } : {}),
    },
    timeout: {
        request: 30000,
    },
};

const buildStoreUrl = ({ username, keyword, category, pricingModel, offset, limit }) => {
    const url = new URL(STORE_API_URL);
    url.searchParams.set('offset', String(offset));
    url.searchParams.set('limit', String(limit));
    if (username) url.searchParams.set('username', username);
    if (keyword) url.searchParams.set('search', keyword);
    if (category) url.searchParams.set('category', category);
    if (pricingModel && pricingModel !== 'ALL_PRICING_MODELS') {
        url.searchParams.set('pricingModel', pricingModel);
    }
    return url.toString();
};

const applyDeveloperFilter = (items, developers) => {
    if (!developers || developers === 'ALL_DEVELOPERS') return items;
    if (developers === 'MAINTAINED_BY_APIFY') {
        return items.filter((item) => String(item?.username || '').toLowerCase() === 'apify');
    }
    if (developers === 'MAINTAINED_BY_COMMUNITY') {
        return items.filter((item) => String(item?.username || '').toLowerCase() !== 'apify');
    }
    return items;
};

const toTimestamp = (value) => {
    if (!value) return 0;
    const time = Date.parse(String(value));
    return Number.isFinite(time) ? time : 0;
};

const toNumber = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? number : 0;
};

const compareDesc = (a, b) => b - a;

const sortItems = (items, sort) => {
    if (sort === 'MOST_RELEVANT') return items;

    const sorted = [...items];
    sorted.sort((a, b) => {
        if (sort === 'NEWEST') {
            return compareDesc(toTimestamp(a?.createdAt), toTimestamp(b?.createdAt));
        }

        if (sort === 'POPULAR') {
            return compareDesc(toNumber(a?.bookmarkCount), toNumber(b?.bookmarkCount));
        }

        if (sort === 'RECENTLY_UPDATED') {
            return compareDesc(toTimestamp(a?.modifiedAt), toTimestamp(b?.modifiedAt));
        }

        return 0;
    });

    return sorted;
};

const roundRating = (value) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return value;
    return Number(number.toFixed(2));
};

const fetchJson = async (url) => {
    let lastError;

    for (let attempt = 1; attempt <= REQUEST_RETRIES; attempt += 1) {
        try {
            const response = await gotScraping.get(url, REQUEST_OPTIONS);

            if (response.statusCode >= 200 && response.statusCode < 300) {
                return JSON.parse(response.body);
            }

            lastError = new Error(`HTTP ${response.statusCode}`);
            if (response.statusCode !== 429 && response.statusCode < 500) break;
        } catch (error) {
            lastError = error;
        }

        if (attempt < REQUEST_RETRIES) await sleep(RETRY_DELAY_MS * attempt);
    }

    throw lastError;
};

const fetchActorDetail = async (actorId) => {
    const parsed = await fetchJson(`${ACTOR_API_URL}/${encodeURIComponent(actorId)}`);
    return parsed?.data;
};

const applyActorDetail = (item, detail) => {
    const stats = detail?.stats || {};
    const runs = stats.publicActorRunStats30Days;
    const enriched = {
        ...item,
        stats: { ...item.stats, ...stats },
    };

    if (detail?.createdAt) enriched.createdAt = detail.createdAt;
    if (detail?.modifiedAt) enriched.modifiedAt = detail.modifiedAt;
    if (stats.bookmarkCount !== undefined) enriched.bookmarkCount = stats.bookmarkCount;
    if (stats.actorReviewCount !== undefined) enriched.actorReviewCount = stats.actorReviewCount;
    if (stats.actorReviewRating !== undefined) enriched.actorReviewRating = roundRating(stats.actorReviewRating);

    // 30-day run counts are only exposed on the actor detail endpoint and exclude owner-started runs.
    if (runs) {
        enriched.runsLast30DaysSucceeded = toNumber(runs.SUCCEEDED);
        enriched.runsLast30DaysFailed = toNumber(runs.FAILED);
        enriched.runsLast30DaysAborted = toNumber(runs.ABORTED);
        enriched.runsLast30DaysTimedOut = toNumber(runs['TIMED-OUT']);
        enriched.runsLast30DaysTotal = toNumber(runs.TOTAL);
    } else {
        // The block is omitted when there are no public runs in the window.
        enriched.runsLast30DaysSucceeded = 0;
        enriched.runsLast30DaysFailed = 0;
        enriched.runsLast30DaysAborted = 0;
        enriched.runsLast30DaysTimedOut = 0;
        enriched.runsLast30DaysTotal = 0;
    }

    return enriched;
};

const enrichWithActorStats = async (item) => {
    if (!item?.id) return { item, error: null };

    try {
        let detail = await fetchActorDetail(item.id);

        // Public run counts occasionally lag behind totalRuns in the detail response.
        if (detail?.stats?.totalRuns > 0 && !detail.stats.publicActorRunStats30Days) {
            await sleep(RETRY_DELAY_MS);
            detail = await fetchActorDetail(item.id);
        }

        return { item: detail?.stats ? applyActorDetail(item, detail) : item, error: null };
    } catch (error) {
        return { item, error: error.message };
    }
};

const mapWithConcurrency = async (items, limit, worker) => {
    const results = new Array(items.length);
    let nextIndex = 0;

    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (nextIndex < items.length) {
            const index = nextIndex;
            nextIndex += 1;
            results[index] = await worker(items[index]);
        }
    });

    await Promise.all(runners);
    return results;
};

const mapStoreItem = (item, queryMeta) => {
    const normalizedItem = {
        ...item,
        actorReviewRating: roundRating(item?.actorReviewRating),
        stats: item?.stats
            ? {
                ...item.stats,
                actorReviewRating: roundRating(item?.stats?.actorReviewRating),
            }
            : item?.stats,
    };

    const mapped = {
        actorFullName: normalizedItem?.username && normalizedItem?.name ? `${normalizedItem.username}/${normalizedItem.name}` : undefined,
        fetchedAt: new Date().toISOString(),
        query: queryMeta,
        ...normalizedItem,
    };
    return pruneEmpty(mapped);
};

async function main() {
    const runtimeInput = (await Actor.getInput()) || {};
    const {
        url,
        keyword,
        category,
        sort,
        pricingModel,
        developers,
        results_wanted = 20,
        max_pages = 10,
    } = runtimeInput;

    const keywordSearch = normalizeText(keyword);
    const categoryFilter = normalizeCategory(category);
    const pricingFilter = normalizePricingModel(pricingModel);
    const developerFilter = normalizeDevelopers(developers);
    const hasExplicitFilter = Boolean(
        keywordSearch
        || categoryFilter
        || pricingFilter !== 'ALL_PRICING_MODELS'
        || developerFilter !== 'ALL_DEVELOPERS',
    );

    // The prefilled profile URL is only a fallback target. An explicit keyword or filter must not inherit
    // the owner filter, otherwise "category: AI" would silently mean "AI actors of the default profile".
    const urlText = normalizeText(url);
    const targetUrl = (!urlText || urlText === DEFAULT_URL) && hasExplicitFilter ? undefined : urlText || DEFAULT_URL;
    const parsedFromUrl = keywordSearch ? {} : parseFiltersFromUrl(targetUrl);

    const effectiveFilters = pruneEmpty({
        username: developerFilter === 'MAINTAINED_BY_APIFY' ? 'apify' : parsedFromUrl.username,
        keyword: keywordSearch || parsedFromUrl.keyword,
        category: categoryFilter || parsedFromUrl.category,
        pricingModel: pricingFilter === 'ALL_PRICING_MODELS' ? undefined : pricingFilter,
    }) || {};

    if (!Object.keys(effectiveFilters).length && developerFilter === 'ALL_DEVELOPERS') {
        throw new Error('Please provide at least one filter: url, keyword, category, pricingModel, or developers.');
    }

    const wanted = normalizeInteger(results_wanted, 20, 1, 5000);
    const maxPages = normalizeInteger(max_pages, 10, 1, 1000);
    const pageSize = effectiveFilters.keyword ? SEARCH_PAGE_SIZE : PAGE_SIZE;
    const effectiveSort = normalizeSort(sort);
    const requiresFullScan = effectiveSort !== 'MOST_RELEVANT';

    log.info('Starting Apify Store scrape', {
        target: effectiveFilters,
        wanted,
        maxPages,
        sort: effectiveSort,
    });

    let offset = 0;
    let page = 1;
    let totalAvailable = Number.POSITIVE_INFINITY;
    let processedPages = 0;
    let emptyPageRetries = 0;
    let saved = 0;
    const collected = [];

    const pushItems = async (batch) => {
        if (!batch.length) return;

        await Dataset.pushData(batch);
        saved += batch.length;
        log.info(`Saved ${batch.length} items. Total: ${saved}`);
    };

    while (page <= maxPages && offset < totalAvailable) {
        const apiUrl = buildStoreUrl({
            ...effectiveFilters,
            offset,
            limit: pageSize,
        });

        log.info(`Fetching page ${page}`, { apiUrl });

        let parsed;
        try {
            parsed = await fetchJson(apiUrl);
        } catch (error) {
            log.error(`Request failed on page ${page}`, { error: error.message });
            throw error;
        }

        const items = Array.isArray(parsed?.data?.items) ? parsed.data.items : [];
        const reportedTotal = Number(parsed?.data?.total);
        if (Number.isFinite(reportedTotal) && reportedTotal >= 0) {
            totalAvailable = reportedTotal;
        }

        if (!items.length) {
            if (Number.isFinite(totalAvailable) && offset < totalAvailable && emptyPageRetries < EMPTY_PAGE_RETRIES) {
                emptyPageRetries += 1;
                const delayMs = RETRY_DELAY_MS * emptyPageRetries;
                log.warning(`Store returned an empty page at offset ${offset}; retrying in ${delayMs}ms`);
                await sleep(delayMs);
                continue;
            }

            log.info('No more items available. Stopping.');
            break;
        }

        emptyPageRetries = 0;

        const mappedItems = items
            .map((item) => mapStoreItem(item, effectiveFilters))
            .filter(Boolean);

        const filteredItems = applyDeveloperFilter(mappedItems, developerFilter);

        if (!mappedItems.length) {
            log.warning('Current page produced no valid records after cleaning.');
        }

        const pageItems = requiresFullScan
            ? filteredItems
            : filteredItems.slice(0, Math.max(0, wanted - collected.length));
        const enrichedResults = await mapWithConcurrency(pageItems, STATS_CONCURRENCY, enrichWithActorStats);
        const enrichedPage = enrichedResults.map((result) => result.item);
        const statsFailures = enrichedResults.filter((result) => result.error);

        if (statsFailures.length) {
            log.warning(`Actor stats unavailable for ${statsFailures.length} items: ${statsFailures[0].error}`);
        }

        collected.push(...enrichedPage);
        offset += items.length;
        processedPages += 1;

        log.info(`Collected ${enrichedPage.length} items from current page`, {
            page,
            collected: collected.length,
            wanted,
            offset,
            totalAvailable,
        });

        // Relevance order is final per page, so save it immediately; other sorts need the full scan first.
        if (!requiresFullScan) await pushItems(enrichedPage);

        if (!requiresFullScan && collected.length >= wanted) break;
        page++;
    }

    if (requiresFullScan) {
        const finalItems = sortItems(collected, effectiveSort).slice(0, wanted);

        for (let start = 0; start < finalItems.length; start += PUSH_BATCH_SIZE) {
            await pushItems(finalItems.slice(start, start + PUSH_BATCH_SIZE));
        }
    }

    if (!saved) {
        log.warning('No matching records found for the selected filters.');
    } else if (saved < wanted) {
        log.warning(`Collected ${saved} of ${wanted} requested items; no more matching listings were available within the page and search limits.`);
    }

    log.info('Run completed', {
        saved,
        wanted,
        pagesProcessed: processedPages,
        sort: effectiveSort,
        target: effectiveFilters,
        developers: developerFilter,
    });
}

await Actor.main(main);
