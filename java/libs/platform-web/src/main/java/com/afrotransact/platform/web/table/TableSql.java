package com.afrotransact.platform.web.table;

import java.util.List;
import java.util.Map;

/**
 * The SQL of a {@link TableQuery}. Column names and expressions come from the repository's own code; everything a request
 * sends is a named parameter.
 */
public final class TableSql {

    private TableSql() {
    }

    /**
     * {@code and (...)} for a where clause, or nothing without search terms.
     *
     * @param document  a lower-case SQL expression holding the row's searchable text
     * @param idColumns columns matched against {@link TableQuery#also()}
     */
    public static String matching(TableQuery table, String document, List<String> idColumns,
                                  Map<String, Object> params) {
        if (table.terms().isEmpty()) {
            return "";
        }
        StringBuilder sql = new StringBuilder(" and ((");
        for (int i = 0; i < table.terms().size(); i++) {
            sql.append(i == 0 ? "" : " and ").append(document).append(" like :term").append(i);
            params.put("term" + i, "%" + table.terms().get(i).replace("\\", "\\\\").replace("%", "\\%")
                    .replace("_", "\\_") + "%");
        }
        sql.append(')');
        if (!table.also().isEmpty() && !idColumns.isEmpty()) {
            params.put("also", table.also());
            idColumns.forEach(column -> sql.append(" or ").append(column).append(" in (:also)"));
        }
        return sql.append(')').toString();
    }

    /** The order by list: only the listed keys sort, then {@code otherwise} (which makes the order total). */
    public static String ordering(TableQuery table, Map<String, String> columns, String otherwise) {
        StringBuilder sql = new StringBuilder();
        for (TableQuery.Sort key : table.sort()) {
            String column = columns.get(key.key());
            if (column != null) {
                sql.append(column).append(key.descending() ? " desc" : " asc").append(" nulls last, ");
            }
        }
        return sql.append(otherwise).toString();
    }
}
