'use client';

import { addressLookup, type FieldValue, type FormField, isFieldHidden, type StaffForm, validateStaffForm } from '@afrotransact/api-client';
import { AddressFields, Button, Checkbox, DialogActions, Field, fieldStyles, type SearchAddresses, Select, TextField } from '@afrotransact/ui';
import { type FormEvent, Fragment, useState } from 'react';

import { Notice } from '@/components/ui/Notice';
import { reasonRule } from '@/components/ui/ReasonField';
import { useT } from '@/i18n/t';
import { staffApi } from '@/lib/api';
import { toLocalInput, toMinor } from '@/lib/format';

import { FormErrors } from '../ui/FormErrors';
import { LookupField } from './LookupField';

const ADDRESS_PRIMARY_KEY = 'addressLine1';
const ADDRESS_MANAGED_KEYS = ['addressLine1', 'addressLine2', 'addressCity', 'addressRegion', 'addressPostalCode'] as const;
const ADDRESS_ID_MAP: Record<string, string> = {
  addressLine1: 'fld-address-line1',
  addressLine2: 'fld-address-line2',
  addressCity: 'fld-address-city',
  addressRegion: 'fld-address-state',
  addressPostalCode: 'fld-address-zip'
};
const strDraft = (v: string | boolean | string[] | undefined): string => (typeof v === 'string' ? v : '');
const staffAddressSearch = (country: string): SearchAddresses => (q, options) =>
  addressLookup(staffApi(), /^[A-Za-z]{2}$/.test(country) ? { country: country.toUpperCase() } : {})(q, options);

type Draft = Record<string, string | boolean | string[]>;

/** Draft (what the inputs hold) from the form's initial values: money as dollars, date-times in local time. */
export function draftOf(form: StaffForm): Draft {
  const d: Draft = {};
  form.fields.forEach((f) => {
    const v = f.value;
    if (f.type === 'toggle') d[f.key] = v === true;
    else if (f.type === 'multiselect') d[f.key] = Array.isArray(v) ? v : [];
    else if (f.type === 'money') d[f.key] = typeof v === 'number' ? (v / 100).toFixed(2) : '';
    else if (f.type === 'datetime') d[f.key] = typeof v === 'string' && v ? toLocalInput(v) : '';
    else d[f.key] = v === null || v === undefined || Array.isArray(v) ? '' : String(v);
  });
  return d;
}

/** Values to send: numbers, minor units for money, ISO date-times, empty optional fields left out. */
export function valuesOf(form: StaffForm, draft: Draft): Record<string, FieldValue> {
  const out: Record<string, FieldValue> = {};
  form.fields.forEach((f) => {
    if (isFieldHidden(f, draft)) return;
    const v = draft[f.key];
    if (f.type === 'toggle' || f.type === 'multiselect') {
      out[f.key] = v ?? (f.type === 'toggle' ? false : []);
      return;
    }
    const s = typeof v === 'string' ? v.trim() : '';
    if (s === '') return;
    if (f.type === 'number') out[f.key] = Number(s);
    else if (f.type === 'money') out[f.key] = toMinor(s);
    else if (f.type === 'datetime') out[f.key] = Number.isNaN(Date.parse(s)) ? s : new Date(s).toISOString();
    else out[f.key] = s;
  });
  return out;
}

const inputType = (f: FormField): string => {
  switch (f.type) {
    case 'email':
      return 'email';
    case 'password':
      return 'password';
    case 'date':
      return 'date';
    case 'datetime':
      return 'datetime-local';
    case 'number':
      return 'number';
    default:
      return 'text';
  }
};

const fieldId = (key: string) => `fld-${key.replace(/[^a-z0-9]/gi, '-')}`;

function Input({ f, value, error: given, onChange }: { f: FormField; value: string | boolean | string[] | undefined; error?: string; onChange: (v: string | boolean | string[]) => void }) {
  const t = useT();
  const id = fieldId(f.key);
  const label = `${f.label}${f.required && f.type !== 'toggle' ? '' : ' (optional)'}`;
  // A field with a minimum length (a reason of at least 10 characters) counts as the person types, so a short answer is
  // explained on screen, not only after Save.
  const typed = typeof value === 'string' ? value : '';
  const rule = f.minLength !== undefined && (f.type === 'textarea' || f.type === 'text') ? reasonRule(t, typed, f.minLength) : null;
  const error = given ?? rule?.error;
  if (f.lookup && f.type === 'text') return <LookupField field={f} id={id} label={label} value={typeof value === 'string' ? value : ''} error={error} onChange={onChange} />;
  switch (f.type) {
    case 'toggle':
      return <Checkbox id={id} label={f.label} checked={value === true} onChange={(e) => onChange(e.currentTarget.checked)} />;
    case 'select':
      return <Select id={id} label={label} options={f.options ?? []} placeholder="Choose…" value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.currentTarget.value)} error={error} help={f.help} />;
    case 'multiselect': {
      const list = Array.isArray(value) ? value : [];
      return (
        <fieldset className="m-0 flex flex-col gap-1.5 border-0 p-0" aria-describedby={error ? `${id}-err` : undefined}>
          <legend className="mb-1 text-sm font-semibold">{label}</legend>
          {(f.options ?? []).map((o) => (
            <Checkbox key={o.value} id={`${id}-${o.value}`} label={o.label} checked={list.includes(o.value)} onChange={(e) => onChange(e.currentTarget.checked ? [...list, o.value] : list.filter((x) => x !== o.value))} />
          ))}
          {error ? (
            <span id={`${id}-err`} role="alert" className="text-xs text-danger">
              {error}
            </span>
          ) : null}
        </fieldset>
      );
    }
    case 'textarea':
      return (
        <Field label={label} error={error} help={f.help ?? rule?.help} id={id}>
          {(a11y) => <textarea {...a11y} className={fieldStyles.control} rows={4} maxLength={f.maxLength} value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.currentTarget.value)} />}
        </Field>
      );
    case 'money':
      return <TextField id={id} label={`${label} ($)`} inputMode="decimal" placeholder="0.00" value={typeof value === 'string' ? value : ''} onChange={(e) => onChange(e.currentTarget.value)} error={error} help={f.help} />;
    default:
      return (
        <TextField
          id={id}
          label={label}
          type={inputType(f)}
          step={f.type === 'number' ? 'any' : undefined}
          maxLength={f.maxLength}
          placeholder={f.placeholder}
          autoComplete={f.type === 'password' ? (f.key === 'stepUpPassword' ? 'current-password' : 'new-password') : 'off'}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.currentTarget.value)}
          error={error}
          help={f.help ?? rule?.help}
        />
      );
  }
}

/** Renders a server-sent form, validates with the same rules as the BFF, then submits the typed values. */
export function FormFields({
  form,
  onSubmit,
  onCancel,
  busy,
  serverErrors,
  error
}: {
  form: StaffForm;
  onSubmit: (values: Record<string, FieldValue>) => void;
  onCancel?: () => void;
  busy?: boolean;
  serverErrors?: Record<string, string>;
  error?: string | null;
}) {
  const [draft, setDraft] = useState<Draft>(() => draftOf(form));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempts, setAttempts] = useState(0);
  const shown = { ...serverErrors, ...errors };
  const visible = form.fields.filter((f) => !isFieldHidden(f, draft));
  const fieldByKey = new Map(visible.map((f) => [f.key, f]));
  const hasAddressGroup = ADDRESS_MANAGED_KEYS.every((k) => fieldByKey.has(k));
  const initial = draftOf(form);
  // A form that names its change fields can only be saved once one of them differs from what it opened with.
  const unchanged = form.changeKeys !== undefined && form.changeKeys.length > 0 && form.changeKeys.every((k) => String(draft[k]) === String(initial[k]));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    // One request at a time: Enter or a second click while the first is in flight does nothing.
    if (busy || unchanged) return;
    const values = valuesOf(form, draft);
    const found = validateStaffForm(form, values);
    setErrors(found);
    setAttempts((n) => n + 1);
    if (Object.keys(found).length === 0) onSubmit(values);
  };
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-3">
      {form.intro ? <p className="m-0 text-sm text-muted">{form.intro}</p> : null}
      <FormErrors
        errors={shown}
        ids={Object.fromEntries(visible.map((f) => [f.key, (hasAddressGroup ? ADDRESS_ID_MAP[f.key] : undefined) ?? fieldId(f.key)]))}
        submitCount={attempts}
      />
      {visible.map((f, i) => {
        if (hasAddressGroup && f.key !== ADDRESS_PRIMARY_KEY && (ADDRESS_MANAGED_KEYS as readonly string[]).includes(f.key)) {
          return null;
        }
        const sectionHeading =
          f.section && f.section !== visible[i - 1]?.section ? (
            <h3 className="m-0 mt-2 border-b border-border pb-1 text-sm font-semibold">{f.section}</h3>
          ) : null;
        if (hasAddressGroup && f.key === ADDRESS_PRIMARY_KEY) {
          const line2Field = fieldByKey.get('addressLine2');
          const cityField = fieldByKey.get('addressCity');
          const regionField = fieldByKey.get('addressRegion');
          const postalField = fieldByKey.get('addressPostalCode');
          const country = strDraft(draft.addressCountry);
          return (
            <Fragment key={f.key}>
              {sectionHeading}
              <AddressFields
                idPrefix="fld-address"
                searchAddresses={staffAddressSearch(country)}
                value={{
                  line1: strDraft(draft.addressLine1),
                  line2: strDraft(draft.addressLine2),
                  city: strDraft(draft.addressCity),
                  state: strDraft(draft.addressRegion),
                  zip: strDraft(draft.addressPostalCode),
                  country: country || 'US'
                }}
                labels={{
                  line1: `${f.label}${f.required ? '' : ' (optional)'}`,
                  line2: line2Field ? `${line2Field.label}${line2Field.required ? '' : ' (optional)'}` : undefined,
                  city: cityField ? `${cityField.label}${cityField.required ? '' : ' (optional)'}` : undefined,
                  state: regionField ? `${regionField.label}${regionField.required ? '' : ' (optional)'}` : undefined,
                  zip: postalField ? `${postalField.label}${postalField.required ? '' : ' (optional)'}` : undefined
                }}
                errors={{
                  line1: shown.addressLine1,
                  line2: shown.addressLine2,
                  city: shown.addressCity,
                  state: shown.addressRegion,
                  zip: shown.addressPostalCode
                }}
                onChange={(next) =>
                  setDraft((d) => ({
                    ...d,
                    addressLine1: next.line1,
                    addressLine2: next.line2,
                    addressCity: next.city,
                    addressRegion: next.state,
                    addressPostalCode: next.zip,
                    addressCountry: fieldByKey.has('addressCountry') && next.country ? next.country.toUpperCase() : strDraft(d.addressCountry)
                  }))
                }
              />
            </Fragment>
          );
        }
        return (
          <Fragment key={f.key}>
            {sectionHeading}
            <Input f={f} value={draft[f.key]} error={shown[f.key]} onChange={(v) => setDraft((d) => ({ ...d, [f.key]: v }))} />
          </Fragment>
        );
      })}
      {error ? (
        <Notice tone="danger" title="Not saved." role="alert">
          {error}
        </Notice>
      ) : null}
      <DialogActions className="pt-1">
        {onCancel ? (
          <Button variant="neutral" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" loading={busy} disabled={unchanged}>
          {form.submitLabel}
        </Button>
      </DialogActions>
    </form>
  );
}
