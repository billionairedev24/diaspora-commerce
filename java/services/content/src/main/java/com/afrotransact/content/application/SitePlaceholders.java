package com.afrotransact.content.application;

import java.util.HashMap;
import java.util.Map;

import com.afrotransact.content.domain.site.SiteConfig;
import com.afrotransact.content.port.SiteConfigRepository;

/** Placeholder values derived from the live site config ({support}, {phone}, {address}…). */
final class SitePlaceholders {

    private SitePlaceholders() {
    }

    static Map<String, String> from(SiteConfigRepository configs) {
        Map<String, String> values = new HashMap<>();
        configs.latest().ifPresent((SiteConfig c) -> {
            values.putAll(c.contacts().emails());
            values.put("phone", c.contacts().supportPhoneDisplay());
            values.put("phoneE164", c.contacts().supportPhone());
            values.put("address", c.contacts().address().singleLine());
            values.put("smsProgramName", c.smsProgramName());
        });
        return values;
    }
}
