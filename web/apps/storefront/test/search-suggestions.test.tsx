import { type ProductSummary } from '@afrotransact/api-client';
import { homeMock, locationForZip, resetHomeMock, suggest } from '@afrotransact/api-client/mocks';
import { http, HttpResponse, mockServer } from '@afrotransact/api-client/mocks/node';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter, useSearchParams } from 'next/navigation';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SearchResults } from '@/components/search/SearchResults';
import { SearchBox } from '@/components/shell/SearchBox';

import { installMockBff } from './mockBff';
import { renderWithProviders } from './render';

installMockBff();

beforeEach(() => {
  resetHomeMock();
  vi.mocked(useRouter().push).mockClear();
});

/** Types "rice" and returns the first product row, whose data is the mock BFF's first hit with the given fields forced. */
async function suggestionRow(overrides: Partial<ProductSummary>) {
  mockServer.use(
    http.get('*/v1/search/suggestions', () => {
      const loc = locationForZip('77002');
      if (!loc) throw new Error('no fixture location');
      const base = suggest('rice', loc, new Date());
      const first = base.products[0];
      if (!first) throw new Error('no fixture product');
      return HttpResponse.json({ ...base, phrases: [], products: [{ ...first, title: 'Basmati Rice', ...overrides }] });
    })
  );
  renderWithProviders(<SearchBox />);
  const box = screen.getByRole('combobox', { name: 'Search' });
  fireEvent.focus(box);
  fireEvent.change(box, { target: { value: 'rice' } });
  return screen.findByRole('option', { name: /Basmati Rice/ });
}

describe('search suggestion rows', () => {
  it('never mention shipping and never leave an empty fragment, even for a seller-fulfilled item with no city', async () => {
    const row = await suggestionRow({ brand: 'Tilda', department: 'Grocery', sellerCity: '', fulfilment: 'SELLER', inStock: true, reviewCount: 0 });
    expect(row.textContent).not.toMatch(/ships from/i);
    expect(row.textContent).not.toMatch(/fulfilled|delivery/i);
    expect(row.textContent).toContain('Tilda · Grocery');
    expect(row.textContent).not.toMatch(/·\s*·/);
  });

  it('never shows "0 reviews" or stars without reviews', async () => {
    const row = await suggestionRow({ brand: 'Tilda', department: 'Grocery', rating: 0, reviewCount: 0 });
    expect(row.textContent).not.toMatch(/0 (reviews|ratings)/i);
    expect(within(row).queryByRole('img', { name: /stars/ })).toBeNull();
  });

  it('shows the rating and count when the product has reviews', async () => {
    const row = await suggestionRow({ brand: 'Tilda', department: 'Grocery', rating: 4.5, reviewCount: 128 });
    expect(within(row).getByRole('img', { name: '4.5 out of 5 stars' })).toBeInTheDocument();
    expect(row.textContent).toContain('128 ratings');
  });

  it('skips an unknown brand and flags an out-of-stock product', async () => {
    const row = await suggestionRow({ brand: '', department: 'Grocery', inStock: false, reviewCount: 0 });
    expect(row.textContent).toContain('Grocery · Currently unavailable');
    expect(row.textContent).not.toMatch(/^\s*·|·\s*$/);
  });

  it('shows no availability text for an in-stock product', async () => {
    const row = await suggestionRow({ brand: 'Tilda', department: 'Grocery', inStock: true });
    expect(row.textContent).not.toMatch(/unavailable|out of stock/i);
  });
});

describe('search box department selection', () => {
  it('defaults to All and navigates to /s when All is clicked', async () => {
    homeMock.catalogue = 10;
    const user = userEvent.setup();
    renderWithProviders(<SearchBox />);

    const deptBtn = screen.getByRole('combobox', { name: 'Department' });
    expect(deptBtn).toHaveTextContent('All');

    await user.click(deptBtn);
    const list = screen.getByRole('listbox', { name: 'Department' });
    const allOpt = within(list).getByRole('option', { name: 'All' });
    expect(allOpt).toHaveAttribute('aria-selected', 'true');

    await user.click(allOpt);
    expect(useRouter().push).toHaveBeenCalledWith('/s');
    expect(screen.queryByRole('listbox', { name: 'Department' })).toBeNull();
  });

  it('navigates to the selected category products and keeps any typed query', async () => {
    homeMock.catalogue = 10;
    const user = userEvent.setup();
    renderWithProviders(<SearchBox />);

    const deptBtn = screen.getByRole('combobox', { name: 'Department' });
    await user.click(deptBtn);
    const list = screen.getByRole('listbox', { name: 'Department' });
    await waitFor(() => expect(within(list).getByRole('option', { name: 'Groceries' })).toBeInTheDocument());

    await user.click(within(list).getByRole('option', { name: 'Groceries' }));
    expect(deptBtn).toHaveTextContent('Groceries');
    expect(useRouter().push).toHaveBeenCalledWith('/s?dept=Groceries%20%26%20Food');

    const input = screen.getByRole('combobox', { name: 'Search' });
    await user.type(input, 'rice');
    await user.click(deptBtn);
    const reopened = screen.getByRole('listbox', { name: 'Department' });
    await user.click(within(reopened).getByRole('option', { name: 'All' }));
    expect(deptBtn).toHaveTextContent('All');
    expect(useRouter().push).toHaveBeenLastCalledWith('/s?q=rice');
  });

  it('supports keyboard navigation without navigating until Enter confirms', async () => {
    homeMock.catalogue = 10;
    const user = userEvent.setup();
    renderWithProviders(<SearchBox />);

    const deptBtn = screen.getByRole('combobox', { name: 'Department' });
    await user.click(deptBtn);
    await waitFor(() => expect(within(screen.getByRole('listbox', { name: 'Department' })).getByRole('option', { name: 'Groceries' })).toBeInTheDocument());

    await user.keyboard('{ArrowDown}');
    expect(useRouter().push).not.toHaveBeenCalled();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox', { name: 'Department' })).toBeNull();
    expect(deptBtn).toHaveFocus();
    expect(useRouter().push).not.toHaveBeenCalled();

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(useRouter().push).toHaveBeenCalledWith('/s?dept=Groceries%20%26%20Food');
  });

  it('shows the exact no-results copy with the searched term when nothing matches', async () => {
    vi.mocked(useSearchParams).mockReturnValue(new URLSearchParams('q=xyzzyq') as unknown as ReturnType<typeof useSearchParams>);
    renderWithProviders(<SearchResults />);
    expect(await screen.findByTestId('results-empty')).toHaveTextContent(
      'No results for "xyzzyq". Try another spelling, or browse by department.'
    );
    vi.mocked(useSearchParams).mockReturnValue(new URLSearchParams() as unknown as ReturnType<typeof useSearchParams>);
  });
});
