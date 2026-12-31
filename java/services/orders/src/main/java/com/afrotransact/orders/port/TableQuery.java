package com.afrotransact.orders.port;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * What a table's search box and column headers ask for: every term must be found in the row, and rows are ordered by the
 * sort keys. Written {@code q=ada denver} and {@code sort=totalMinor,desc;placedAt,asc}.
 */
public record TableQuery(List<String> terms, List<Sort> sort) {

    public static final TableQuery NONE = new TableQuery(List.of(), List.of());
    private static final int MAX_TERMS = 8;
    private static final int MAX_KEYS = 3;

    public record Sort(String key, boolean descending) {
    }

    public static TableQuery of(String q, String sort) {
        List<String> terms = q == null || q.isBlank() ? List.of()
                : List.of(q.strip().toLowerCase(Locale.ROOT).split("\\s+")).stream().limit(MAX_TERMS).toList();
        List<Sort> keys = new ArrayList<>();
        for (String part : sort == null ? new String[0] : sort.split(";")) {
            String[] fields = part.strip().split(",", 2);
            if (!fields[0].isBlank() && keys.size() < MAX_KEYS) {
                keys.add(new Sort(fields[0].strip(), fields.length > 1 && "desc".equalsIgnoreCase(fields[1].strip())));
            }
        }
        return new TableQuery(terms, List.copyOf(keys));
    }

    public boolean plain() {
        return terms.isEmpty() && sort.isEmpty();
    }
}
