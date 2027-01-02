package com.afrotransact.catalog.adapter.out.persistence;

import com.afrotransact.platform.web.table.TableSql;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashSet;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

import com.afrotransact.catalog.domain.Atin;
import com.afrotransact.catalog.domain.Gtin;
import com.afrotransact.catalog.domain.GtinAlreadyUsed;
import com.afrotransact.catalog.domain.GtinReader;
import com.afrotransact.catalog.domain.ListingOwner;
import com.afrotransact.catalog.domain.ListingOwnerKind;
import com.afrotransact.catalog.domain.PackageDimensions;
import com.afrotransact.catalog.domain.Product;
import com.afrotransact.catalog.domain.ProductStatus;
import com.afrotransact.catalog.domain.Variant;
import com.afrotransact.catalog.domain.tax.LiveRequiresTax;
import com.afrotransact.catalog.domain.tax.VariantTax;
import com.afrotransact.catalog.port.ProductRepository;
import com.afrotransact.platform.web.error.ConflictException;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcProductRepository implements ProductRepository {

    private static final String SELECT = """
            select id, atin, owner_kind, owner_org, category_id, category_request_id, product_type, title,
                   attributes::text as attributes, images::text as images, variation_theme, status, moderation_note,
                   created_at, updated_at, version, preorder_eligible, ships_now, listing::text as listing
            from product
            """;

    private final JdbcClient jdbc;
    private final JsonCodec json;

    JdbcProductRepository(JdbcClient jdbc, JsonCodec json) {
        this.jdbc = jdbc;
        this.json = json;
    }

    /**
     * LIVE products with a variant that has no stored, resolved tax decision (gate status not READY, or no decision
     * object), or with no variant at all. Always empty when the tax gate holds (docs/engineering/tax-gate-paths.md).
     */
    private static final String LIVE_WITHOUT_DECISION = """
            status = 'LIVE'
              and (not exists (select 1 from product_variant v where v.product_id = product.id)
                   or exists (select 1 from product_variant v
                              where v.product_id = product.id
                                and (v.tax_status <> 'READY' or jsonb_typeof(v.tax_decision) is distinct from 'object')))
            """;

    @Override
    public Product insert(Product p) {
        LiveRequiresTax.require(p);
        claimGtins(p);
        jdbc.sql("""
                insert into product (id, atin, owner_kind, owner_org, category_id, category_request_id, product_type,
                                     title, attributes, images, variation_theme, status, moderation_note,
                                     created_at, updated_at, version, preorder_eligible, ships_now, listing)
                values (:id, :atin, :ownerKind, :ownerOrg, :categoryId, :categoryRequestId, :productType, :title,
                        cast(:attributes as jsonb), cast(:images as jsonb), :theme, :status, :note,
                        :createdAt, :updatedAt, 0, :preorderEligible, :shipsNow, cast(:listing as jsonb))
                """)
                .params(params(p))
                .update();
        insertVariants(p);
        return findById(p.id()).orElseThrow();
    }

    /**
     * Takes the barcodes of the product's variants for this transaction: a lock per 14-digit key (taken in order, so two
     * writers cannot deadlock) and a look at who already claims it. Two sellers creating the same item at the same moment
     * are serialised here, and the second one is told which page won. The unique index on gtin_claim stays as the last
     * line of defence ({@link #update} turns a violation of it into the same answer).
     */
    private void claimGtins(Product p) {
        if (p.status() == ProductStatus.REJECTED || p.status() == ProductStatus.MERGED) {
            return;
        }
        List<String> keys = p.variants().stream()
                .filter(v -> !v.gtinExempt() && v.gtin() != null && !v.gtin().isBlank())
                .map(v -> GtinReader.key14(Gtin.digits(v.gtin()))).distinct().sorted().toList();
        for (String key : keys) {
            jdbc.sql("select 1 from (select pg_advisory_xact_lock(hashtextextended(:k, 0))) l")
                    .param("k", "gtin14:" + key).query(Integer.class).single();
            jdbc.sql("""
                    select p.atin from product_variant v join product p on p.id = v.product_id
                    where v.gtin_claim = :k and v.product_id <> :own limit 1
                    """).param("k", key).param("own", p.id()).query(String.class).optional().ifPresent(atin -> {
                throw new GtinAlreadyUsed(key, atin.trim());
            });
        }
    }

    @Override
    public boolean mirrorVariantQuantity(String ownerOrg, String variantAtin, int quantity) {
        int rows = jdbc.sql("""
                update product_variant set quantity = :quantity
                where atin = :atin and quantity <> :quantity
                  and product_id in (select id from product where owner_org = :org)
                """)
                .param("quantity", quantity).param("atin", variantAtin).param("org", ownerOrg).update();
        if (rows == 0) {
            return false;
        }
        jdbc.sql("""
                update product set version = version + 1, updated_at = now()
                where id = (select product_id from product_variant where atin = :atin)
                """).param("atin", variantAtin).update();
        return true;
    }

    @Override
    public Product update(Product p) {
        LiveRequiresTax.require(p);
        Map<String, Object> params = params(p);
        params.put("version", p.version());
        int rows;
        try {
            rows = updateRow(params);
        } catch (DuplicateKeyException ex) {
            // A rejected page that is resubmitted claims its barcodes again; somebody else took one in the meantime.
            throw new GtinAlreadyUsed(null, null);
        }
        if (rows == 0) {
            if (deletion(p.id()).isPresent()) {
                throw new ConflictException("catalog.product-deleted",
                        "This listing was deleted; restore it before changing it");
            }
            throw new ConflictException("catalog.concurrent-update",
                    "Product " + p.id() + " was changed by someone else; reload and try again");
        }
        return findById(p.id()).orElseThrow();
    }

    @Override
    public void delete(UUID id, String by, String reason, boolean tookDown, Instant now) {
        jdbc.sql("update product set deleted_at = :now, deleted_by = :by, delete_reason = :reason, "
                        + "deleted_took_down = :took, updated_at = :now where id = :id and deleted_at is null")
                .param("id", id).param("by", by).param("reason", reason).param("took", tookDown)
                .param("now", Timestamp.from(now)).update();
    }

    @Override
    public Optional<Deletion> deletion(UUID id) {
        return jdbc.sql("select deleted_at, deleted_took_down from product where id = :id and deleted_at is not null")
                .param("id", id)
                .query((rs, row) -> new Deletion(rs.getTimestamp(1).toInstant(), rs.getBoolean(2))).optional();
    }

    @Override
    public void undelete(UUID id) {
        jdbc.sql("update product set deleted_at = null, deleted_by = null, delete_reason = null, "
                        + "deleted_took_down = false where id = :id")
                .param("id", id).update();
    }

    private int updateRow(Map<String, Object> params) {
        return jdbc.sql("""
                update product set category_id = :categoryId, product_type = :productType, title = :title,
                       attributes = cast(:attributes as jsonb), images = cast(:images as jsonb),
                       variation_theme = :theme, status = :status, moderation_note = :note,
                       preorder_eligible = :preorderEligible, ships_now = :shipsNow,
                       listing = cast(:listing as jsonb), updated_at = :updatedAt, version = version + 1
                where id = :id and version = :version and deleted_at is null
                """)
                .params(params)
                .update();
    }

    @Override
    public Product updateWithVariants(Product p) {
        LiveRequiresTax.require(p);
        claimGtins(p);
        Product current = findById(p.id()).orElseThrow();
        Set<UUID> kept = new HashSet<>();
        p.variants().forEach(v -> kept.add(v.id()));
        for (Variant old : current.variants()) {
            if (!kept.contains(old.id())) {
                jdbc.sql("delete from product_variant where id = :id").param("id", old.id()).update();
            }
        }
        Set<UUID> existing = new HashSet<>();
        current.variants().forEach(v -> existing.add(v.id()));
        int position = 0;
        for (Variant v : p.variants()) {
            if (existing.contains(v.id())) {
                jdbc.sql("""
                        update product_variant set seller_sku = :sku, gtin = :gtin, gtin_exempt = :exempt,
                               options = cast(:options as jsonb), price_minor = :price, currency = :currency,
                               quantity = :quantity, position = :position, compare_at_minor = :compareAt,
                               images = cast(:images as jsonb), seller_sku_generated = :skuGenerated,
                               tax_facts = cast(:taxFacts as jsonb), tax_status = :taxStatus,
                               missing_tax_facts = cast(:missingTaxFacts as jsonb),
                               tax_decision = cast(:taxDecision as jsonb),
                               package_length_in = :pkgLength, package_width_in = :pkgWidth,
                               package_height_in = :pkgHeight, package_weight_lb = :pkgWeight
                        where id = :id
                        """)
                        .params(variantParams(p, v, position++))
                        .update();
            } else {
                insertVariant(p, v, position++);
            }
        }
        return update(p);
    }

    @Override
    public void saveVariantTax(UUID variantId, VariantTax tax) {
        jdbc.sql("""
                update product_variant set tax_facts = cast(:facts as jsonb), tax_status = :status,
                       missing_tax_facts = cast(:missing as jsonb), tax_decision = cast(:decision as jsonb)
                where id = :id
                """)
                .param("id", variantId).param("facts", json.write(tax.facts())).param("status", tax.status().name())
                .param("missing", json.write(tax.missing()))
                .param("decision", tax.decision() == null ? null : json.write(tax.decision())).update();
    }

    @Override
    public List<Product> findByTaxProfile(String taxProfileId, UUID afterId, int limit) {
        String sql = SELECT + " where deleted_at is null and category_id in (select id from category where tax_profile_id = :profile "
                + "or parent_id in (select id from category where tax_profile_id = :profile)) "
                + (afterId == null ? "" : "and id > :after ") + "order by id limit :limit";
        JdbcClient.StatementSpec spec = jdbc.sql(sql).param("profile", taxProfileId).param("limit", limit);
        if (afterId != null) {
            spec = spec.param("after", afterId);
        }
        return withVariants(spec
                .query(this::mapProduct).list());
    }

    @Override
    public List<Product> findLiveWithoutTaxDecision(int offset, int limit) {
        return withVariants(jdbc.sql(SELECT + " where " + LIVE_WITHOUT_DECISION + " order by id limit :limit offset :offset")
                .param("limit", limit).param("offset", offset).query(this::mapProduct).list());
    }

    @Override
    public List<Product> findLiveAfter(UUID afterId, int limit) {
        String sql = SELECT + " where status = 'LIVE' " + (afterId == null ? "" : "and id > :after ")
                + "order by id limit :limit";
        JdbcClient.StatementSpec spec = jdbc.sql(sql).param("limit", limit);
        if (afterId != null) {
            spec = spec.param("after", afterId);
        }
        return withVariants(spec.query(this::mapProduct).list());
    }

    @Override
    public long countLiveWithoutTaxDecision() {
        return jdbc.sql("select count(*) from product where " + LIVE_WITHOUT_DECISION).query(Long.class).single();
    }

    @Override
    public Optional<Product> findById(UUID id) {
        return one(SELECT + " where id = :v", id);
    }

    @Override
    public Optional<Product> findByAtin(Atin atin) {
        return one(SELECT + " where atin = :v", atin.value());
    }

    @Override
    public Optional<Product> findByVariantAtin(Atin variantAtin) {
        return one(SELECT + " where id = (select product_id from product_variant where atin = :v)", variantAtin.value());
    }

    @Override
    public Optional<Product> findByVariantGtin(String gtin) {
        String digits = Gtin.digits(gtin);
        if (digits.isEmpty()) {
            return Optional.empty();
        }
        return one(SELECT + " where id = (select product_id from product_variant where gtin_claim = :v limit 1)",
                GtinReader.key14(digits));
    }

    @Override
    public List<Product> findByBrandAndMpn(String brandId, String mpnAttributeKey, String mpnKey) {
        // The expression is the one product_brand_mpn indexes for the default attribute key (model).
        return withVariants(jdbc.sql(SELECT + """
                 where attributes ->> 'brand_id' = :brand and mpn_key(attributes ->> :key) = :mpn
                   and status not in ('REJECTED', 'MERGED')
                 order by created_at desc
                """).param("brand", brandId).param("key", mpnAttributeKey).param("mpn", mpnKey)
                .query(this::mapProduct).list());
    }

    @Override
    public long countPagesWithBarcode(String brandId) {
        return jdbc.sql("""
                select count(*) from product p
                where p.attributes ->> 'brand_id' = :brand and p.status not in ('REJECTED', 'MERGED')
                  and exists (select 1 from product_variant v where v.product_id = p.id and v.gtin_claim is not null)
                """).param("brand", brandId).query(Long.class).single();
    }

    @Override
    public List<Product> findByBrand(String brandId, int limit) {
        return withVariants(jdbc.sql(SELECT + """
                 where attributes ->> 'brand_id' = :brand and status not in ('REJECTED', 'MERGED')
                 order by created_at desc limit :limit
                """).param("brand", brandId).param("limit", limit).query(this::mapProduct).list());
    }

    @Override
    public List<Product> findByCategoryRequest(UUID categoryRequestId) {
        return withVariants(jdbc.sql(SELECT + " where category_request_id = :v and deleted_at is null").param("v", categoryRequestId)
                .query(this::mapProduct).list());
    }

    @Override
    public List<Product> findByOwnerOrg(String orgId) {
        return withVariants(jdbc.sql(SELECT + " where owner_org = :org and deleted_at is null order by created_at").param("org", orgId)
                .query(this::mapProduct).list());
    }

    @Override
    public List<Product> findBySizeChart(UUID sizeChartId, int limit) {
        return withVariants(jdbc.sql(SELECT + " where listing ->> 'sizeChartId' = :chart order by created_at limit :limit")
                .param("chart", sizeChartId.toString()).param("limit", limit).query(this::mapProduct).list());
    }

    @Override
    public Map<UUID, Long> countBySizeCharts(Collection<UUID> sizeChartIds) {
        Map<UUID, Long> out = new HashMap<>();
        if (sizeChartIds.isEmpty()) {
            return out;
        }
        jdbc.sql("""
                select listing ->> 'sizeChartId' as chart, count(*) as n from product
                where listing ->> 'sizeChartId' in (:charts) group by 1
                """)
                .param("charts", sizeChartIds.stream().map(UUID::toString).toList())
                .query((rs, i) -> out.put(UUID.fromString(rs.getString("chart")), rs.getLong("n"))).list();
        return out;
    }

    @Override
    public List<Product> findByOwnerOrgAfter(String orgId, UUID afterId, int limit) {
        String sql = SELECT + (afterId == null ? " where owner_org = :org" : " where owner_org = :org and id > :after")
                + " order by id limit :limit";
        JdbcClient.StatementSpec spec = jdbc.sql(sql).param("org", orgId).param("limit", limit);
        if (afterId != null) {
            spec = spec.param("after", afterId);
        }
        return withVariants(spec.query(this::mapProduct).list());
    }

    @Override
    public List<Product> findForExport(Set<ProductStatus> statuses, UUID afterId, Instant since, int limit) {
        StringBuilder where = new StringBuilder(" where status in (:statuses)");
        Map<String, Object> params = new HashMap<>();
        params.put("statuses", statuses.stream().map(ProductStatus::name).toList());
        params.put("limit", limit);
        if (afterId != null) {
            where.append(" and id > :after");
            params.put("after", afterId);
        }
        if (since != null) {
            where.append("""
                     and (updated_at >= :since
                          or id in (select product_id from product_rating where updated_at >= :since)
                          or owner_org in (select org_id from org_listing_suppression where changed_at >= :since))
                    """);
            params.put("since", Timestamp.from(since));
        }
        return withVariants(jdbc.sql(SELECT + where + " order by id limit :limit").params(params)
                .query(this::mapProduct).list());
    }

    private static final String WORDS = "lower(concat_ws(' | ', atin, title, replace(product_type, '_', ' '), "
            + "replace(status, '_', ' '), status))";
    private static final Map<String, String> SORTS = Map.of("atin", "atin", "title", "lower(title)",
            "productType", "product_type", "status", "status");

    @Override
    public ProductPage search(ProductQuery q) {
        StringBuilder where = new StringBuilder(q.deleted() ? " where deleted_at is not null"
                : " where deleted_at is null");
        Map<String, Object> params = new HashMap<>();
        if (q.ownerOrgId() != null) {
            where.append(" and owner_org = :org");
            params.put("org", q.ownerOrgId());
        }
        if (q.status() != null) {
            where.append(" and status = :status");
            params.put("status", q.status().name());
        }
        if (q.heldForTax()) {
            // Closed by the tax gate: back in review with the tax-hold note (Product.heldForTax()).
            where.append(" and status = 'IN_REVIEW' and moderation_note = :holdNote");
            params.put("holdNote", Product.TAX_HOLD_NOTE);
        }
        if (q.text() != null && !q.text().isBlank()) {
            where.append(" and (title ilike :text or atin = upper(:raw))");
            params.put("text", "%" + q.text().trim() + "%");
            params.put("raw", q.text().trim());
        }
        where.append(TableSql.matching(q.table(), WORDS, List.of("owner_org"), params));
        long total = jdbc.sql("select count(*) from product" + where).params(params).query(Long.class).single();
        params.put("limit", q.size());
        params.put("offset", (long) q.page() * q.size());
        List<Product> items = withVariants(jdbc.sql(SELECT + where + " order by "
                + TableSql.ordering(q.table(), SORTS, "created_at desc, id") + " limit :limit offset :offset")
                .params(params).query(this::mapProduct).list());
        return new ProductPage(items, total, q.page(), q.size());
    }

    @Override
    public List<Product> findLiveByNameWords(List<String> words, int limit) {
        if (words.isEmpty() || limit < 1) {
            return List.of();
        }
        StringBuilder hits = new StringBuilder();
        Map<String, Object> params = new HashMap<>();
        for (int i = 0; i < words.size(); i++) {
            String w = words.get(i).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
            hits.append(i == 0 ? "" : " + ").append("(case when title ilike :w").append(i)
                    .append(" or attributes ->> 'brand' ilike :w").append(i).append(" then 1 else 0 end)");
            params.put("w" + i, "%" + w + "%");
        }
        params.put("need", words.size() > 2 ? words.size() - 1 : words.size());
        params.put("limit", limit);
        String sql = "select * from (" + SELECT.replace("from product", ", (" + hits + ") as hits from product")
                + " where status = 'LIVE'"
                + " and not exists (select 1 from org_listing_suppression s where s.org_id = product.owner_org and s.hidden)"
                + ") q where hits >= :need order by hits desc, length(title), atin limit :limit";
        return withVariants(jdbc.sql(sql).params(params).query(this::mapProduct).list());
    }

    @Override
    public Optional<Product> findBySellerSku(String orgId, String sellerSku) {
        return one(SELECT + " where id = (select product_id from product_variant where owner_org = :org and seller_sku = :v)",
                "org", orgId, sellerSku);
    }

    @Override
    public Map<String, SkuOwner> productsBySku(String orgId, Collection<String> sellerSkus) {
        Map<String, SkuOwner> out = new HashMap<>();
        List<String> all = List.copyOf(sellerSkus);
        for (int from = 0; from < all.size(); from += 1000) {
            jdbc.sql("""
                    select v.seller_sku, v.product_id, p.product_type from product_variant v
                    join product p on p.id = v.product_id
                    where v.owner_org = :org and v.seller_sku in (:skus)
                    """)
                    .param("org", orgId).param("skus", all.subList(from, Math.min(all.size(), from + 1000)))
                    .query((rs, n) -> out.put(rs.getString("seller_sku"),
                            new SkuOwner(rs.getObject("product_id", UUID.class), rs.getString("product_type"))))
                    .list();
        }
        return out;
    }

    @Override
    public Set<String> takenSellerSkus(String orgId, Collection<String> sellerSkus) {
        if (sellerSkus.isEmpty()) {
            return Set.of();
        }
        return new HashSet<>(jdbc.sql("select seller_sku from product_variant where owner_org = :org and seller_sku in (:skus)")
                .param("org", orgId).param("skus", List.copyOf(sellerSkus)).query(String.class).list());
    }

    @Override
    public Set<String> existingGtins(Collection<String> gtins) {
        if (gtins.isEmpty()) {
            return Set.of();
        }
        Map<String, List<String>> byKey = new HashMap<>();
        for (String g : gtins) {
            String digits = Gtin.digits(g);
            if (!digits.isEmpty()) {
                byKey.computeIfAbsent(GtinReader.key14(digits), k -> new ArrayList<>()).add(g);
            }
        }
        if (byKey.isEmpty()) {
            return Set.of();
        }
        Set<String> out = new HashSet<>();
        jdbc.sql("select distinct gtin_claim from product_variant where gtin_claim in (:keys)")
                .param("keys", List.copyOf(byKey.keySet())).query(String.class).list()
                .forEach(key -> out.addAll(byKey.getOrDefault(key.trim(), List.of())));
        return out;
    }

    @Override
    public boolean sellerSkuTaken(String orgId, String sellerSku) {
        return jdbc.sql("select exists(select 1 from product_variant where owner_org = :org and seller_sku = :sku)")
                .param("org", orgId).param("sku", sellerSku).query(Boolean.class).single();
    }

    @Override
    public Map<UUID, Long> countByCategory(Set<ProductStatus> excluding) {
        List<String> skipped = excluding.stream().map(ProductStatus::name).toList();
        Map<UUID, Long> counts = new HashMap<>();
        jdbc.sql("""
                select category_id, count(*) as n from product
                where category_id is not null and (cardinality(cast(:skipped as text[])) = 0
                      or status <> all(cast(:skipped as text[])))
                group by category_id
                """).param("skipped", skipped.toArray(new String[0]))
                .query(rs -> {
                    counts.put(rs.getObject("category_id", UUID.class), rs.getLong("n"));
                });
        return counts;
    }

    @Override
    public Map<String, Long> countByProductType() {
        Map<String, Long> counts = new HashMap<>();
        jdbc.sql("select product_type, count(*) as n from product group by product_type")
                .query(rs -> {
                    counts.put(rs.getString("product_type"), rs.getLong("n"));
                });
        return counts;
    }

    @Override
    public Map<UUID, Long> countByCategoryRequest(Collection<UUID> requestIds) {
        Map<UUID, Long> counts = new HashMap<>();
        if (requestIds.isEmpty()) {
            return counts;
        }
        jdbc.sql("""
                select category_request_id, count(*) as n from product
                where category_request_id in (:ids) and status = 'PENDING_CATEGORY_APPROVAL'
                group by category_request_id
                """).param("ids", requestIds)
                .query(rs -> {
                    counts.put(rs.getObject("category_request_id", UUID.class), rs.getLong("n"));
                });
        return counts;
    }

    private Optional<Product> one(String sql, Object value) {
        List<Product> found = jdbc.sql(sql).param("v", value).query(this::mapProduct).list();
        return withVariants(found).stream().findFirst();
    }

    private Optional<Product> one(String sql, String name, Object param, Object value) {
        List<Product> found = jdbc.sql(sql).param(name, param).param("v", value).query(this::mapProduct).list();
        return withVariants(found).stream().findFirst();
    }

    private Map<String, Object> params(Product p) {
        Map<String, Object> m = new HashMap<>();
        m.put("id", p.id());
        m.put("atin", p.atin().value());
        m.put("ownerKind", p.owner().kind().name());
        m.put("ownerOrg", p.owner().orgId());
        m.put("categoryId", p.categoryId());
        m.put("categoryRequestId", p.categoryRequestId());
        m.put("productType", p.productTypeCode());
        m.put("title", p.title());
        m.put("attributes", json.write(p.attributes()));
        m.put("images", json.write(p.images()));
        m.put("theme", p.variationTheme());
        m.put("status", p.status().name());
        m.put("note", p.moderationNote());
        m.put("createdAt", Timestamp.from(p.createdAt()));
        m.put("updatedAt", Timestamp.from(p.updatedAt()));
        m.put("preorderEligible", p.preorderEligible());
        m.put("shipsNow", p.shipsNow());
        m.put("listing", json.write(p.details()));
        return m;
    }

    private void insertVariants(Product p) {
        int position = 0;
        for (Variant v : p.variants()) {
            insertVariant(p, v, position++);
        }
    }

    private void insertVariant(Product p, Variant v, int position) {
        jdbc.sql("""
                insert into product_variant (id, product_id, atin, owner_org, seller_sku, gtin, gtin_exempt,
                                             options, price_minor, currency, quantity, position, compare_at_minor,
                                             images, seller_sku_generated, tax_facts, tax_status, missing_tax_facts,
                                             tax_decision, package_length_in, package_width_in, package_height_in,
                                             package_weight_lb)
                values (:id, :productId, :atin, :org, :sku, :gtin, :exempt, cast(:options as jsonb),
                        :price, :currency, :quantity, :position, :compareAt, cast(:images as jsonb), :skuGenerated,
                        cast(:taxFacts as jsonb), :taxStatus, cast(:missingTaxFacts as jsonb),
                        cast(:taxDecision as jsonb), :pkgLength, :pkgWidth, :pkgHeight, :pkgWeight)
                """)
                .params(variantParams(p, v, position))
                .update();
    }

    private Map<String, Object> variantParams(Product p, Variant v, int position) {
        Map<String, Object> m = new HashMap<>();
        m.put("id", v.id());
        m.put("productId", p.id());
        m.put("atin", v.atin().value());
        m.put("org", p.owner().orgId());
        m.put("sku", v.sellerSku());
        m.put("gtin", v.gtin());
        m.put("exempt", v.gtinExempt());
        m.put("options", json.write(v.options()));
        m.put("price", v.priceMinor());
        m.put("currency", v.currency());
        m.put("quantity", v.quantity());
        m.put("position", position);
        m.put("compareAt", v.compareAtMinor());
        m.put("images", json.write(v.images()));
        m.put("skuGenerated", v.sellerSkuGenerated());
        m.put("taxFacts", json.write(v.tax().facts()));
        m.put("taxStatus", v.tax().status().name());
        m.put("missingTaxFacts", json.write(v.tax().missing()));
        m.put("taxDecision", v.tax().decision() == null ? null : json.write(v.tax().decision()));
        PackageDimensions pkg = v.packaging();
        m.put("pkgLength", pkg == null ? null : pkg.lengthIn());
        m.put("pkgWidth", pkg == null ? null : pkg.widthIn());
        m.put("pkgHeight", pkg == null ? null : pkg.heightIn());
        m.put("pkgWeight", pkg == null ? null : pkg.weightLb());
        return m;
    }

    private List<Product> withVariants(List<Product> products) {
        if (products.isEmpty()) {
            return products;
        }
        Map<UUID, List<Variant>> byProduct = new LinkedHashMap<>();
        jdbc.sql("""
                select id, product_id, atin, seller_sku, gtin, gtin_exempt, options::text as options, price_minor,
                       currency, quantity, compare_at_minor, images::text as images, seller_sku_generated,
                       tax_facts::text as tax_facts, tax_status, missing_tax_facts::text as missing_tax_facts,
                       tax_decision::text as tax_decision, package_length_in, package_width_in, package_height_in,
                       package_weight_lb
                from product_variant where product_id in (:ids) order by position
                """)
                .param("ids", products.stream().map(Product::id).toList())
                .query((rs, n) -> {
                    Variant v = new Variant(rs.getObject("id", UUID.class), new Atin(rs.getString("atin")),
                            rs.getString("seller_sku"), rs.getString("gtin"), rs.getBoolean("gtin_exempt"),
                            json.stringMap(rs.getString("options")), rs.getLong("price_minor"),
                            rs.getString("currency"), rs.getInt("quantity"),
                            rs.getObject("compare_at_minor", Long.class), json.images(rs.getString("images")),
                            rs.getBoolean("seller_sku_generated"), json.variantTax(rs.getString("tax_facts"),
                            rs.getString("tax_status"), rs.getString("missing_tax_facts"), rs.getString("tax_decision")),
                            packageOf(rs));
                    byProduct.computeIfAbsent(rs.getObject("product_id", UUID.class), k -> new ArrayList<>()).add(v);
                    return v;
                })
                .list();
        return products.stream()
                .map(p -> p.withVariants(byProduct.getOrDefault(p.id(), List.of())))
                .toList();
    }

    /** The variant's own package; null when none is stored. */
    private static PackageDimensions packageOf(ResultSet rs) throws SQLException {
        Double length = rs.getObject("package_length_in", Double.class);
        if (length == null) {
            return null;
        }
        return new PackageDimensions(length, rs.getDouble("package_width_in"), rs.getDouble("package_height_in"),
                rs.getDouble("package_weight_lb"));
    }

    private Product mapProduct(ResultSet rs, int rowNum) throws SQLException {
        return new Product(
                rs.getObject("id", UUID.class),
                new Atin(rs.getString("atin")),
                new ListingOwner(ListingOwnerKind.valueOf(rs.getString("owner_kind")), rs.getString("owner_org")),
                rs.getObject("category_id", UUID.class),
                rs.getObject("category_request_id", UUID.class),
                rs.getString("product_type"),
                rs.getString("title"),
                json.stringMap(rs.getString("attributes")),
                json.images(rs.getString("images")),
                rs.getString("variation_theme"),
                List.of(),
                ProductStatus.valueOf(rs.getString("status")),
                rs.getString("moderation_note"),
                rs.getTimestamp("created_at").toInstant(),
                rs.getTimestamp("updated_at").toInstant(),
                rs.getLong("version"),
                rs.getBoolean("preorder_eligible"),
                rs.getBoolean("ships_now"),
                json.listing(rs.getString("listing")));
    }
}
