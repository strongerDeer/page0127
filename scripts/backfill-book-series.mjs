/**
 * Existing catalog editions only. Defaults to a preview.
 * node --env-file=.env.local scripts/backfill-book-series.mjs --isbns ISBN13,ISBN13
 * Add --retry-unmatched to recheck ISBNs previously left without a series.
 * For a single ISBN without provider membership, --original-isbn ISBN13 checks an already verified volume.
 * Add --apply to save the verified metadata. Requires the catalog series migration.
 */
import { createRequire } from "node:module";
import { setTimeout } from "node:timers/promises";
import { parseArgs } from "node:util";

import { matchNumberedCatalogEdition } from "../apps/page0127/src/shared/api/book-provider/seriesEdition.mjs";
import {
  providerSeriesColumns,
  readYes24Series,
} from "../apps/page0127/src/shared/api/book-provider/yes24Series.mjs";

const require = createRequire(
  new URL("../apps/page0127/package.json", import.meta.url),
);
const { createClient } = require("@supabase/supabase-js");
const { values } = parseArgs({
  options: {
    isbns: { type: "string" },
    apply: { type: "boolean", default: false },
    "retry-unmatched": { type: "boolean", default: false },
    "original-isbn": { type: "string" },
  },
});
const isbns = [
  ...new Set((values.isbns ?? "").split(",").map((value) => value.trim())),
];
const validIsbn = (value) =>
  /^97[89]\d{10}$/.test(value) &&
  [...value].reduce(
    (sum, digit, index) => sum + Number(digit) * (index % 2 === 0 ? 1 : 3),
    0,
  ) %
    10 ===
    0;
if (isbns.length > 100 || isbns.some((value) => !validIsbn(value))) {
  throw new Error(
    "Pass 1–100 valid, comma-separated ISBN-13 values with --isbns.",
  );
}
const originalIsbn = values["original-isbn"]?.trim();
if (
  originalIsbn !== undefined &&
  (isbns.length !== 1 || !validIsbn(originalIsbn) || originalIsbn === isbns[0])
) {
  throw new Error("Use --original-isbn with one different target ISBN-13.");
}

const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, YES24_API_KEY } =
  process.env;
if (!NEXT_PUBLIC_SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !YES24_API_KEY) {
  throw new Error(
    "Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and YES24_API_KEY.",
  );
}
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data, error } = await db
  .from("global_books")
  .select(
    originalIsbn
      ? "isbn,source,review_status,series_checked_at,series_name,title,author,series_publisher,series_volume,series_provider_id"
      : "isbn,source,review_status,series_checked_at,series_name",
  )
  .in("isbn", originalIsbn ? [...isbns, originalIsbn] : isbns);
if (error) throw new Error("Could not read catalog metadata: " + error.code);
const existing = new Map(data.map((row) => [row.isbn, row]));
const original = existing.get(originalIsbn);
if (originalIsbn && original?.review_status !== "approved") {
  throw new Error("The original ISBN is missing from the approved catalog.");
}
const results = [];
for (const isbn of isbns) {
  const row = existing.get(isbn);
  if (
    !row ||
    row.review_status !== "approved" ||
    row.source === "manual" ||
    (row.series_checked_at && !values["retry-unmatched"]) ||
    row.series_name
  ) {
    results.push({ isbn, state: "skipped" });
    continue;
  }
  await setTimeout(300);
  try {
    const url = new URL("https://apis.yes24.com/v1/goods/itemDetail");
    url.search = new URLSearchParams({
      searchType: "ISBN13",
      query: isbn,
      detail: "Y",
    }).toString();
    const response = await fetch(url, {
      headers: { "X-Api-Key": YES24_API_KEY },
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 429) {
      results.push({ isbn, state: "rate-limited" });
      process.exitCode = 1;
      break;
    }
    if (response.status === 404) {
      results.push({ isbn, state: "unmatched" });
      continue;
    }
    if (!response.ok) throw new Error("provider status " + response.status);
    const result = await response.json();
    if (!result.success) throw new Error("provider response failed");
    const exact = result.data?.items?.find(
      (item) => item.isbn13?.trim() === isbn,
    );
    if (!exact) {
      results.push({ isbn, state: "unmatched" });
      continue;
    }

    const confirmed = readYes24Series(exact.series, exact.title);
    const noProviderMembership =
      exact.series == null ||
      (Array.isArray(exact.series) && exact.series.length === 0);
    const matched =
      noProviderMembership && original
        ? matchNumberedCatalogEdition(original, exact)
        : null;
    const patch = providerSeriesColumns(confirmed ?? matched, exact.publisher);
    const metadata = {
      publisher: patch.series_publisher,
      name: patch.series_name,
      volume: patch.series_volume,
      ...(matched ? { matchingOriginalIsbn: originalIsbn } : {}),
    };
    if (!values.apply || (row.series_checked_at && !patch.series_name)) {
      results.push({
        isbn,
        state: patch.series_name ? "would-apply" : "no-series",
        ...metadata,
      });
      continue;
    }
    const update = db
      .from("global_books")
      .update(patch)
      .eq("isbn", isbn)
      .eq("review_status", "approved")
      .neq("source", "manual")
      .is("series_name", null);
    const unchanged = row.series_checked_at
      ? update.eq("series_checked_at", row.series_checked_at)
      : update.is("series_checked_at", null);
    const { data: updated, error: updateError } = await unchanged
      .select("isbn")
      .maybeSingle();
    if (updateError)
      throw new Error("catalog update failed: " + updateError.code);
    results.push({
      isbn,
      state: updated ? (patch.series_name ? "saved" : "no-series") : "skipped",
      ...metadata,
    });
  } catch (error) {
    results.push({ isbn, state: "error", error: error.message });
    process.exitCode = 1;
  }
}
console.log(JSON.stringify({ dryRun: !values.apply, results }, null, 2));
