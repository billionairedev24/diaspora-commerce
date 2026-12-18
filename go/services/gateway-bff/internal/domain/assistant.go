package domain

import (
	"fmt"
	"strings"
)

// AssistantTier is the Lola level of a seller's plan: what she can look at, whether she can prepare changes for the seller to
// confirm, and how many messages a day.
type AssistantTier string

// The tiers: NONE fails closed with zero AI access; otherwise ESSENTIALS, GROWTH or PRO per plan.
const (
	AssistantNone       AssistantTier = "NONE"
	AssistantEssentials AssistantTier = "ESSENTIALS"
	AssistantGrowth     AssistantTier = "GROWTH"
	AssistantPro        AssistantTier = "PRO"
)

// AssistantLimits is what a tier allows.
type AssistantLimits struct {
	Label string `json:"label"`
	// DailyMessages is how many messages a day (UTC); Lola resets at midnight UTC.
	DailyMessages int `json:"dailyMessages"`
	// MaxToolRounds bounds how many times she may look things up for one question.
	MaxToolRounds int `json:"maxToolRounds"`
	// History is how many earlier messages she remembers in a conversation.
	History int `json:"history"`
	// Tools are the things she can look at (tool names).
	Tools []string `json:"tools"`
	// CanPropose: she can prepare a change (set stock, move an order on) for the seller to confirm with a tap.
	CanPropose bool `json:"canPropose"`
}

// Assistant tool names.
const (
	ToolMyOrders      = "my_orders"
	ToolOrderDetail   = "order_detail"
	ToolMyListings    = "my_listings"
	ToolStockLevels   = "stock_levels"
	ToolFeesAndPlan   = "fees_and_plan"
	ToolPayouts       = "payouts"
	ToolSalesSummary  = "sales_summary"
	ToolAccountHealth = "account_health"
	ToolPlanBilling   = "plan_billing"
	ToolMyReturns     = "my_returns"
	ToolMyDisputes    = "my_disputes"
	ToolMyCoupons     = "my_coupons"
	ToolProposeStock  = "propose_set_stock"
	ToolProposeNext   = "propose_next_step"
	assistantMaxInput = 1500
)

// AssistantMaxInput is the longest message accepted.
const AssistantMaxInput = assistantMaxInput

// Returns and disputes have deadlines, so every level can ask about them. Payouts and account health are the seller's own money and what Stripe needs from them: every level can ask when they get
// paid and why a payout is held, so that never needs a support chat.
var essentialsTools = []string{ToolMyOrders, ToolOrderDetail, ToolMyListings, ToolStockLevels, ToolPayouts, ToolAccountHealth, ToolMyReturns, ToolMyDisputes}

// AssistantLimitsOf returns the base toolset and bounds of a tier (NONE = all zeroes).
func AssistantLimitsOf(t AssistantTier) AssistantLimits {
	switch t {
	case AssistantPro:
		return AssistantLimits{Label: "Lola Pro", DailyMessages: 400, MaxToolRounds: 6, History: 16, CanPropose: true,
			Tools: append(append([]string{}, essentialsTools...), ToolFeesAndPlan, ToolPlanBilling, ToolMyCoupons, ToolSalesSummary, ToolProposeStock, ToolProposeNext)}
	case AssistantGrowth:
		return AssistantLimits{Label: "Lola Growth", DailyMessages: 100, MaxToolRounds: 4, History: 10, CanPropose: true,
			Tools: append(append([]string{}, essentialsTools...), ToolFeesAndPlan, ToolPlanBilling, ToolMyCoupons, ToolProposeStock, ToolProposeNext)}
	case AssistantEssentials:
		return AssistantLimits{Label: "Lola Essentials", DailyMessages: 15, MaxToolRounds: 3, History: 6,
			Tools: append([]string{}, essentialsTools...)}
	default:
		return AssistantLimits{Label: "No assistant", DailyMessages: 0, MaxToolRounds: 0, History: 0, Tools: []string{}}
	}
}

// AssistantLimitsFor builds Lola's limits from the plan's entitlements and configured daily quota.
func AssistantLimitsFor(e *PlanEntitlementsView) AssistantLimits {
	if e == nil || !e.Allows(CapLola) {
		return AssistantLimitsOf(AssistantNone)
	}
	l := AssistantLimitsOf(AssistantTierFor(e.LolaTier))
	if e.LolaDailyMessages >= 0 {
		l.DailyMessages = e.LolaDailyMessages
	}
	if !e.Allows(CapCoupons) {
		l.Tools = slicesDelete(l.Tools, ToolMyCoupons)
	}
	return l
}

func slicesDelete(in []string, target string) []string {
	out := make([]string, 0, len(in))
	for _, s := range in {
		if s != target {
			out = append(out, s)
		}
	}
	return out
}

// AssistantTierFor maps a configured entitlement tier strictly; empty or unknown fails closed to NONE.
func AssistantTierFor(lolaTier string) AssistantTier {
	switch strings.ToUpper(strings.TrimSpace(lolaTier)) {
	case "PRO":
		return AssistantPro
	case "GROWTH":
		return AssistantGrowth
	case "ESSENTIALS":
		return AssistantEssentials
	default:
		return AssistantNone
	}
}

// AssistantUpgradeFrom is the plan to offer when a limit is reached or a tool is not on the plan: among the plans
// whose Lola tier is the next one up, the cheapest. Nil when no plan has a higher tier.
func AssistantUpgradeFrom(tier AssistantTier, plans []Plan) *AssistantUpgradeOffer {
	var best *Plan
	rank := 0
	for i := range plans {
		p := plans[i]
		if p.Entitlements == nil || p.Current || !p.Entitlements.Allows(CapLola) {
			continue
		}
		r := assistantRank(AssistantTierFor(p.Entitlements.LolaTier))
		if r <= assistantRank(tier) {
			continue
		}
		if best == nil || r < rank || (r == rank && p.MonthlyMinor < best.MonthlyMinor) {
			best, rank = &p, r
		}
	}
	if best == nil {
		return nil
	}
	next := AssistantTierFor(best.Entitlements.LolaTier)
	l := AssistantLimitsFor(best.Entitlements)
	gains := fmt.Sprintf("%d messages a day", l.DailyMessages)
	if best.Entitlements.AIListingWriter && best.Entitlements.AIWriterDailyDrafts > 0 {
		gains += fmt.Sprintf(", %d AI listing drafts a day", best.Entitlements.AIWriterDailyDrafts)
	}
	if tier != AssistantPro && tier != AssistantGrowth && l.CanPropose {
		gains += ", fees and payouts, and changes she prepares for you to confirm"
	} else if next == AssistantPro {
		gains += " and sales summaries"
	}
	return &AssistantUpgradeOffer{PlanCode: best.Code, Label: best.Name, Gains: gains}
}

func assistantRank(t AssistantTier) int {
	switch t {
	case AssistantPro:
		return 3
	case AssistantGrowth:
		return 2
	case AssistantEssentials:
		return 1
	default:
		return 0
	}
}

// AssistantUpgrade is the next plan up, shown when a limit is reached or a tool is not on the plan.
func AssistantUpgrade(t AssistantTier) *AssistantUpgradeOffer {
	switch t {
	case AssistantEssentials:
		return &AssistantUpgradeOffer{PlanCode: "seller_growth", Label: "Seller Growth", Gains: "100 messages a day, fees and payouts, and changes she prepares for you to confirm"}
	case AssistantGrowth:
		return &AssistantUpgradeOffer{PlanCode: "seller_pro", Label: "Seller Pro", Gains: "400 messages a day and sales summaries"}
	default:
		return nil
	}
}

// AssistantUpgradeOffer is the plan that gives Lola more.
type AssistantUpgradeOffer struct {
	PlanCode string `json:"planCode"`
	Label    string `json:"label"`
	Gains    string `json:"gains"`
}

// AssistantStatus is GET /v1/seller/assistant: the tier, today's messages and what she can do.
type AssistantStatus struct {
	Tier      AssistantTier          `json:"tier"`
	Limits    AssistantLimits        `json:"limits"`
	Used      int                    `json:"used"`
	Remaining int                    `json:"remaining"`
	Upgrade   *AssistantUpgradeOffer `json:"upgrade"`
}

// AssistantTurn is one earlier message of the conversation (the browser keeps it).
type AssistantTurn struct {
	// Role is user or assistant; anything else is dropped (a browser cannot forge tool results).
	Role    string `json:"role"`
	Content string `json:"content"`
}

// AssistantChatRequest is POST /v1/seller/assistant/chat.
type AssistantChatRequest struct {
	Message string          `json:"message"`
	History []AssistantTurn `json:"history"`
	// Language is the reply language (BCP 47), default the seller's.
	Language string `json:"language"`
}

// AssistantStep is something Lola looked up, shown to the seller ("Checking your orders").
type AssistantStep struct {
	Tool  string `json:"tool"`
	Label string `json:"label"`
}

// AssistantProposal is a change Lola prepared. Nothing happens until the seller taps it; the app then calls the normal
// Seller Center API with the seller's own session.
type AssistantProposal struct {
	// Kind is SET_STOCK or NEXT_STEP.
	Kind  string `json:"kind"`
	Label string `json:"label"`
	// SKU and Quantity are set for SET_STOCK.
	SKU      string `json:"sku,omitempty"`
	Quantity *int   `json:"quantity,omitempty"`
	// OrderNumber, ShipmentID and Step are set for NEXT_STEP (CONFIRMED, PACKED or READY).
	OrderNumber string `json:"orderNumber,omitempty"`
	ShipmentID  string `json:"shipmentId,omitempty"`
	Step        string `json:"step,omitempty"`
}

// AssistantReply is the answer to one message.
type AssistantReply struct {
	Answer    string              `json:"answer"`
	Steps     []AssistantStep     `json:"steps"`
	Proposals []AssistantProposal `json:"proposals"`
	Status    AssistantStatus     `json:"status"`
}
