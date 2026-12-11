package com.afrotransact.seller.application;

import com.afrotransact.seller.domain.ApplicationData;

/**
 * Gives a newly approved organisation its business address as its first (default) ship-from location, so a seller who turns on AfroTransact
 * collection never has to type an address it already gave. It never fails an approval: a business address that is incomplete or cannot be
 * located leaves the seller to add a location in Seller Center.
 */
public interface ShipFromSeeding {

    void seedFromBusiness(String orgId, ApplicationData data);
}
