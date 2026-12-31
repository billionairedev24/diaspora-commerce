package com.afrotransact.payments.adapter.in.web;

import java.util.List;
import java.util.UUID;

import com.afrotransact.payments.application.PayoutAutomationService;
import com.afrotransact.payments.application.PayoutAutomationService.Conditions;
import com.afrotransact.payments.application.PayoutAutomationService.Overview;
import com.afrotransact.payments.application.PayoutAutomationService.RunReport;
import com.afrotransact.payments.application.PayoutAutomationService.SellerView;
import com.afrotransact.payments.domain.PayoutAutomation;
import com.afrotransact.payments.port.PayoutAutomationRepository.Change;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Automatic payouts", description = "Paying sellers on a schedule: settings, two-person changes, runs and "
        + "each seller's choice. Off until staff turn it on.")
@RestController
class PayoutAutomationController {

    private final PayoutAutomationService automation;

    PayoutAutomationController(PayoutAutomationService automation) {
        this.automation = automation;
    }

    record ModeRequest(@NotNull PayoutAutomation.Mode mode, @NotBlank @Size(max = 500) String reason,
                       @NotNull Long version) {
    }

    record ConditionsRequest(@NotNull Boolean reportOnly, @NotNull Long minimumMinor, Long reviewLimitMinor,
                             @NotNull Integer newSellerDays, @NotNull Integer bankChangeDays,
                             @NotNull Boolean skipDisputes, @NotBlank @Size(max = 500) String reason,
                             @NotNull Long version) {
    }

    record ScheduleRequest(@NotBlank @Size(max = 60) String cron, @NotBlank @Size(max = 60) String zone,
                           @NotBlank @Size(max = 500) String reason, @NotNull Long version) {
    }

    record DecisionRequest(@NotNull Boolean approve) {
    }

    record ChoiceRequest(String orgId, @NotBlank String choice) {
    }

    record BlockRequest(@NotNull Boolean blocked, @Size(max = 500) String reason) {
    }

    @Operation(summary = "Automatic payout settings, the change waiting and the next runs")
    @GetMapping("/v1/payouts/automation")
    Overview overview() {
        return automation.overview();
    }

    @Operation(summary = "Switch automatic or on request, at once (payments:configure)")
    @PutMapping("/v1/payouts/automation/mode")
    PayoutAutomation mode(@Valid @RequestBody ModeRequest body) {
        return automation.setMode(body.mode(), body.reason(), body.version());
    }

    @Operation(summary = "Change the conditions; letting more money out waits for a second person")
    @PutMapping("/v1/payouts/automation/conditions")
    Overview conditions(@Valid @RequestBody ConditionsRequest b) {
        return automation.change(new Conditions(b.reportOnly(), b.minimumMinor(), b.reviewLimitMinor(),
                b.newSellerDays(), b.bankChangeDays(), b.skipDisputes()), b.reason(), b.version());
    }

    @Operation(summary = "Change the schedule (platform developers)")
    @PutMapping("/v1/payouts/automation/schedule")
    Overview schedule(@Valid @RequestBody ScheduleRequest body) {
        return automation.schedule(body.cron(), body.zone(), body.reason(), body.version());
    }

    @Operation(summary = "Approve or reject the change waiting for a second person")
    @PostMapping("/v1/payouts/automation/proposals/{id}/decision")
    Overview decide(@PathVariable UUID id, @Valid @RequestBody DecisionRequest body) {
        return automation.decide(id, body.approve());
    }

    @Operation(summary = "Who changed the settings, when and why")
    @GetMapping("/v1/payouts/automation/history")
    List<Change> history(@RequestParam(defaultValue = "50") int limit) {
        return automation.history(limit);
    }

    @Operation(summary = "The last run and what it decided for each seller")
    @GetMapping("/v1/payouts/automation/runs/latest")
    RunReport latestRun() {
        return automation.latestRun();
    }

    @Operation(summary = "What a run would do now; nothing is sent")
    @GetMapping("/v1/payouts/automation/preview")
    RunReport preview() {
        return automation.preview();
    }

    @Operation(summary = "An organisation's automatic payout choice and next payment date")
    @GetMapping("/v1/payouts/choice")
    SellerView seller(@RequestParam(required = false) String orgId) {
        return automation.seller(orgId);
    }

    @Operation(summary = "Choose automatic, on request, or follow the platform")
    @PutMapping("/v1/payouts/choice")
    SellerView choose(@Valid @RequestBody ChoiceRequest body) {
        return automation.choose(body.orgId(), body.choice());
    }

    @Operation(summary = "Finance: never pay this organisation automatically")
    @PutMapping("/v1/payouts/sellers/{orgId}/automatic-block")
    SellerView block(@PathVariable String orgId, @Valid @RequestBody BlockRequest body) {
        return automation.block(orgId, body.blocked(), body.reason());
    }
}
