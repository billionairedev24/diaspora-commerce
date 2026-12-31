package com.afrotransact.orders.port;

import java.time.LocalDate;
import java.util.List;

/**
 * The dashboard's figures for orders created in a range: added up by the database, over every order. Cancelled and unpaid
 * orders are not sales and are left out.
 */
public record OrderStats(long count, long grossMinor, List<Day> byDay, List<Category> byCategory) {

    /** One UTC day, by the day the order was placed; {@code netMinor} is items less discounts. */
    public record Day(LocalDate day, long count, long grossMinor, long netMinor) {
    }

    /** Orders that bought anything of a category. */
    public record Category(String category, long orders) {
    }
}
