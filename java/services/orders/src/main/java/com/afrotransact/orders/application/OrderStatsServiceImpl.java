package com.afrotransact.orders.application;

import com.afrotransact.orders.port.OrderRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
class OrderStatsServiceImpl implements OrderStatsService {

    private final OrderRepository orders;

    OrderStatsServiceImpl(OrderRepository orders) {
        this.orders = orders;
    }

    @Override
    @Transactional
    public int refresh() {
        return orders.refreshStats();
    }
}
