package com.afrotransact.module.core;

import java.util.ArrayList;
import java.util.List;
import javax.sql.DataSource;

import org.apache.commons.logging.Log;
import org.apache.commons.logging.LogFactory;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.FlywayException;
import org.flywaydb.core.api.MigrationInfo;
import org.flywaydb.core.api.configuration.FluentConfiguration;
import org.flywaydb.core.api.output.MigrateResult;

/** Runs one module's Flyway history against its own database; a failure aborts the start and names the module. */
final class ModuleMigration {

    private static final Log LOG = LogFactory.getLog(ModuleMigration.class);

    private ModuleMigration() {
    }

    static ModuleStatus run(ModuleDefinition module, ModuleProperties properties, DataSource dataSource,
                            ClassLoader classLoader) {
        String database = ModuleDataSources.databaseName(properties.datasource().url());
        String schema = properties.schemaMode() ? properties.schemaName(module.name()) : null;
        if (schema != null) {
            database = database + "/" + schema;
        }
        if (!properties.flyway().enabled()) {
            LOG.info("Module '" + module.name() + "': migrations are switched off (database '" + database + "')");
            return new ModuleStatus(module.name(), database, "unknown", 0);
        }
        List<String> locations = properties.flyway().locations().isEmpty()
                ? List.of("classpath:db/platform", "classpath:modules/" + module.name() + "/db/migration")
                : properties.flyway().locations();
        try {
            // A refused or reset connection at start (a provider's new-connection rate limit, a database still waking up) is retried with
            // a growing pause (1 s, 2 s, 4 s ... up to the interval) instead of failing the whole deployable and crash-looping into the
            // same limit again. AT_FLYWAY_CONNECT_RETRIES=0 restores fail-fast.
            FluentConfiguration configuration = Flyway.configure(classLoader).dataSource(dataSource)
                    .connectRetries(envInt("AT_FLYWAY_CONNECT_RETRIES", 10))
                    .connectRetriesInterval(envInt("AT_FLYWAY_CONNECT_RETRIES_INTERVAL", 30))
                    .locations(new ArrayList<>(locations).toArray(String[]::new));
            if (schema != null) {
                // The module's own schema holds its tables and its own flyway_schema_history; the role cannot create schemas.
                configuration.schemas(schema).defaultSchema(schema).createSchemas(false);
            }
            Flyway flyway = configuration.load();
            MigrateResult result = flyway.migrate();
            MigrationInfo current = flyway.info().current();
            String version = current == null || current.getVersion() == null ? "none" : current.getVersion().toString();
            LOG.info("Module '" + module.name() + "': database '" + database + "' at schema version " + version + " ("
                    + result.migrationsExecuted + " migration(s) applied now)");
            return new ModuleStatus(module.name(), database, version, result.migrationsExecuted);
        } catch (FlywayException ex) {
            throw new ModuleStartupException(module.name(), "failed to migrate database '" + database + "' at "
                    + locations, ex);
        }
    }

    static int envInt(String name, int fallback) {
        String value = System.getenv(name);
        if (value == null || value.isBlank()) {
            return fallback;
        }
        try {
            return Math.max(0, Integer.parseInt(value.trim()));
        } catch (NumberFormatException ex) {
            LOG.warn(name + "='" + value + "' is not a number; using " + fallback);
            return fallback;
        }
    }
}
