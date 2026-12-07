export const normalizeText = (value) => {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed.length ? trimmed : undefined;
};

export const normalizeInteger = (value, fallback, min, max) => {
    const number = Number(value);
    if (!Number.isFinite(number)) return fallback;
    const int = Math.trunc(number);
    return Math.min(max, Math.max(min, int));
};

export const normalizeCategory = (value) => {
    const text = normalizeText(value);
    if (!text) return undefined;
    const normalized = text
        .replace(/[^A-Za-z0-9\s_-]/g, '')
        .replace(/[\s-]+/g, '_')
        .toUpperCase();
    if (normalized === 'ALL' || normalized === 'ANY' || normalized === 'ALL_CATEGORIES') return undefined;
    if (normalized === 'E_COMMERCE') return 'ECOMMERCE'; // Live category ID; E_COMMERCE is rejected with HTTP 400.
    return normalized;
};

export const normalizePricingModel = (value) => {
    const text = normalizeText(value);
    if (!text) return 'ALL_PRICING_MODELS';
    const normalized = text.replace(/[\s-]+/g, '_').toUpperCase();
    if (normalized === 'PAY_PER_EVENT') return 'PAY_PER_EVENT';
    if (normalized === 'FREE') return 'FREE';
    return 'ALL_PRICING_MODELS';
};

export const normalizeSort = (value) => {
    const text = normalizeText(value);
    if (!text) return 'MOST_RELEVANT';
    const normalized = text.replace(/[\s-]+/g, '_').toUpperCase();
    const valid = new Set(['MOST_RELEVANT', 'NEWEST', 'POPULAR', 'RECENTLY_UPDATED']);
    return valid.has(normalized) ? normalized : 'MOST_RELEVANT';
};

export const normalizeDevelopers = (value) => {
    const text = normalizeText(value);
    if (!text) return 'ALL_DEVELOPERS';
    const normalized = text.replace(/[\s-]+/g, '_').toUpperCase();
    if (normalized === 'MAINTAINED_BY_APIFY') return 'MAINTAINED_BY_APIFY';
    if (normalized === 'MAINTAINED_BY_COMMUNITY') return 'MAINTAINED_BY_COMMUNITY';
    return 'ALL_DEVELOPERS';
};

export const pruneEmpty = (value) => {
    if (Array.isArray(value)) {
        const cleaned = value
            .map(pruneEmpty)
            .filter((item) => item !== undefined);
        return cleaned.length ? cleaned : undefined;
    }

    if (value && typeof value === 'object') {
        const output = {};
        for (const [key, nestedValue] of Object.entries(value)) {
            const cleaned = pruneEmpty(nestedValue);
            if (cleaned !== undefined) output[key] = cleaned;
        }
        return Object.keys(output).length ? output : undefined;
    }

    if (value === null || value === undefined) return undefined;
    if (typeof value === 'string' && value.trim() === '') return undefined;
    return value;
};

export const parseFiltersFromUrl = (inputUrl) => {
    const out = {};
    const cleanedUrl = normalizeText(inputUrl);
    if (!cleanedUrl) return out;

    let urlObj;
    try {
        urlObj = new URL(cleanedUrl);
    } catch {
        return out;
    }

    if (urlObj.hostname === 'api.apify.com' && urlObj.pathname.startsWith('/v2/store')) {
        out.username = normalizeText(urlObj.searchParams.get('username'));
        out.keyword = normalizeText(urlObj.searchParams.get('search'));
        out.category = normalizeCategory(urlObj.searchParams.get('category'));
        return pruneEmpty(out) || {};
    }

    if (urlObj.hostname === 'apify.com') {
        const parts = urlObj.pathname.split('/').filter(Boolean);
        if (parts.length >= 1 && parts[0] !== 'store') out.username = normalizeText(parts[0]);
        out.keyword = normalizeText(urlObj.searchParams.get('search'));
        out.category = normalizeCategory(urlObj.searchParams.get('category'));
    }

    return pruneEmpty(out) || {};
};
