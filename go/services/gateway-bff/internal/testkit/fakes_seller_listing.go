package testkit

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strconv"
	"strings"
)

// Upload ids of the bulk upload fakes: ImportWithErrors has 2 rows in error, ImportClean none.
const (
	ImportWithErrors = "imp-errors"
	ImportClean      = "imp-clean"
	// ImportOffers is an OFFER upload with an offer row, a held row and a row with a bad image link; ImportFeed a PRICE_QTY feed.
	ImportOffers = "imp-offers"
	ImportFeed   = "imp-feed"
)

func (u *Upstreams) catalogListingRoutes(mux *http.ServeMux) {
	full := func(id string) map[string]any {
		return map[string]any{"id": id, "atin": "ATADE00001", "ownerKind": "SELLER", "ownerOrgId": SellerOrgID,
			"categoryId": "cat-grains", "productType": "grocery", "title": "Ofada Rice, Destoned · 5 lb",
			"attributes":     map[string]string{"brand": "Ade's", "allergens": "None", "shelf": "12 months"},
			"images":         []map[string]any{{"url": "https://img.example/ofada.webp", "contentType": "image/webp", "width": 1600, "height": 1600}},
			"variationTheme": "Net weight",
			"variants": []map[string]any{{"id": "v1", "atin": "ATADEV0001", "sellerSku": "OFADA-5LB", "gtin": "4006381333931", "gtinExempt": false,
				"options": map[string]string{"Net weight": "5 lb"}, "priceMinor": 2499, "compareAtMinor": 2999, "currency": "USD", "quantity": 40, "images": []any{}}},
			"status": "REJECTED", "moderationNote": "Main image has a watermark", "version": 3, "preorderEligible": true,
			"listing": map[string]any{"description": "Stone-free ofada.", "condition": "NEW", "keywords": []string{"ofada"}, "fulfilment": "SELLER",
				"handlingDays": 2, "shipFrom": map[string]any{"locationId": "addr-1", "city": "Houston", "region": "TX", "country": "US"},
				"sizeChartId": "5c1e0000-0000-4000-8000-000000000009", "fitNote": "TRUE_TO_SIZE"},
			"updatedAt": "2026-10-09T10:00:00Z"}
	}
	mux.HandleFunc("GET /v1/products/{id}", func(w http.ResponseWriter, r *http.Request) {
		if r.PathValue("id") != "prod-1" {
			problem(w, 404, "catalog.product-not-found", "Product not found", nil)
			return
		}
		writeJSON(w, 200, full("prod-1"))
	})
	mux.HandleFunc("PUT /v1/products/{id}", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		if v, ok := b["version"].(float64); ok && v != 3 {
			problem(w, 409, "catalog.concurrent-update", "This product was changed since you opened it", nil)
			return
		}
		// Catalog owns the listing rules: a Fulfilled by AfroTransact listing without any package is refused with the
		// field errors the form maps (stand-in for the real rule, which every physical variant needs a package for).
		if l, ok := b["listing"].(map[string]any); ok && l["fulfilment"] == "AFROTRANSACT" && l["packaging"] == nil && !variantsHavePackage(b) {
			problem(w, 422, "catalog.rule-violation", "The product has 1 problem(s)", map[string]any{
				"errors": map[string]string{"variants[0].packaging": "Add the package length, width, height and weight of the box as shipped"}})
			return
		}
		p := full(r.PathValue("id"))
		p["title"], p["status"], p["moderationNote"] = b["title"], "IN_REVIEW", nil
		u.mu.Lock()
		u.LastProductBody = b
		u.mu.Unlock()
		writeJSON(w, 200, p)
	})
	mux.HandleFunc("PATCH /v1/products/{id}/price", func(w http.ResponseWriter, r *http.Request) {
		if r.PathValue("id") != "prod-1" {
			problem(w, 404, "catalog.product-not-found", "Product not found", nil)
			return
		}
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		if v, ok := b["version"].(float64); ok && v != 3 {
			problem(w, 409, "catalog.concurrent-update", "This product was changed since you opened it", nil)
			return
		}
		p := full(r.PathValue("id"))
		p["status"], p["moderationNote"] = "LIVE", nil
		variants := p["variants"].([]map[string]any)
		if pm, ok := b["priceMinor"].(float64); ok {
			variants[0]["priceMinor"] = int64(pm)
		}
		writeJSON(w, 200, p)
	})
	draftJSON := func(id string, d map[string]any) map[string]any {
		out := map[string]any{"id": id, "productId": d["productId"], "title": d["title"], "categoryPath": d["categoryPath"],
			"payload": d["payload"], "updatedAt": "2026-10-10T10:00:00Z", "version": d["version"], "todo": 4}
		return out
	}
	mux.HandleFunc("GET /v1/product-drafts", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		q := r.URL.Query()
		ids := []string{}
		for id, d := range u.seller.drafts {
			if text := strings.ToLower(q.Get("q")); text != "" {
				title, _ := d["title"].(string)
				path, _ := d["categoryPath"].(string)
				if !strings.Contains(strings.ToLower(title), text) && !strings.Contains(strings.ToLower(path), text) {
					continue
				}
			}
			if pid, _ := d["productId"].(string); q.Get("kind") == "new" && pid != "" {
				continue
			}
			ids = append(ids, id)
		}
		sort.Strings(ids)
		total := len(ids)
		page, _ := strconv.Atoi(q.Get("page"))
		size, err := strconv.Atoi(q.Get("size"))
		if err != nil || size < 1 {
			size = 100
		}
		out := []any{}
		for i := page * size; i < total && i < (page+1)*size; i++ {
			out = append(out, draftJSON(ids[i], u.seller.drafts[ids[i]]))
		}
		w.Header().Set("X-Total-Count", strconv.Itoa(total))
		writeJSON(w, 200, out)
	})
	mux.HandleFunc("POST /v1/product-drafts", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		if pid, _ := b["productId"].(string); pid != "" && pid != "prod-1" {
			problem(w, 404, "catalog.product-not-found", "Product not found", nil)
			return
		}
		u.mu.Lock()
		defer u.mu.Unlock()
		id := fmt.Sprintf("draft-%d", len(u.seller.drafts)+1)
		b["version"] = float64(0)
		u.seller.drafts[id] = b
		writeJSON(w, 201, draftJSON(id, b))
	})
	mux.HandleFunc("GET /v1/product-drafts/{id}", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		d, ok := u.seller.drafts[r.PathValue("id")]
		if !ok {
			problem(w, 404, "catalog.draft-not-found", "Draft not found", nil)
			return
		}
		writeJSON(w, 200, draftJSON(r.PathValue("id"), d))
	})
	mux.HandleFunc("PUT /v1/product-drafts/{id}", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		u.mu.Lock()
		defer u.mu.Unlock()
		d, ok := u.seller.drafts[r.PathValue("id")]
		if !ok {
			problem(w, 404, "catalog.draft-not-found", "Draft not found", nil)
			return
		}
		if b["version"] != d["version"] {
			problem(w, 409, "catalog.draft-changed", "This draft was saved from another tab or device", nil)
			return
		}
		b["productId"] = d["productId"]
		b["version"] = d["version"].(float64) + 1
		u.seller.drafts[r.PathValue("id")] = b
		writeJSON(w, 200, draftJSON(r.PathValue("id"), b))
	})
	mux.HandleFunc("DELETE /v1/product-drafts/{id}", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		defer u.mu.Unlock()
		if _, ok := u.seller.drafts[r.PathValue("id")]; !ok {
			problem(w, 404, "catalog.draft-not-found", "Draft not found", nil)
			return
		}
		delete(u.seller.drafts, r.PathValue("id"))
		w.WriteHeader(204)
	})

	// ---- bulk upload
	header := []string{"Parent SKU", "SKU *", "Title *", "Price (USD) *", "Quantity *", "Barcode (GTIN/UPC/EAN)"}
	upload := func(id, status string, errors int) map[string]any {
		mode := map[string]string{ImportOffers: "OFFER", ImportFeed: "PRICE_QTY"}[id]
		if mode == "" {
			mode = "CREATE"
		}
		return map[string]any{"id": id, "reference": "BU-000042", "fileName": "pantry.xlsx", "format": "XLSX", "mode": mode,
			"fileSha256": "ab12", "offersCreated": 0, "heldRows": 0,
			"productType": "grocery", "status": status, "validOnly": status != "VALIDATED" && errors > 0, "totalRows": 5, "validRows": 3 - min(errors, 1),
			"warningRows": min(errors, 1), "errorRows": errors, "productCount": 4, "processedRows": 0, "createdProducts": 0,
			"updatedProducts": 0, "failedRows": 0, "header": header, "fileWarnings": []string{"Ignored column not in the template: Supplier"},
			"uploadedBy": "user-seller", "uploadedByName": "Ade Okafor", "notifySeller": false, "createdAt": "2026-10-10T10:00:00Z"}
	}
	mux.HandleFunc("GET /v1/imports/template", func(w http.ResponseWriter, r *http.Request) {
		u.mu.Lock()
		u.LastImportQuery = r.URL.RawQuery
		u.mu.Unlock()
		if m := r.URL.Query().Get("mode"); m == "OFFER" || m == "PRICE_QTY" {
			w.Header().Set("Content-Type", "text/csv; charset=utf-8")
			w.Header().Set("Content-Disposition", `attachment; filename="afrotransact-`+strings.ToLower(strings.ReplaceAll(m, "_", "-"))+`.csv"`)
			_, _ = io.WriteString(w, "# "+m+"\r\n") //nolint:gosec // G705: a text/csv body, and m is one of two constants checked above
			return
		}
		if pt := r.URL.Query().Get("productType"); pt != "" && pt != "grocery" {
			problem(w, 404, "catalog.product-type-not-found", "Unknown product type", nil)
			return
		}
		if r.URL.Query().Get("format") == "csv" {
			w.Header().Set("Content-Type", "text/csv; charset=utf-8")
			w.Header().Set("Content-Disposition", `attachment; filename="afrotransact-products-grocery.csv"`)
			_, _ = io.WriteString(w, "# One row per item\r\nParent SKU,SKU *\r\n")
			return
		}
		w.Header().Set("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
		w.Header().Set("Content-Disposition", `attachment; filename="afrotransact-products-grocery.xlsx"`)
		_, _ = w.Write([]byte("PK\x03\x04 fake workbook"))
	})
	mux.HandleFunc("POST /v1/imports", func(w http.ResponseWriter, r *http.Request) {
		if err := r.ParseMultipartForm(1 << 20); err != nil {
			problem(w, 400, "catalog.invalid-input", "multipart expected", nil)
			return
		}
		f, h, err := r.FormFile("file")
		if err != nil {
			problem(w, 400, "catalog.invalid-input", "file part expected", nil)
			return
		}
		data, _ := io.ReadAll(f)
		u.mu.Lock()
		u.LastUpload = map[string]string{"rawQuery": r.URL.RawQuery, "authorization": r.Header.Get("Authorization"), "name": h.Filename, "contentType": h.Header.Get("Content-Type"), "mode": r.URL.Query().Get("mode"),
			"productType": r.URL.Query().Get("productType"), "uploadedByName": r.URL.Query().Get("uploadedByName"), "body": string(data)}
		u.mu.Unlock()
		if strings.Contains(string(data), "NO-HEADER") {
			problem(w, 422, "catalog.upload-rejected", "Missing required column: SKU *", map[string]any{"fieldErrors": map[string]string{"file": "Missing required column: SKU *"}})
			return
		}
		switch r.URL.Query().Get("mode") {
		case "OFFER":
			writeJSON(w, 201, upload(ImportOffers, "VALIDATED", 1))
		case "PRICE_QTY":
			writeJSON(w, 201, upload(ImportFeed, "VALIDATED", 0))
		default:
			writeJSON(w, 201, upload(ImportWithErrors, "VALIDATED", 2))
		}
	})
	mux.HandleFunc("GET /v1/imports", func(w http.ResponseWriter, _ *http.Request) {
		done := upload(ImportClean, "COMPLETED", 0)
		done["processedRows"], done["createdProducts"], done["startedAt"], done["finishedAt"] = 5, 4, "2026-10-09T10:00:00Z", "2026-10-09T10:01:00Z"
		writeJSON(w, 200, map[string]any{"items": []any{upload(ImportWithErrors, "VALIDATED", 2), done}, "total": 2, "page": 0, "size": 25})
	})
	mux.HandleFunc("GET /v1/imports/{id}", func(w http.ResponseWriter, r *http.Request) {
		switch r.PathValue("id") {
		case ImportWithErrors:
			writeJSON(w, 200, upload(ImportWithErrors, "VALIDATED", 2))
		case ImportClean:
			writeJSON(w, 200, upload(ImportClean, "VALIDATED", 0))
		case ImportOffers:
			i := upload(ImportOffers, "VALIDATED", 1)
			i["sameFileAs"], i["heldRows"], i["offersCreated"] = "imp-earlier", 1, 1
			writeJSON(w, 200, i)
		case ImportFeed:
			writeJSON(w, 200, upload(ImportFeed, "VALIDATED", 0))
		default:
			problem(w, 404, "catalog.import-not-found", "Upload not found", nil)
		}
	})
	mux.HandleFunc("GET /v1/imports/{id}/rows", func(w http.ResponseWriter, r *http.Request) {
		if r.PathValue("id") == ImportOffers {
			// An offer row, a row held for tax, and a row whose photo links failed: the BFF adds the form's image check codes.
			writeJSON(w, 200, map[string]any{"total": 3, "page": 0, "size": 50, "items": []map[string]any{
				{"rowNumber": 2, "groupKey": "", "sku": "OFADA-5LB", "status": "VALID", "outcome": "OFFER_CREATED", "atin": "ATADEV0001", "offerId": "off-1",
					"messages": []any{}, "cells": []string{"4006381333931", "24.99", "10"}, "images": []any{}},
				{"rowNumber": 3, "groupKey": "", "sku": "OFADA-10LB", "status": "WARNING", "outcome": "HELD", "atin": "ATADEV0002",
					"outcomeNote": "We are checking the tax details for this item.", "messages": []any{}, "cells": []string{"4006381333948", "41.00", "4"}, "images": []any{}},
				{"rowNumber": 4, "groupKey": "NEW-1", "sku": "NEW-1", "status": "ERROR", "outcome": "PENDING", "messages": []any{}, "cells": []string{"", "9.00", "1"},
					"images": []map[string]any{
						{"slot": "MAIN", "source": "LINK", "ref": "https://cdn.example/a.jpg", "state": "BAD_LINK", "url": nil, "message": "That link points to a private address"},
						{"slot": "PT01", "source": "LINK", "ref": "https://cdn.example/b.jpg", "state": "BAD_LINK", "url": nil, "message": nil},
						{"slot": "PT02", "source": "FILE", "ref": "b.jpg", "state": "HELD", "url": nil, "message": nil},
						{"slot": "PT03", "source": "SKU", "ref": "NEW-1.PT03.jpg", "state": "MISSING", "url": nil, "message": nil},
						{"slot": "MAIN", "source": "SKU", "ref": "NEW-1.MAIN.jpg", "state": "MISSING", "url": nil, "message": nil},
						{"slot": "PT04", "source": "LINK", "ref": "https://cdn.example/c.jpg", "state": "LINK", "url": nil, "message": nil},
						{"slot": "PT05", "source": "LINK", "ref": "https://cdn.example/d.jpg", "state": "BAD_LINK", "url": nil, "message": "x",
							"check": map[string]any{"code": "BLUR", "level": "WARN", "params": map[string]any{}}}}}}})
			return
		}
		if r.PathValue("id") != ImportWithErrors {
			problem(w, 404, "catalog.import-not-found", "Upload not found", nil)
			return
		}
		price := "price"
		rows := []map[string]any{
			{"rowNumber": 2, "groupKey": "OFADA", "sku": "OFADA-5LB", "status": "VALID", "outcome": "PENDING", "messages": []any{},
				"cells": []string{"OFADA", "OFADA-5LB", "Ofada Rice, Destoned", "24.99", "40", "4006381333931"}},
			{"rowNumber": 3, "groupKey": "OFADA", "sku": "OFADA-10LB", "status": "ERROR", "outcome": "PENDING",
				"messages": []map[string]any{{"column": price, "columnIndex": 3, "severity": "ERROR", "message": "A price above zero in US dollars, e.g. 24.99"}},
				"cells":    []string{"OFADA", "OFADA-10LB", "", "abc", "12", ""}},
		}
		if r.URL.Query().Get("status") == "ERROR" {
			rows = rows[1:]
		}
		writeJSON(w, 200, map[string]any{"items": rows, "total": len(rows), "page": 0, "size": 50})
	})
	mux.HandleFunc("GET /v1/imports/{id}/report", func(w http.ResponseWriter, r *http.Request) {
		if r.PathValue("id") != ImportWithErrors {
			problem(w, 404, "catalog.import-not-found", "Upload not found", nil)
			return
		}
		w.Header().Set("Content-Type", "text/csv; charset=utf-8")
		w.Header().Set("Content-Disposition", `attachment; filename="pantry-report.csv"`)
		_, _ = io.WriteString(w, "SKU *,Price (USD) *,Row,Row status,Result,Errors\r\nOFADA-10LB,'=1+1,3,Error,,Price: required\r\n")
	})
	mux.HandleFunc("POST /v1/imports/{id}/start", func(w http.ResponseWriter, r *http.Request) {
		var b struct {
			ValidOnly bool `json:"validOnly"`
		}
		_ = json.NewDecoder(r.Body).Decode(&b)
		if r.PathValue("id") == ImportWithErrors && !b.ValidOnly {
			problem(w, 409, "catalog.import-has-errors", "2 row(s) have errors: fix them and upload the file again, or import the valid rows only", nil)
			return
		}
		writeJSON(w, 202, upload(r.PathValue("id"), "QUEUED", 2))
	})

	// ---- ai-gateway seller assistant: a scripted model. A question about stock makes it prepare a stock change, "orders"
	// makes it look at the orders, and after tool results it answers with what they said.
	mux.HandleFunc("POST /v1/ai/seller-assistant/complete", func(w http.ResponseWriter, r *http.Request) {
		var b struct {
			Messages []map[string]any `json:"messages"`
			Tools    []map[string]any `json:"tools"`
		}
		_ = json.NewDecoder(r.Body).Decode(&b)
		names := []string{}
		for _, t := range b.Tools {
			names = append(names, fmt.Sprint(t["name"]))
		}
		u.mu.Lock()
		u.AssistantCalls = append(u.AssistantCalls, AssistantCall{Messages: b.Messages, Tools: names})
		u.mu.Unlock()
		last := b.Messages[len(b.Messages)-1]
		text := strings.ToLower(fmt.Sprint(last["content"]))
		switch {
		case last["role"] == "tool":
			writeJSON(w, 200, map[string]any{"text": "Here is what I found: " + fmt.Sprint(last["content"]), "toolCalls": []any{}, "model": "fake/lola"})
		case strings.Contains(text, "set stock"):
			writeJSON(w, 200, map[string]any{"text": "", "toolCalls": []any{map[string]any{"id": "c1", "name": "propose_set_stock", "arguments": `{"sku":"jollof-1","quantity":40}`}}, "model": "fake/lola"})
		case strings.Contains(text, "fees"):
			writeJSON(w, 200, map[string]any{"text": "", "toolCalls": []any{map[string]any{"id": "c1", "name": "fees_and_plan", "arguments": `{}`}}, "model": "fake/lola"})
		case strings.Contains(text, "dispute"):
			writeJSON(w, 200, map[string]any{"text": "", "toolCalls": []any{map[string]any{"id": "c1", "name": "my_disputes", "arguments": `{}`}}, "model": "fake/lola"})
		case strings.Contains(text, "return"):
			writeJSON(w, 200, map[string]any{"text": "", "toolCalls": []any{map[string]any{"id": "c1", "name": "my_returns", "arguments": `{}`}}, "model": "fake/lola"})
		case strings.Contains(text, "charged") || strings.Contains(text, "invoice"):
			writeJSON(w, 200, map[string]any{"text": "", "toolCalls": []any{map[string]any{"id": "c1", "name": "plan_billing", "arguments": `{}`}}, "model": "fake/lola"})
		case strings.Contains(text, "coupon"):
			writeJSON(w, 200, map[string]any{"text": "", "toolCalls": []any{map[string]any{"id": "c1", "name": "my_coupons", "arguments": `{}`}}, "model": "fake/lola"})
		case strings.Contains(text, "paused") || strings.Contains(text, "account health"):
			writeJSON(w, 200, map[string]any{"text": "", "toolCalls": []any{map[string]any{"id": "c1", "name": "account_health", "arguments": `{}`}}, "model": "fake/lola"})
		case strings.Contains(text, "payouts") || strings.Contains(text, "paid"):
			writeJSON(w, 200, map[string]any{"text": "", "toolCalls": []any{map[string]any{"id": "c1", "name": "payouts", "arguments": `{}`}}, "model": "fake/lola"})
		case strings.Contains(text, "orders"):
			writeJSON(w, 200, map[string]any{"text": "", "toolCalls": []any{map[string]any{"id": "c1", "name": "my_orders", "arguments": `{"limit":3}`}}, "model": "fake/lola"})
		default:
			writeJSON(w, 200, map[string]any{"text": "Hello! Ask me about your orders, listings or stock.", "toolCalls": []any{}, "model": "fake/lola"})
		}
	})

	// ---- ai-gateway listing writer
	mux.HandleFunc("POST /v1/ai/listing-writer", func(w http.ResponseWriter, r *http.Request) {
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		writeJSON(w, 200, map[string]any{"title": fmt.Sprint(b["title"], " — stone-free, 5 lb"), "description": "Nutty, aromatic ofada rice.",
			"bullets": []string{"Stone-free", "Hand-sorted"}, "status": "DRAFT", "autoPublished": false, "model": "fake/writer"})
	})
}

// SetSellerPlan changes the seller organisation's current plan (the AI listing writer depends on it).
func (u *Upstreams) SetSellerPlan(code string) {
	u.mu.Lock()
	defer u.mu.Unlock()
	u.seller.plan = code
}

// AssistantCall is one model call the seller assistant made: what it sent and the tools it offered.
type AssistantCall struct {
	Messages []map[string]any
	Tools    []string
}

// variantsHavePackage reports whether every variant of a product body carries its own package.
func variantsHavePackage(b map[string]any) bool {
	vs, _ := b["variants"].([]any)
	if len(vs) == 0 {
		return false
	}
	for _, v := range vs {
		if m, ok := v.(map[string]any); !ok || m["packaging"] == nil {
			return false
		}
	}
	return true
}
