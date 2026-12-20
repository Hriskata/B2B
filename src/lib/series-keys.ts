// The product series, in the order of the owner's brief (docs/Odffiber
// Website.pdf, section 1). Kept free of imports so the database schema, the
// import script and the site can all use the same list.
export const SERIES_KEYS = ["hds", "uds", "hd", "uhd", "quick-fit", "mpo"] as const;

export type SeriesKey = (typeof SERIES_KEYS)[number];
