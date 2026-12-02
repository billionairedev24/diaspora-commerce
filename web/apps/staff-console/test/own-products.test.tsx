import { resetStaffDb } from "@afrotransact/api-client/mocks/staff";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { OwnProductsPanel } from "@/components/inventory/OwnProductsPanel";

import { renderScreen } from "./render";
import { nav } from "./setup";

describe("Inventory › AfroTransact products", () => {
  beforeEach(() => {
    resetStaffDb(new Date());
    nav.set("/inventory?tab=own");
  });

  it("lists what AfroTransact sells with its variant, price and stock", async () => {
    await renderScreen(<OwnProductsPanel />);
    const table = await screen.findByRole("table", {
      name: "AfroTransact products",
    });
    const row = await within(table).findByRole("row", {
      name: /AfroTransact Brand Ground Egusi/,
    });
    expect(within(row).getByText("1 lb")).toBeInTheDocument();
    expect(within(row).getByText("$8.99")).toBeInTheDocument();
    expect(within(row).getByText("No stock")).toBeInTheDocument();
  });

  it("adds a catalog product variant at AfroTransact’s price", async () => {
    await renderScreen(<OwnProductsPanel />);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Add a product" }),
    );
    const sheet = await screen.findByTestId("own-add-product");
    expect(
      screen.queryByRole("button", {
        name: /Create a new product|Add a catalog product/,
      }),
    ).not.toBeInTheDocument();
    await user.type(
      within(sheet).getByRole("combobox", { name: "Product" }),
      "shea",
    );
    await user.click(
      await screen.findByRole("option", { name: /Raw Unrefined Shea Butter/ }),
    );
    await user.selectOptions(
      await within(sheet).findByLabelText("Variant"),
      "ATSHEA0001",
    );
    await user.click(
      within(sheet).getByRole("button", { name: "Add product" }),
    );
    expect(
      await within(sheet).findByText("Enter a price in USD above zero"),
    ).toBeInTheDocument();
    await user.type(
      within(sheet).getByLabelText(/AfroTransact's price/),
      "11.50",
    );
    await user.click(
      within(sheet).getByRole("button", { name: "Add product" }),
    );
    const table = await screen.findByRole("table", {
      name: "AfroTransact products",
    });
    const row = await within(table).findByRole("row", {
      name: /Raw Unrefined Shea Butter/,
    });
    expect(within(row).getByText("$11.50")).toBeInTheDocument();
  });

  it("offers a brand-new product through New product, inside the admin portal", async () => {
    await renderScreen(<OwnProductsPanel />);
    const user = userEvent.setup();
    await user.click(
      await screen.findByRole("button", { name: "Add a product" }),
    );
    await user.type(
      await screen.findByRole("combobox", { name: "Product" }),
      "zobo",
    );
    await user.click(
      await screen.findByRole("option", {
        name: /Not in the catalog\? Create a new product/,
      }),
    );
    expect(nav.push).toHaveBeenCalledWith("/inventory/new-product");
  });

  it("comes back from New product with the new product chosen, ready for its price", async () => {
    nav.set("/inventory?tab=own&added=7a000000-0000-4000-8000-000000000001");
    await renderScreen(<OwnProductsPanel />);
    const sheet = await screen.findByTestId("own-add-product");
    expect(await within(sheet).findByLabelText("Variant")).toBeInTheDocument();
  });

  it("receives stock by variant, asking for an expiry date on food", async () => {
    await renderScreen(<OwnProductsPanel />);
    const user = userEvent.setup();
    const table = await screen.findByRole("table", {
      name: "AfroTransact products",
    });
    const row = await within(table).findByRole("row", {
      name: /AfroTransact Brand Ground Egusi/,
    });
    await user.click(
      within(row).getByRole("button", {
        name: /^Actions for AfroTransact Brand Ground Egusi/,
      }),
    );
    await user.click(
      await screen.findByRole("menuitem", { name: "Receive stock" }),
    );
    const dialog = await screen.findByTestId("own-receive");
    await user.selectOptions(
      await within(dialog).findByLabelText("Fulfilment centre"),
      "HOU-FC",
    );
    await user.type(within(dialog).getByLabelText("Units counted"), "24");
    await user.type(within(dialog).getByLabelText(/Lot \/ batch/), "EG-2611");
    await user.click(screen.getByRole("button", { name: "Receive" }));
    expect(
      await within(dialog).findByText(
        "Food and perishables need an expiry date",
      ),
    ).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Expires on"), "2030-01-31");
    await user.click(screen.getByRole("button", { name: "Receive" }));
    await waitFor(() =>
      expect(within(row).getByText("24")).toBeInTheDocument(),
    );
    expect(within(row).getByText("On sale")).toBeInTheDocument();
  });
});
