/** The 15 InfoBanjir state codes, in the order people expect them. */
export const STATE_CODES = ["PLS", "KDH", "PNG", "PRK", "SEL", "WLH", "NSN", "MLK", "JHR", "PHG", "TRG", "KEL", "SRK", "SAB", "WLP"] as const;
export const isStateCode = (c: string) => (STATE_CODES as readonly string[]).includes(c.toUpperCase());
