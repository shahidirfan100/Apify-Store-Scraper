import { describe, expect, it } from 'vitest';

import {
    normalizeCategory,
    normalizeDevelopers,
    normalizePricingModel,
    normalizeSort,
    parseFiltersFromUrl,
    pruneEmpty,
} from '../src/normalize.js';

describe('normalizeCategory', () => {
    it('maps UI labels to live Store category IDs', () => {
        expect(normalizeCategory('Social media')).toBe('SOCIAL_MEDIA');
        expect(normalizeCategory('AI')).toBe('AI');
        expect(normalizeCategory('MCP servers')).toBe('MCP_SERVERS');
        expect(normalizeCategory('SEO tools')).toBe('SEO_TOOLS');
        expect(normalizeCategory('E-commerce')).toBe('ECOMMERCE');
    });

    it('treats "all" labels and empty values as no filter', () => {
        expect(normalizeCategory('All categories')).toBeUndefined();
        expect(normalizeCategory('')).toBeUndefined();
        expect(normalizeCategory(undefined)).toBeUndefined();
    });
});

describe('normalizePricingModel', () => {
    it('keeps the two live models', () => {
        expect(normalizePricingModel('Pay per event')).toBe('PAY_PER_EVENT');
        expect(normalizePricingModel('Free')).toBe('FREE');
    });

    it('drops removed models instead of sending invalid values', () => {
        expect(normalizePricingModel('Rental')).toBe('ALL_PRICING_MODELS');
        expect(normalizePricingModel('Pay per Usage')).toBe('ALL_PRICING_MODELS');
        expect(normalizePricingModel('All pricing models')).toBe('ALL_PRICING_MODELS');
    });
});

describe('normalizeSort', () => {
    it('maps the UI labels', () => {
        expect(normalizeSort('Most Relevant')).toBe('MOST_RELEVANT');
        expect(normalizeSort('Newest')).toBe('NEWEST');
        expect(normalizeSort('Popular')).toBe('POPULAR');
        expect(normalizeSort('Recently updated')).toBe('RECENTLY_UPDATED');
    });

    it('falls back to relevance for the old misspelled label', () => {
        expect(normalizeSort('Pouplar')).toBe('MOST_RELEVANT');
    });
});

describe('normalizeDevelopers', () => {
    it('maps both groups', () => {
        expect(normalizeDevelopers('Maintained by Apify')).toBe('MAINTAINED_BY_APIFY');
        expect(normalizeDevelopers('Maintained by Community')).toBe('MAINTAINED_BY_COMMUNITY');
        expect(normalizeDevelopers('All developers')).toBe('ALL_DEVELOPERS');
    });
});

describe('parseFiltersFromUrl', () => {
    it('reads a profile URL', () => {
        expect(parseFiltersFromUrl('https://apify.com/shahidirfan')).toEqual({ username: 'shahidirfan' });
    });

    it('ignores the actor slug on a listing URL', () => {
        expect(parseFiltersFromUrl('https://apify.com/shahidirfan/xing-jobs-scraper')).toEqual({ username: 'shahidirfan' });
    });

    it('reads Store query filters', () => {
        expect(parseFiltersFromUrl('https://apify.com/store?search=linkedin&category=Jobs')).toEqual({
            keyword: 'linkedin',
            category: 'JOBS',
        });
    });

    it('reads an API Store URL', () => {
        expect(parseFiltersFromUrl('https://api.apify.com/v2/store?username=apify&limit=10')).toEqual({ username: 'apify' });
    });

    it('returns nothing for an unusable URL', () => {
        expect(parseFiltersFromUrl('not a url')).toEqual({});
        expect(parseFiltersFromUrl('')).toEqual({});
    });
});

describe('pruneEmpty', () => {
    it('removes empty strings, nulls, and empty containers', () => {
        expect(pruneEmpty({ a: 'x', b: '', c: null, d: [], e: { f: undefined } })).toEqual({ a: 'x' });
        expect(pruneEmpty({})).toBeUndefined();
    });
});
