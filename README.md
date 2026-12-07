## What does Apify Store Scraper do?

Apify Store Scraper collects structured actor listings from the Apify Store. Use a profile URL, keyword, category, pricing model, or developer filter to build datasets for marketplace research, competitor monitoring, actor discovery, and portfolio analysis.

Each dataset item can include the actor name, owner, listing URL, description, categories, pricing information, bookmarks, ratings, reviews, usage statistics, 30-day run outcomes (succeeded, failed, aborted, timed out), and the filters used for the run. Results can be collected from multiple pages and exported through Apify in JSON, CSV, Excel, or XML format.

## Why use Apify Store Scraper?

- **Actor marketplace research** - Compare how tools are positioned across categories, pricing models, and developer groups.
- **Competitor monitoring** - Track listing descriptions, ratings, reviews, bookmarks, and other available marketplace signals.
- **Portfolio analysis** - Monitor all public Actors for a creator profile or focus on a selected category.
- **Tool discovery** - Find Actors by keyword and organize the results into a searchable dataset.
- **Automation-ready output** - Download structured results or connect runs to schedules, webhooks, and external workflows.

## What data can you extract from Apify Store?

| Field | Type | Description |
|-------|------|-------------|
| `actorFullName` | String | Combined actor identifier in `username/name` format. |
| `title` | String | Public actor listing title. |
| `name` | String | Actor slug or public name. |
| `username` | String | Apify username of the actor owner. |
| `url` | String | Direct URL of the actor listing. |
| `description` | String | Public description shown for the listing. |
| `categories` | Array | Categories assigned to the actor. |
| `bookmarkCount` | Number | Number of bookmarks when available. |
| `actorReviewRating` | Number | Average review rating, rounded to two decimal places. |
| `actorReviewCount` | Number | Number of reviews when available. |
| `runsLast30DaysSucceeded` | Number | Runs that succeeded in the last 30 days. |
| `runsLast30DaysFailed` | Number | Runs that failed in the last 30 days. |
| `runsLast30DaysAborted` | Number | Runs that were aborted in the last 30 days. |
| `runsLast30DaysTimedOut` | Number | Runs that timed out in the last 30 days. |
| `runsLast30DaysTotal` | Number | Total runs in the last 30 days. |
| `stats` | Object | Full actor statistics, including 30-day run counts and usage totals. |
| `currentPricingInfo` | Object | Pricing and plan metadata when available. |
| `createdAt` | String | ISO timestamp when the actor listing was created. |
| `modifiedAt` | String | ISO timestamp of the last listing update. |
| `query` | Object | Effective filters used for the run. |
| `fetchedAt` | String | ISO timestamp when the item was collected. |

## How to use Apify Store Scraper

1. Open the Actor in Apify Console.
2. Enter a profile URL, keyword, category, pricing model, or developer filter.
3. Set `results_wanted` and `max_pages` for the size of the dataset.
4. Run the Actor and review the dataset preview.
5. Export the results or connect the dataset to your workflow.

The simplest run uses the default Shahid Irfan profile URL. For broader marketplace research, combine a keyword with a category, pricing model, or developer filter.

When both `url` and `keyword` are submitted, the keyword search takes precedence and URL-derived filters are ignored. The prefilled default profile URL also stops applying when you select a category, pricing model, or developer filter, so a filter run searches the whole Store. A URL you type yourself is always combined with the other filters.

Keyword search is ranked by the Store and returns at most 100 results, so `results_wanted` above 100 and `max_pages` above 1 do not add more keyword results.

## Input Parameters

| Parameter | Type | Required | Default | Description |
|-----------|------|----------|---------|-------------|
| `url` | String | No | `"https://apify.com/shahidirfan"` | Apify profile or Store URL. Used when no keyword, category, pricing model, or developer filter is set. |
| `keyword` | String | No | `""` | Search term applied to actor listings. Returns at most 100 ranked results. |
| `category` | String | No | `"All categories"` | Category filter, such as `Jobs`, `AI`, `E-commerce`, or `Developer tools`. |
| `sort` | String | No | `"Most Relevant"` | Result order: `Most Relevant`, `Newest`, `Popular`, or `Recently updated`. |
| `pricingModel` | String | No | `"All pricing models"` | Pricing filter: `Pay per event` or `Free`. |
| `developers` | String | No | `"All developers"` | Developer group: `Maintained by Apify` or `Maintained by Community`. |
| `results_wanted` | Integer | No | `20` | Maximum number of dataset items to save (1-5000). |
| `max_pages` | Integer | No | `10` | Maximum number of Store pages to process (1-1000). |

## Usage Examples

### Profile Listings

Collect actor listings from a public profile:

```json
{
  "url": "https://apify.com/shahidirfan",
  "category": "All categories",
  "sort": "Most Relevant",
  "results_wanted": 20,
  "max_pages": 5
}
```

### Keyword Search

Find community Actors related to LinkedIn:

```json
{
  "keyword": "linkedin",
  "developers": "Maintained by Community",
  "results_wanted": 30,
  "max_pages": 10
}
```

### Filtered Marketplace Research

Collect recently updated job-related listings and limit the dataset to 50 records:

```json
{
  "keyword": "job",
  "category": "Jobs",
  "sort": "Recently updated",
  "pricingModel": "Pay per event",
  "results_wanted": 50,
  "max_pages": 20
}
```

## Sample Output

```json
{
  "actorFullName": "shahidirfan/Xing-Jobs-Scraper",
  "title": "Xing Jobs Scraper",
  "name": "Xing-Jobs-Scraper",
  "username": "shahidirfan",
  "url": "https://apify.com/shahidirfan/xing-jobs-scraper",
  "description": "Extract professional job listings from Xing for recruitment research and career data analysis.",
  "categories": [
    "JOBS",
    "DEVELOPER_TOOLS",
    "AUTOMATION"
  ],
  "bookmarkCount": 14,
  "actorReviewRating": 4.85,
  "actorReviewCount": 11,
  "runsLast30DaysSucceeded": 9340,
  "runsLast30DaysFailed": 0,
  "runsLast30DaysAborted": 5,
  "runsLast30DaysTimedOut": 0,
  "runsLast30DaysTotal": 9345,
  "query": {
    "username": "shahidirfan",
    "category": "JOBS"
  },
  "fetchedAt": "2026-08-12T10:00:00.000Z"
}
```

## Tips for Best Results

- Use a complete Apify profile or Store URL when you want results from a specific creator or marketplace context.
- The default profile URL applies only when no other filter is set. To combine a profile with a filter, use an API Store URL such as `https://api.apify.com/v2/store?username=shahidirfan`.
- Start with `results_wanted: 20` to confirm the filters and output shape before larger runs.
- Combine `keyword` and `category` to reduce unrelated listings.
- Use `Newest` or `Recently updated` when monitoring changes over time. These sort the listings collected within `max_pages`, not the entire Store.
- Increase `max_pages` when the selected filters match more listings than the first page contains.
- Expect some fields to be empty when an actor listing does not publish that information.
- 30-day run counts are collected for each saved actor with one extra request per actor. They cover public Actors only and exclude runs started by the owner.

## Integrations and Export Formats

- **Google Sheets** - Review and compare actor listings in a spreadsheet.
- **Airtable** - Build a searchable catalog of marketplace tools.
- **Make or Zapier** - Route new datasets into automated workflows.
- **Webhooks** - Notify downstream services when a run finishes.
- **Apify API** - Start runs and retrieve datasets programmatically.

Datasets can be downloaded as JSON, CSV, Excel, XML, and other formats supported by Apify.

## Frequently Asked Questions

### Can I collect all Actors from a profile?

Yes. Provide the profile URL, use `All categories`, and raise `results_wanted` and `max_pages` as needed.

### Can I search without a profile URL?

Yes. Provide a `keyword`, `category`, pricing model, or developer filter to search the Store listings directly.

### How are results sorted?

Results can be returned by relevance, listing creation date, popularity based on bookmarks, or last listing update. Sorting by anything other than relevance is applied to the listings collected within `max_pages`.

### What do the 30-day run statistics mean?

`runsLast30DaysSucceeded`, `runsLast30DaysFailed`, `runsLast30DaysAborted`, `runsLast30DaysTimedOut`, and `runsLast30DaysTotal` come from the public actor statistics for the last 30 days. They cover public Actors only and exclude runs started by the Actor owner. Actors with no public runs in that window show `0`.

### What happens when a field is missing?

Missing, empty, and always-null values are removed from the dataset item so the output stays compact.

### Can I run this Actor on a schedule?

Yes. Create an Apify schedule to refresh a profile or marketplace query hourly, daily, weekly, or at a custom interval.

### Is collecting Apify Store data legal?

You are responsible for complying with Apify terms, applicable laws, and any restrictions that apply to your intended use of public listing data.

## Related Actors

- [RSS / XML Scraper](https://apify.com/shahidirfan/rss-xml-scraper) - Collect structured feed data for content monitoring and research pipelines.
- [Product Hunt Scraper](https://apify.com/shahidirfan/product-hunt-scraper) - Research product launches, makers, and technology trends.
- [Kickstarter Scraper](https://apify.com/shahidirfan/kickstarter-scraper) - Analyze crowdfunding projects, funding activity, and market interest.

## Support

For issues, feature requests, or output questions, use the Issues and Discussions sections on the Actor page.

## Legal Notice

This Actor is intended for legitimate research, monitoring, and data organization workflows. Use collected information responsibly and comply with Apify terms, applicable laws, and the terms governing any connected service.
