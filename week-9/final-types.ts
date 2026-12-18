export type Filters = { city?: string; maxPrice?: number; beds?: number; baths?: number; type?: string; pool?: boolean; view?: boolean; sqft?: number };
export type Listing = { id: string; city: string; address: string; type: string; price: number; beds: number | null; baths: number | null; sqft: number | null; photos: number | null; remarks?: string; listedOn?: string };
export type Comps = { count: number; estimate: number | null; deltaPercent: number | null; through: string | null };
export type Recommendation = Listing & { score: number; comps: Comps | null };
export type Market = { latestDate: string; soldCount: number; medianPrice: number | null; averagePrice: number | null; averagePricePerSqft: number | null; averageDaysOnMarket: number | null; listToClosePercent: number | null; monthlyTrend: {month: string; soldCount: number; averagePrice: number | null}[] };
export type Conversation = { filters: Filters; lastListings: Listing[]; lastResponse?: string; pendingCityFor?: "search" | "market"; lastSearch?: boolean; savedFilters?: Filters; savedAt?: string };
export type Services = {
  city: (name: string) => Promise<string | undefined>;
  search: (filters: Filters, after?: string) => Promise<Listing[]>;
  market: (city: string) => Promise<Market | null>;
  recommend: (text: string, filters: Filters, target?: Listing) => Promise<{results: Recommendation[]; indexed: number}>;
  knowledge: (query: string) => Promise<string>;
  comps: (listing: Listing) => Promise<Comps | null>;
};
export const freshConversation = (): Conversation => ({filters: {}, lastListings: []});
