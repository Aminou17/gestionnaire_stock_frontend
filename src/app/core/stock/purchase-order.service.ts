import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";

import { API_URL } from "../api.config";
import {
    NewPurchaseCost,
    NewPurchaseOrder,
    PurchaseReception,
    PurchaseOrder,
    PurchaseOrderFilters,
    PurchaseOrderPage,
} from "./purchase-order.model";

@Injectable({ providedIn: "root" })
export class PurchaseOrderService {
    private http = inject(HttpClient);

    getOrders(filters: PurchaseOrderFilters) {
        const params: Record<string, string | number> = {
            page: filters.page,
            limit: filters.limit,
        };
        if (filters.status) params["status"] = filters.status;
        if (filters.from) params["from"] = filters.from;

        return this.http.get<PurchaseOrderPage>(`${API_URL}/purchase_orders`, { params });
    }

    getOrder(id: number) {
        return this.http.get<PurchaseOrder>(`${API_URL}/purchase_orders/${id}`);
    }

    createOrder(order: NewPurchaseOrder) {
        return this.http.post<{ id: number }>(`${API_URL}/purchase_orders`, order);
    }

    addCost(id: number, cost: NewPurchaseCost) {
        return this.http.post<unknown>(`${API_URL}/purchase_orders/${id}/costs`, cost);
    }

    cancelOrder(id: number) {
        return this.http.post<unknown>(`${API_URL}/purchase_orders/${id}/cancel`, {});
    }

    receiveOrder(id: number, reception: PurchaseReception) {
        return this.http.post<unknown>(`${API_URL}/purchase_orders/${id}/receive`, reception);
    }
}
