import { redirect } from 'next/navigation';

/** Sellers keep their own stock: quantity is a column in Listings, so the old Inventory page leads there. */
export default function InventoryPage() {
  redirect('/listings');
}
