package com.afrotransact.inventory.adapter.out.persistence;

import java.sql.Timestamp;
import java.time.Instant;

import com.afrotransact.inventory.application.ReceiveCommand;
import com.afrotransact.inventory.port.ReceiptSourceRepository;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
class JdbcReceiptSourceRepository implements ReceiptSourceRepository {

    private final JdbcClient jdbc;

    JdbcReceiptSourceRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    public void save(String receiptRef, String ownerOrg, ReceiveCommand.Source source, String recordedBy, Instant at) {
        jdbc.sql("""
                insert into receipt_source (owner_org, receipt_ref, kind, supplier_name, origin_country, recorded_by,
                    recorded_at)
                values (:owner, :ref, :kind, :supplier, :country, :by, :at)
                on conflict (owner_org, receipt_ref) do nothing
                """)
                .param("owner", ownerOrg).param("ref", receiptRef).param("kind", source.kind().name())
                .param("supplier", source.supplierName()).param("country", source.originCountry())
                .param("by", recordedBy).param("at", Timestamp.from(at)).update();
    }
}
