import { File as NodeFile } from 'node:buffer';

import { type CategoryNode, type ProductDraft } from '@afrotransact/api-client';
import { approveMockPage, CATEGORY_TREE, decideMockChange, getSellerDb, gtinWith, MOCK_GTIN, resetSellerDb, SELLER_ORG } from '@afrotransact/api-client/mocks/seller';
import { MOCK_FOOD_ORG } from '@afrotransact/api-client/mocks/seller';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';

import { AddProductFlow } from '@/components/listings/add/AddProductFlow';
import { TakeBackReport } from '@/components/listings/add/TakeBackReport';

import { bffCalls, mockApi } from './mock-api';
import { renderScreen } from './render';
import { nav } from './setup';

globalThis.File = NodeFile as unknown as typeof File;

beforeEach(() => {
  resetSellerDb(new Date('2026-10-10T15:00:00Z'));
  nav.push.mockReset();
  nav.replace.mockReset();
  nav.search = new URLSearchParams();
  bffCalls.length = 0;
});

const uploads = () => bffCalls.filter((c) => c.includes('/uploads'));

const LOOKUP = { timeout: 4000 };

/** The barcode is the optional shortcut: it opens from "I have a barcode" under the search box. */
async function typeBarcode(code: string) {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'I have a barcode' }));
  await user.type(await screen.findByLabelText(/Barcode \(UPC, EAN, ISBN\)/), code);
  return user;
}

/** The search box: "What are you selling?". */
async function typeName(text: string) {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('What are you selling?'), text);
  return user;
}

describe('Add a product starts with one search box, the barcode is an optional shortcut (S382)', () => {
  it('is the first step: one box, What are you selling?, with no part number, no required category and no product form yet', async () => {
    await renderScreen(<AddProductFlow />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Add a product' })).toBeInTheDocument();
    expect(screen.getByLabelText('What are you selling?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'I have a barcode' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/part number|MPN/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Barcode \(UPC, EAN, ISBN\)/)).not.toBeInTheDocument();
    expect(screen.queryByTestId('category-chip')).not.toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Product' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Product title')).not.toBeInTheDocument();
  });

  it('finds the page by its name with the photo, brand, size and seller count, suggests the category as a chip and matches nothing silently', async () => {
    await renderScreen(<AddProductFlow />);
    await typeName('raw shea butter 8oz');
    const card = within(await screen.findByTestId('candidate', undefined, LOOKUP));
    expect(card.getByText('Raw Shea Butter, 8 oz')).toBeInTheDocument();
    expect(card.getByText('Kente Naturals')).toBeInTheDocument();
    expect(card.getByTestId('candidate-size')).toHaveTextContent('8 oz');
    expect(card.getByTestId('candidate-sellers')).toHaveTextContent('2 sellers');
    expect(card.getByRole('img')).toHaveAttribute('alt', 'Raw Shea Butter, 8 oz');
    expect(card.getByRole('button', { name: 'This is my product' })).toBeEnabled();
    expect(await screen.findByTestId('category-chip-value')).toHaveTextContent('Suggested: Beauty › Skin & body › Butters & oils');
    // Nothing is matched or recorded until the seller says so; no id is on the screen.
    expect(bffCalls.some((c) => c.includes('/candidates/decisions'))).toBe(false);
    expect(screen.queryByRole('heading', { level: 1, name: 'Sell this product' })).not.toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/ATSHEA|AT[0-9A-Z]{8}/);
  });

  it('drops the unavailable notice as soon as a search answers again, and shows the pages it finds', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('offline rice');
    const notice = 'We can’t search right now. You can still add your product as new.';
    expect(await screen.findByText(notice, undefined, LOOKUP)).toBeInTheDocument();
    await user.clear(screen.getByLabelText('What are you selling?'));
    await user.type(screen.getByLabelText('What are you selling?'), 'raw shea butter 8oz');
    expect(await screen.findByTestId('candidate', undefined, LOOKUP)).toBeInTheDocument();
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it('asks the size with one tap (Same size, 8 oz?) before it goes on to the price and stock', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('raw shea butter 8oz');
    await user.click(await screen.findByRole('button', { name: 'This is my product' }, LOOKUP));
    expect(screen.getByTestId('size-question')).toHaveTextContent('Same size, 8 oz?');
    expect(bffCalls.some((c) => c.includes('/candidates/decisions'))).toBe(false);
    await user.click(screen.getByRole('button', { name: 'Yes, same size' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sell this product' })).toBeInTheDocument();
    expect(screen.getByRole('form', { name: 'Sell this product' })).toBeInTheDocument();
    expect(bffCalls.filter((c) => c.includes('/candidates/decisions'))).toHaveLength(1);
  });

  it('does not block a seller whose size is different: it asks for their size to be added to the page, and the card can be left at every step', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('raw shea butter 16oz');
    await user.click(await screen.findByRole('button', { name: 'This is my product' }, LOOKUP));
    await user.click(screen.getByRole('button', { name: 'A different size' }));
    const form = screen.getByTestId('size-differs');
    expect(within(form).getByText('Your size is different')).toBeInTheDocument();
    expect(bffCalls.some((c) => c.includes('/candidates/decisions'))).toBe(false);
    // Back to the size question: nothing was lost and nothing is disabled.
    await user.click(within(form).getByRole('button', { name: 'It is the same size after all' }));
    expect(screen.getByTestId('size-question')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Yes, same size' })).toBeEnabled();
    // Not this product: the card is back to its first state and the seller can choose again.
    await user.click(screen.getByRole('button', { name: 'Not this product' }));
    expect(screen.getByTestId('candidate')).toHaveAttribute('data-step', 'start');
    expect(screen.getByRole('button', { name: 'This is my product' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Not here, add it as new' })).toBeEnabled();
  });

  it('sends the seller’s own size for review, once, and says what happens next', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('raw shea butter 16oz');
    await user.click(await screen.findByRole('button', { name: 'This is my product' }, LOOKUP));
    await user.click(screen.getByRole('button', { name: 'A different size' }));
    const form = screen.getByTestId('size-differs');
    // The size is a number and a unit from the list: nothing to ask until there is a number, and letters are not accepted.
    expect(within(form).getByRole('button', { name: 'Ask to add my size' })).toBeDisabled();
    await user.type(within(form).getByLabelText('Your size or weight'), 'abc');
    expect(within(form).getByLabelText('Your size or weight')).toHaveValue('');
    await user.type(within(form).getByLabelText('Your size or weight'), '16');
    await user.selectOptions(within(form).getByLabelText('Unit'), 'oz');
    await user.click(within(form).getByRole('button', { name: 'Ask to add my size' }));
    const answer = await screen.findByTestId('size-answer');
    expect(answer).toHaveAttribute('data-outcome', 'REQUESTED');
    expect(within(answer).getByText('We sent your size for review')).toBeInTheDocument();
    expect(bffCalls.filter((c) => c.includes('/candidates/size-requests'))).toHaveLength(1);
    // It reads as Waiting in the list below, and the seller can take it back.
    const list = await screen.findByTestId('change-requests', undefined, LOOKUP);
    expect(within(list).getByText('Waiting')).toBeInTheDocument();
    expect(within(list).getByText('Size: 16 oz')).toBeInTheDocument();
    // The answer can be changed, and asking again for the same size is one request.
    await user.click(within(answer).getByRole('button', { name: 'Change my answer' }));
    await user.click(within(screen.getByTestId('size-differs')).getByRole('button', { name: 'Ask to add my size' }));
    expect(await screen.findByText('You already asked for this size. We will tell you when it is decided.')).toBeInTheDocument();
    expect(within(await screen.findByTestId('change-requests')).getAllByText('Waiting')).toHaveLength(1);
  });

  it('sells the page’s own variant when the typed size is one the page already has', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('raw shea butter 16oz');
    await user.click(await screen.findByRole('button', { name: 'This is my product' }, LOOKUP));
    await user.click(screen.getByRole('button', { name: 'A different size' }));
    await user.type(screen.getByLabelText('Your size or weight'), '8');
    await user.selectOptions(screen.getByLabelText('Unit'), 'oz');
    await user.click(screen.getByRole('button', { name: 'Ask to add my size' }));
    const answer = await screen.findByTestId('size-answer');
    expect(answer).toHaveAttribute('data-outcome', 'ALREADY_ON_PAGE');
    expect(within(answer).getByText('This page already has 8 oz.')).toBeInTheDocument();
    await user.click(within(answer).getByRole('button', { name: 'Sell 8 oz' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sell this product' })).toBeInTheDocument();
    expect(bffCalls.filter((c) => c.includes('/size-requests'))).toHaveLength(1);
  });

  it('adds the price and stock to the size once staff have applied it', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('raw shea butter 16oz');
    await user.click(await screen.findByRole('button', { name: 'This is my product' }, LOOKUP));
    await user.click(screen.getByRole('button', { name: 'A different size' }));
    await user.type(screen.getByLabelText('Your size or weight'), '16');
    await user.selectOptions(screen.getByLabelText('Unit'), 'oz');
    await user.click(screen.getByRole('button', { name: 'Ask to add my size' }));
    await screen.findByTestId('size-answer');
    const id = getSellerDb().matching?.requests[0]?.id ?? '';
    decideMockChange(getSellerDb(), id, true, 'Checked the size', new Date('2026-10-12T09:00:00Z'));
    await user.click(screen.getByRole('button', { name: 'Not this product' }));
    // The list is read again the next time the step is shown.
    await user.click(screen.getByRole('button', { name: 'Not here, add it as new' }));
    await user.click(await screen.findByRole('button', { name: 'Search again' }));
    const list = await screen.findByTestId('change-requests', undefined, LOOKUP);
    await user.click(await within(list).findByRole('button', { name: 'Add your price and stock' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sell this product' })).toBeInTheDocument();
    expect(screen.getByText(/Size: 16 oz/)).toBeInTheDocument();
    await user.type(screen.getByLabelText('Price (USD)'), '21');
    await user.type(screen.getByLabelText('Quantity'), '6');
    await user.click(screen.getByRole('button', { name: 'Start selling this product' }));
    expect(await screen.findByTestId('offer-result')).toHaveAttribute('data-status', 'ACTIVE');
  });

  it('sends a page that varies by something else to “add it as a new product”, never to a dead end', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('linen kaftan 1kg');
    await user.click(await screen.findByRole('button', { name: 'This is my product' }, LOOKUP));
    expect(screen.queryByTestId('size-question')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Not this product' }));
    expect(screen.getByRole('button', { name: 'This is my product' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Not here, add it as new' }));
    expect(await screen.findByRole('form', { name: 'Product' })).toBeInTheDocument();
  });

  it('waits for 3 letters, and says when nothing was found or the search is unavailable, never guessing', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('ra');
    expect(await screen.findByText('Keep typing. We need at least 3 letters to look.')).toBeInTheDocument();
    expect(bffCalls.some((c) => c.includes('/candidates'))).toBe(false);
    await user.clear(screen.getByLabelText('What are you selling?'));
    await user.type(screen.getByLabelText('What are you selling?'), 'offline rice');
    expect(await screen.findByText('We can’t search right now. You can still add your product as new.', undefined, LOOKUP)).toBeInTheDocument();
    expect(screen.queryByTestId('candidate')).not.toBeInTheDocument();
    await user.clear(screen.getByLabelText('What are you selling?'));
    await user.type(screen.getByLabelText('What are you selling?'), 'handwoven kente strip');
    expect(await screen.findByText('We did not find this product on AfroTransact.', undefined, LOOKUP)).toBeInTheDocument();
  });

  it('lets the seller change the category chip, and uses it for the search', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('raw shea butter 8oz');
    await screen.findByTestId('candidate', undefined, LOOKUP);
    await user.click(screen.getByRole('button', { name: 'Change' }));
    await user.type(screen.getByLabelText('Search categories'), 'butters');
    await user.click(await screen.findByRole('button', { name: /Butters & oils/ }));
    expect(await screen.findByTestId('category-chip-value')).toHaveTextContent('Butters & oils');
    expect(screen.getByTestId('category-chip-value')).not.toHaveTextContent('Suggested');
    await waitFor(() => expect(bffCalls.filter((c) => c.includes('/catalog/candidates')).length).toBeGreaterThan(1), LOOKUP);
  });

  it('lets the seller choose to create a new product first, straight to the form with no search and nothing recorded for staff', async () => {
    await renderScreen(<AddProductFlow />);
    const user = userEvent.setup();
    expect(await screen.findByRole('radio', { name: /Sell a product already on AfroTransact/ })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: /Create a new product/ }));
    expect(await screen.findByRole('form', { name: 'Product' })).toBeInTheDocument();
    expect(screen.getByLabelText('Product title')).toHaveValue('');
    expect(getSellerDb().matching?.decisions ?? []).toEqual([]);
    await user.click(screen.getByRole('button', { name: 'Search again' }));
    expect(await screen.findByRole('radio', { name: /Sell a product already on AfroTransact/ })).toBeChecked();
  });

  it('adds it as new when it is not here: the form starts with the name and the category, and the answer is recorded for staff', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('raw shea butter 8oz');
    await screen.findByTestId('candidate', undefined, LOOKUP);
    await user.click(screen.getByRole('button', { name: 'Not here, add it as new' }));
    expect(await screen.findByRole('form', { name: 'Product' })).toBeInTheDocument();
    expect(screen.getByLabelText('Product title')).toHaveValue('raw shea butter 8oz');
    expect(screen.getByRole('heading', { level: 2, name: 'Photos' })).toBeInTheDocument();
    await waitFor(() => expect(getSellerDb().matching?.decisions.map((d) => d.choice)).toEqual(['NONE_OF_THESE']));
    expect(getSellerDb().matching?.decisions[0]?.likelyShown).toBe(true);
    expect(screen.getByRole('button', { name: 'Search again' })).toBeInTheDocument();
  });

  it('shows the existing product after the 12th digit, with its photo, title, brand, options and seller count', async () => {
    await renderScreen(<AddProductFlow />);
    await typeBarcode('0123 4567 8905');
    expect(await screen.findByTestId('match-title', undefined, LOOKUP)).toHaveTextContent('Raw Shea Butter, 8 oz');
    const card = within(screen.getByTestId('match-result'));
    expect(card.getByText('This product is already on AfroTransact')).toBeInTheDocument();
    expect(card.getByText('Kente Naturals')).toBeInTheDocument();
    expect(card.getByText('Size: 8 oz')).toBeInTheDocument();
    expect(card.getByTestId('match-sellers')).toHaveTextContent('2 sellers');
    expect(card.getByRole('img')).toHaveAttribute('alt', 'Raw Shea Butter, 8 oz');
    expect(card.getByRole('button', { name: 'Yes, sell this' })).toBeEnabled();
    expect(card.getByRole('button', { name: 'No, this is not my product' })).toBeInTheDocument();
    // No id anywhere on the screen.
    expect(document.body.textContent).not.toMatch(/ATSHEA|AT[0-9A-Z]{8}/);
  });

  it('opens only the price and stock fields for a page that exists: no photo, title or attribute field, and the page content says whose it is', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeBarcode(MOCK_GTIN.live);
    await user.click(await screen.findByRole('button', { name: 'Yes, sell this' }, LOOKUP));
    expect(await screen.findByRole('heading', { level: 1, name: 'Sell this product' })).toBeInTheDocument();
    const form = within(screen.getByRole('form', { name: 'Sell this product' }));
    for (const label of ['Price (USD)', 'Compare-at price', 'Quantity']) expect(form.getByLabelText(new RegExp(label.replace(/[()]/g, '\\$&')))).toBeInTheDocument();
    // A body butter is never sold used, so Condition is not asked; the page already has its own code, so no SKU is asked either.
    for (const gone of ['Condition', 'SKU']) expect(form.queryByLabelText(gone)).not.toBeInTheDocument();
    expect(form.getByTestId('catalog-code')).toHaveTextContent('ATSHEAV001');
    expect(form.getByText('How do customers get it?')).toBeInTheDocument();
    // The mock seller's default location lets AfroTransact collect and the organisation is approved: new offers default to FBA (S632).
    expect(form.getByRole('checkbox', { name: 'AfroTransact delivers' })).toBeChecked();
    expect(form.getByRole('checkbox', { name: 'Customer picks up' })).toBeChecked();
    await user.click(form.getByRole('checkbox', { name: 'AfroTransact delivers' }));
    expect(form.getByLabelText(/Pickup location/)).toBeInTheDocument();
    for (const gone of ['Product title', 'Category', 'Description', 'Brand']) expect(screen.queryByLabelText(gone)).not.toBeInTheDocument();
    expect(screen.queryByTestId('image-input')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Photos' })).not.toBeInTheDocument();
    expect(screen.getByTestId('content-locked')).toHaveTextContent('The photos, title and details on this page belong to the page');
    expect(screen.getByRole('button', { name: 'Suggest a change' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'This is the wrong product' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'This page is a duplicate' })).toBeInTheDocument();
    expect(bffCalls.some((c) => c.startsWith('POST') && c.includes('/offers'))).toBe(false);
    expect(uploads()).toEqual([]);
  });

  it('sells the page with a price and stock, and says it is live', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeBarcode(MOCK_GTIN.live);
    await user.click(await screen.findByRole('button', { name: 'Yes, sell this' }, LOOKUP));
    await screen.findByRole('heading', { level: 1, name: 'Sell this product' });
    await user.click(screen.getByRole('button', { name: 'Start selling this product' }));
    // Nothing is sent while a field is wrong; the first one takes focus.
    expect(await screen.findByText('Enter a price above zero, like 12.50.')).toBeInTheDocument();
    expect(screen.getByLabelText('Price (USD)')).toHaveFocus();
    await user.type(screen.getByLabelText('Price (USD)'), '12.50');
    await user.type(screen.getByLabelText('Quantity'), '8');
    await user.click(screen.getByRole('button', { name: 'Start selling this product' }));
    const done = await screen.findByTestId('offer-result');
    expect(done).toHaveAttribute('data-status', 'ACTIVE');
    expect(within(done).getByText('You are selling this product')).toBeInTheDocument();
    expect(within(done).getByRole('link', { name: 'Go to listings' })).toHaveAttribute('href', '/listings');
    expect(done.textContent).not.toMatch(/AT[0-9A-Z]{8}/);
  });

  it('says “We are checking the tax details for this item.” while the seller’s own tax decision is missing', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeBarcode(MOCK_GTIN.taxHeld);
    await user.click(await screen.findByRole('button', { name: 'Yes, sell this' }, LOOKUP));
    await screen.findByRole('heading', { level: 1, name: 'Sell this product' });
    await user.type(screen.getByLabelText('Price (USD)'), '6');
    await user.type(screen.getByLabelText('Quantity'), '20');
    await user.click(screen.getByRole('button', { name: 'Start selling this product' }));
    const done = await screen.findByTestId('offer-result');
    expect(done).toHaveAttribute('data-status', 'TAX_HELD');
    expect(within(done).getByText('We are checking the tax details for this item.')).toBeInTheDocument();
    expect(within(done).getByText(/You do not need to do anything unless we ask you for a document/)).toBeInTheDocument();
  });

  it('asks for the condition only where the category allows used items, and then asks for the note when it is not new', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('lagos book laptop');
    await user.click(await screen.findByRole('button', { name: 'This is my product' }, LOOKUP));
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByRole('heading', { level: 1, name: 'Sell this product' });
    expect(screen.getByLabelText('Condition')).toHaveValue('NEW');
    await user.selectOptions(screen.getByLabelText('Condition'), 'USED_GOOD');
    expect(screen.getByLabelText('Describe the condition')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'AfroTransact delivers' }));
    expect(screen.queryByLabelText(/Shipping charge/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'AfroTransact delivers' }));
    expect(screen.getByLabelText('Quantity')).toBeInTheDocument();
  });

  it('never shows the condition for groceries and beauty, and sells them as new without sending a SKU', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeBarcode(MOCK_GTIN.live);
    await user.click(await screen.findByRole('button', { name: 'Yes, sell this' }, LOOKUP));
    await screen.findByRole('heading', { level: 1, name: 'Sell this product' });
    expect(screen.queryByLabelText('Condition')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Describe the condition')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Price (USD)'), '9');
    await user.type(screen.getByLabelText('Quantity'), '3');
    await user.click(screen.getByRole('button', { name: 'Start selling this product' }));
    await screen.findByTestId('offer-result');
    const sent = getSellerDb().matching?.offers.find((o) => o.orgId === SELLER_ORG);
    expect(sent).toMatchObject({ atin: 'ATSHEAV001', condition: 'NEW' });
  });

  it('answers a barcode that does not look right with the fix, and a store number with the plain message', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeBarcode('012345678900');
    expect(await screen.findByText('That barcode does not look right. Did you mean 012345678905?', undefined, LOOKUP)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Use 012345678905' }));
    expect(await screen.findByTestId('match-title', undefined, LOOKUP)).toHaveTextContent('Raw Shea Butter, 8 oz');
    const input = screen.getByLabelText(/Barcode \(UPC, EAN, ISBN\)/);
    await user.clear(input);
    await user.type(input, '021234567893');
    expect(await screen.findByText('This number is for store use or coupons, not a product barcode.', undefined, LOOKUP)).toBeInTheDocument();
    expect(screen.getByText(/Use the barcode printed on the product itself/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Yes, sell this' })).not.toBeInTheDocument();
  });

  it('says why a page cannot be sold yet and offers no sell button', async () => {
    await renderScreen(<AddProductFlow />);
    await typeBarcode(MOCK_GTIN.gated);
    expect(await screen.findByText('You can’t sell this product yet', undefined, LOOKUP)).toBeInTheDocument();
    expect(screen.getByText('You need approval to sell this brand. Apply under Listings.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Yes, sell this' })).toBeDisabled();
  });

  it('continues into the full form with the barcode filled in and photos required when the barcode has no page', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeBarcode('9780306406157');
    expect(await screen.findByText('This product is not on AfroTransact yet', undefined, LOOKUP)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add the product' }));
    expect(await screen.findByRole('form', { name: 'Product' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Photos' })).toBeInTheDocument();
    expect(screen.getByTestId('image-input')).toBeInTheDocument();
    // Submitting without a photo says so; the search can be taken again.
    expect(screen.getByRole('button', { name: 'Search again' })).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('pf-primary'));
    expect((await screen.findAllByText('Add at least one image.')).length).toBeGreaterThan(0);
    // The barcode that found no page is already in the form (it shows once the category says the product has one).
    fireEvent.change(await screen.findByRole('combobox', { name: 'Category' }), { target: { value: 'books' } });
    fireEvent.click((await screen.findAllByRole('option'))[0] as HTMLElement);
    expect(await screen.findByLabelText(/ISBN|Barcode/, undefined, LOOKUP)).toHaveValue('9780306406157');
  });

  it('files the wrong-product report from the card, and reads it as Waiting', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeBarcode(MOCK_GTIN.live);
    await user.click(await screen.findByRole('button', { name: 'No, this is not my product' }, LOOKUP));
    await user.type(await screen.findByLabelText('What is different?'), 'Mine is the 16 oz jar');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('Thank you. We are checking this barcode. We will tell you within 2 business days.')).toBeInTheDocument();
    const list = await screen.findByTestId('change-requests', undefined, LOOKUP);
    expect(within(list).getByText('Waiting')).toBeInTheDocument();
    expect(within(list).getByText(/Wrong product/)).toBeInTheDocument();
    // A second one is refused in plain words.
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'No, this is not my product' }));
    await user.click(await screen.findByRole('button', { name: 'Send' }));
    expect(await screen.findByText('You already sent this. We will tell you when we have looked at it.')).toBeInTheDocument();
  });

  it('lets the seller go back to the search from a saved draft, and keeps the draft', async () => {
    const saved = await mockApi().createProductDraft({ title: 'Zobo leaves, dried', payload: { title: 'Zobo leaves, dried' } });
    nav.search = new URLSearchParams(`draft=${saved.id}`);
    await renderScreen(<AddProductFlow />);
    expect(await screen.findByRole('form', { name: 'Product' }, LOOKUP)).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Search again' }));
    expect(nav.replace).toHaveBeenCalledWith('/listings/new', { scroll: false });
    expect(await screen.findByLabelText('What are you selling?')).toBeInTheDocument();
    expect(screen.getByTestId('draft-kept')).toHaveTextContent('saved as a draft');
    expect(screen.queryByRole('form', { name: 'Product' })).not.toBeInTheDocument();
  });

  it('keeps what was typed when the seller goes back from the new product form to the search', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeName('raw shea butter 8oz');
    await screen.findByTestId('candidate', undefined, LOOKUP);
    await user.click(screen.getByRole('button', { name: 'Not here, add it as new' }));
    await user.click(await screen.findByRole('button', { name: 'Search again' }));
    expect(await screen.findByLabelText('What are you selling?')).toHaveValue('raw shea butter 8oz');
    expect(await screen.findByTestId('candidate', undefined, LOOKUP)).toBeInTheDocument();
    // A different candidate can be chosen, or the name changed: nothing was locked by the earlier answer.
    expect(screen.getByRole('button', { name: 'This is my product' })).toBeEnabled();
  });

  it('lets the seller take back a wrong-product report that stops a new page with the same barcode', async () => {
    const api = mockApi();
    const found = await api.matching.match({ gtin: MOCK_GTIN.live });
    await api.matching.fileChangeRequest(found.atin ?? '', { type: 'WRONG_MATCH', payload: { variantAtin: found.atin } });
    await renderScreen(<TakeBackReport />);
    expect(await screen.findByTestId('take-back')).toHaveTextContent('Made a mistake? Take back your report');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Take back my report' }));
    await waitFor(() => expect(screen.queryByTestId('take-back')).not.toBeInTheDocument());
    expect(getSellerDb().matching?.requests.map((r) => r.status)).toEqual(['WITHDRAWN']);
  });

  it('withdraws a request that is still waiting', async () => {
    await renderScreen(<AddProductFlow />);
    const user = await typeBarcode(MOCK_GTIN.live);
    await user.click(await screen.findByRole('button', { name: 'No, this is not my product' }, LOOKUP));
    await user.click(await screen.findByRole('button', { name: 'Send' }));
    const list = await screen.findByTestId('change-requests', undefined, LOOKUP);
    await user.click(within(list).getByRole('button', { name: 'Withdraw' }));
    await waitFor(() => expect(within(screen.getByTestId('change-requests')).getByText('Withdrawn')).toBeInTheDocument());
  });
});

describe('Seller A creates a page and seller B sells it by UPC without uploading an image (S382)', () => {
  const leaves = (nodes: CategoryNode[]): CategoryNode[] => nodes.flatMap((n) => (n.children.length ? leaves(n.children) : [n]));

  /** Seller A adds a product with a barcode, through the same API the form uses. */
  async function sellerCreatesPage(gtin: string): Promise<void> {
    const api = mockApi();
    const leaf = leaves(CATEGORY_TREE).find((l) => l.productType === 'book');
    if (!leaf) throw new Error('the mock tree has a book category');
    const draft: ProductDraft = { categoryId: leaf.id, title: 'Things Fall Apart, paperback', attributes: { author: 'Chinua Achebe', publisher: 'Heinemann', language: 'English', pages: '209', brand: 'Heinemann' },
      images: [{ url: 'https://img.afrotransact.dev/a-main.webp', width: 1600, height: 1600, bytes: 1000, contentType: 'image/webp' }], variationTheme: '',
      variants: [{ options: {}, sellerSku: 'TFA-1', gtin, priceMinor: 1299, quantity: 5 }] };
    await api.submitProduct(draft);
  }

  it('finds the page by the barcode once it is live, and the second seller adds a price and stock only', async () => {
    const gtin = '9780306406157';
    await sellerCreatesPage(gtin);
    expect(getSellerDb().matching?.pages.some((p) => p.ownerOrg === SELLER_ORG && p.title === 'Things Fall Apart, paperback')).toBe(true);

    // Pick up needs a place: this seller has one location, which is then the one shown and sent.
    getSellerDb().shipFrom[MOCK_FOOD_ORG] = structuredClone(getSellerDb().shipFrom[SELLER_ORG] ?? []).slice(0, 1);
    await renderScreen(<AddProductFlow />, MOCK_FOOD_ORG);
    const user = await typeBarcode(gtin);
    // The page waits for review like the listing: the seller reads why, and cannot sell it yet.
    expect(await screen.findByText('This product page is not live yet. Try again once it is approved.', undefined, LOOKUP)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Yes, sell this' })).toBeDisabled();

    approveMockPage(getSellerDb(), gtin);
    // "Check barcode" asks again for the same number.
    await user.click(screen.getByRole('button', { name: 'Check barcode' }));
    expect(await screen.findByTestId('match-title', undefined, LOOKUP)).toHaveTextContent('Things Fall Apart, paperback');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Yes, sell this' })).toBeEnabled(), LOOKUP);
    await user.click(screen.getByRole('button', { name: 'Yes, sell this' }));
    await screen.findByRole('heading', { level: 1, name: 'Sell this product' });
    expect(screen.queryByTestId('image-input')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Price (USD)'), '11.00');
    await user.type(screen.getByLabelText('Quantity'), '3');
    await user.click(screen.getByRole('button', { name: 'Start selling this product' }));
    expect(await screen.findByTestId('offer-result')).toHaveAttribute('data-status', 'ACTIVE');
    expect(bffCalls.some((c) => c.startsWith('POST') && c.endsWith('/v1/seller/offers'))).toBe(true);
    expect(uploads()).toEqual([]);

    // The creator keeps the page; the new seller has an offer on it; nobody uploaded a photo for it.
    const page = getSellerDb().matching?.pages.find((p) => p.title === 'Things Fall Apart, paperback');
    expect(page?.ownerOrg).toBe(SELLER_ORG);
    expect(getSellerDb().matching?.offers.some((o) => o.orgId === MOCK_FOOD_ORG && o.atin === page?.children[0]?.atin)).toBe(true);
  });

  it('keeps the barcode check digit honest: a made-up barcode with a wrong last digit is not a page', () => {
    expect(gtinWith('978030640615')).toBe('9780306406157');
  });
});

describe('Pick up at a location (the owner’s case: an address exists and is selected)', () => {
  async function openForm(): Promise<ReturnType<typeof userEvent.setup>> {
    await renderScreen(<AddProductFlow />);
    const user = await typeBarcode(MOCK_GTIN.live);
    await user.click(await screen.findByRole('button', { name: 'Yes, sell this' }, LOOKUP));
    await screen.findByRole('heading', { level: 1, name: 'Sell this product' });
    return user;
  }
  const fill = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
    await user.type(screen.getByLabelText('Price (USD)'), '30');
    await user.type(screen.getByLabelText('Compare-at price'), '45');
    await user.type(screen.getByLabelText('Quantity'), '300');
  };

  it('an untouched new offer follows the default location: AfroTransact collects there, so it is sent as AfroTransact delivers (S632)', async () => {
    const user = await openForm();
    expect(screen.getByRole('checkbox', { name: 'AfroTransact delivers' })).toBeChecked();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Start selling this product' }));
    expect(await screen.findByTestId('offer-result')).toHaveAttribute('data-status', 'ACTIVE');
    expect(getSellerDb().matching?.offers.find((o) => o.orgId === SELLER_ORG)).toMatchObject({ fulfilment: 'AFROTRANSACT_DELIVERY', shipFromLocationId: 'sfa-store' });
  });

  it('sends the location that is shown selected, and the listing goes live', async () => {
    const user = await openForm();
    await user.click(screen.getByRole('checkbox', { name: 'AfroTransact delivers' }));
    // The default location is shown selected, not a "default" stand-in the server cannot read.
    const where = screen.getByLabelText('Pickup location') as HTMLSelectElement;
    await waitFor(() => expect(where.selectedOptions[0]?.textContent).toBe('Warehouse · Houston, TX'));
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Start selling this product' }));
    expect(await screen.findByTestId('offer-result')).toHaveAttribute('data-status', 'ACTIVE');
    expect(getSellerDb().matching?.offers.find((o) => o.orgId === SELLER_ORG)).toMatchObject({ fulfilment: 'SELLER', shipFromLocationId: 'sfa-store' });
  });

  it('says exactly what is missing at the chosen location, next to the location, with a link to fix it, and never on the price', async () => {
    const user = await openForm();
    await user.click(screen.getByRole('checkbox', { name: 'AfroTransact delivers' }));
    await fill(user);
    await user.selectOptions(screen.getByLabelText('Pickup location'), 'sfa-katy');
    await user.click(screen.getByRole('button', { name: 'Start selling this product' }));
    const message = await screen.findByText('Turn on pickup at this location and add the hours you are open.');
    expect(message).toBeInTheDocument();
    expect(screen.getByLabelText('Pickup location')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Price (USD)')).not.toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('location-fix')).toHaveAttribute('href', '/settings/shipping');
    expect(document.body.textContent).not.toMatch(/Seller-fulfilled|ship-from/i);
    expect(screen.queryByTestId('offer-result')).not.toBeInTheDocument();
    // Choosing the location that is ready is all it takes.
    await user.selectOptions(screen.getByLabelText('Pickup location'), 'sfa-store');
    expect(screen.queryByTestId('location-fix')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Start selling this product' }));
    expect(await screen.findByTestId('offer-result')).toHaveAttribute('data-status', 'ACTIVE');
  });

  it('says what is missing for AfroTransact delivers at a location AfroTransact does not collect from yet', async () => {
    const user = await openForm();
    await fill(user);
    expect(screen.getByRole('checkbox', { name: 'AfroTransact delivers' })).toBeChecked();
    await user.selectOptions(screen.getByLabelText('AfroTransact collects from'), 'sfa-katy');
    await user.click(screen.getByRole('button', { name: 'Start selling this product' }));
    expect(await screen.findByText('Turn on AfroTransact delivers at this location first.')).toBeInTheDocument();
    expect(screen.getByTestId('location-fix')).toHaveAttribute('href', '/settings/locations');
    expect(screen.getByLabelText('Price (USD)')).not.toHaveAttribute('aria-invalid', 'true');
  });
});
