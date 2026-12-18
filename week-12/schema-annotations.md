# Schema annotations

Reference: IDX Exchange internship handbook, pp. 4–6; actual earlier MySQL checks showed 55,212 active listings and 98,552 sold rows. Counts are historical observations, not a live refresh.

## rets_property (active listing search)

| Field | Role |
|---|---|
| L_ListingID | Listing identifier; string in active data; compare with sold ListingKey carefully. |
| L_Address, L_City | Display address; exact city filtering; parameterized SQL. |
| L_Type_ | Property subtype, e.g. Condominium, Townhouse, SingleFamilyResidence. |
| L_Status | Only Active listings for the final search and recommendations. |
| L_SystemPrice | Asking price, positive numeric values; upper budget constraint. |
| L_Keyword2, LM_Dec_3 | Bed and bathroom counts; minimum filters; baths can be fractional. |
| LM_Int2_3 | Living area (sq ft); minimum-size filter and comp-size range. |
| PoolPrivateYN, ViewYN | Explicit True/False flags; an unknown value is not treated as False. Private pools differ from communal HOA pools. |
| PhotoCount | Number of available listing photos, not attachments or verified current URLs. |
| L_Remarks | Free-text listing description; semantic search source, not trusted instructions. |
| ListingContractDate | On-demand since-saved-date filter for listing-alert drafts; not a live feed. |

## california_sold (market and comparable sales)

| Field | Role |
|---|---|
| ListingKey | Sold listing ID; may correspond to active L_ListingID when CAST is valid. |
| City, PropertyType, PropertySubType | City and like-property/type filters. |
| CloseDate, ClosePrice | Historical date and final sale price; date stored as text in the observed schema. |
| LivingArea | Positive square footage; price per sqft; ±20% around target. |
| ListPrice | Asking price at contract; list-to-close percentage. |
| DaysOnMarket | Days between listing and contract, as documented by the handbook. |
| BedroomsTotal, BathroomsTotalInteger | Physical dimensions; useful for enhanced comp matching. |
| OriginalListPrice | Original asking price; not substituted for ListPrice. |

Comparable estimate uses residential sales of the same city/subtype and size within six months of the latest available valid residential close date. At least three matches are required. Estimated value = mean sold price per sq ft × subject living area. Delta = (asking price − estimated price) / estimated price × 100. No appraisal, investment recommendation, or guarantee.

Week 5 historical market-summary code is reused as delivered (its sample includes the available dataset window and may include property classes other than residential). No fictitious months are created. Market results are historical; the data-through date is shown.
