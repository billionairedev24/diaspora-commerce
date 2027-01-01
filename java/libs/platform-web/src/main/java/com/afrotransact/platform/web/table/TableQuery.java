package com.afrotransact.platform.web.table;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * What a table's search box and column headers ask for: every term must be found in the row, and rows are ordered by the
 * sort keys. Written {@code q=ada denver} and {@code sort=amountMinor,desc;openedAt,asc}.
 *
 * <p>{@code also} are the ids behind the typed words when those words are a name another service owns (a customer, a
 * seller): a row that refers to one of them matches too.
 */
public record TableQuery(List<String> terms, List<Sort> sort, List<String> also) {

    public static final TableQuery NONE = new TableQuery(List.of(), List.of(), List.of());
    private static final int MAX_TERMS = 8;
    private static final int MAX_KEYS = 3;
    private static final int MAX_IDS = 100;

    public record Sort(String key, boolean descending) {
    }

    public static TableQuery of(String q, String sort, List<String> also) {
        List<String> terms = q == null || q.isBlank() ? List.of()
                : List.of(q.strip().toLowerCase(Locale.ROOT).split("\\s+")).stream().limit(MAX_TERMS).toList();
        List<Sort> keys = new ArrayList<>();
        for (String part : sort == null ? new String[0] : sort.split(";")) {
            String[] fields = part.strip().split(",", 2);
            if (!fields[0].isBlank() && keys.size() < MAX_KEYS) {
                keys.add(new Sort(fields[0].strip(), fields.length > 1 && "desc".equalsIgnoreCase(fields[1].strip())));
            }
        }
        List<String> ids = terms.isEmpty() || also == null ? List.of()
                : also.stream().filter(id -> !id.isBlank()).distinct().limit(MAX_IDS).toList();
        return new TableQuery(terms, List.copyOf(keys), ids);
    }
}
