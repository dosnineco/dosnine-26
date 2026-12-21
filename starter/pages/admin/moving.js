import { useCallback, useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import { useAuth } from '@clerk/nextjs';
import { CalendarDays, Mail, MapPin, Phone, RefreshCw, Save, Search, Truck } from 'lucide-react';

const STATUS_OPTIONS = [
  ['new_request', 'New request'],
  ['quotation_pending', 'Quotation pending'],
  ['quotation_sent', 'Quotation sent'],
  ['deposit_received', 'Deposit received'],
  ['scheduled', 'Scheduled'],
  ['in_progress', 'In progress'],
  ['completed', 'Completed'],
  ['paid', 'Paid'],
  ['cancelled', 'Cancelled'],
];

const emptyDraft = { status: 'new_request', quotation_amount: '', admin_notes: '' };
const inputClass = 'mt-1.5 w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-100';
const statusLabel = (status) => STATUS_OPTIONS.find(([value]) => value === status)?.[1] || status;

function formatDate(value, options = { year: 'numeric', month: 'short', day: 'numeric' }) {
  if (!value) return 'Not provided';
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-JM', options);
}

export default function AdminMovingPage() {
  const { getToken } = useAuth();
  const [requests, setRequests] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [draft, setDraft] = useState(emptyDraft);
  const [filter, setFilter] = useState('active');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const selectedRequest = requests.find((request) => request.id === selectedId) || null;
  const filteredRequests = useMemo(() => requests.filter((request) => {
    const isActive = !['paid', 'cancelled'].includes(request.status);
    const matchesFilter = filter === 'all' || (filter === 'active' ? isActive : request.status === filter);
    const needle = search.trim().toLowerCase();
    const matchesSearch = !needle || [request.customer_name, request.phone, request.email, request.pickup_address, request.destination_address]
      .some((value) => String(value || '').toLowerCase().includes(needle));
    return matchesFilter && matchesSearch;
  }), [filter, requests, search]);

  useEffect(() => {
    if (!selectedRequest) {
      setDraft(emptyDraft);
      return;
    }
    setDraft({
      status: selectedRequest.status,
      quotation_amount: selectedRequest.quotation_amount ?? '',
      admin_notes: selectedRequest.admin_notes || '',
    });
    setMessage('');
  }, [selectedRequest]);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const token = await getToken();
      const response = await fetch('/api/moving-requests', {
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.error || 'Unable to load moving requests.');
      const nextRequests = payload.requests || [];
      setRequests(nextRequests);
      setSelectedId((current) => nextRequests.some((request) => request.id === current) ? current : nextRequests[0]?.id || '');
    } catch (loadError) {
      setError(loadError.message || 'Unable to load moving requests.');
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const saveRequest = async (event) => {
    event.preventDefault();
    if (!selectedRequest) return;
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const token = await getToken();
      const response = await fetch('/api/moving-requests', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ id: selectedRequest.id, ...draft }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.success) throw new Error(payload.error || 'Unable to update this request.');
      setRequests((current) => current.map((request) => request.id === payload.request.id ? payload.request : request));
      setMessage('Moving request updated.');
    } catch (saveError) {
      setError(saveError.message || 'Unable to update this request.');
    } finally {
      setSaving(false);
    }
  };

  const activeCount = requests.filter((request) => !['paid', 'cancelled'].includes(request.status)).length;

  return (
    <>
      <Head><title>Moving Services | Admin</title></Head>
      <div className="space-y-6">
        <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-800">Dosnine services</p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">Moving &amp; haulage</h1>
            <p className="mt-1 text-sm text-slate-600">{requests.length} requests · {activeCount} active</p>
          </div>
          <button type="button" onClick={loadRequests} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50">
            <RefreshCw size={16} aria-hidden="true" /> Refresh
          </button>
        </header>

        {error && <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
        {message && <p role="status" className="rounded-md bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(300px,0.8fr)_minmax(0,1.2fr)]">
          <section aria-label="Moving requests" className="min-w-0">
            <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row">
              <label className="relative min-w-0 flex-1">
                <Search size={16} className="absolute left-3 top-3 text-slate-400" aria-hidden="true" />
                <input className="w-full rounded-md border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-emerald-700" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, phone or address" aria-label="Search moving requests" />
              </label>
              <select className="rounded-md border border-slate-300 bg-white px-3 py-2.5 text-sm" value={filter} onChange={(event) => setFilter(event.target.value)} aria-label="Filter moving requests">
                <option value="active">Active</option>
                <option value="all">All requests</option>
                <option value="new_request">New requests</option>
                <option value="quotation_pending">Quotation pending</option>
                <option value="scheduled">Scheduled</option>
                <option value="in_progress">In progress</option>
                <option value="completed">Completed</option>
                <option value="paid">Paid</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {loading ? (
              <p className="py-10 text-center text-sm text-slate-500">Loading moving requests...</p>
            ) : filteredRequests.length ? (
              <ul className="divide-y divide-slate-200">
                {filteredRequests.map((request) => (
                  <li key={request.id}>
                    <button type="button" onClick={() => setSelectedId(request.id)} className={`w-full px-3 py-4 text-left transition hover:bg-slate-50 ${selectedId === request.id ? 'bg-emerald-50/70' : ''}`}>
                      <span className="flex items-start justify-between gap-3">
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold text-slate-900">{request.customer_name}</span>
                          <span className="mt-1 block truncate text-xs text-slate-600">{request.pickup_address} to {request.destination_address}</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">{statusLabel(request.status)}</span>
                      </span>
                      <span className="mt-2 flex items-center justify-between gap-3 text-xs text-slate-500">
                        <span>{formatDate(request.moving_date)}</span>
                        <span>Received {formatDate(request.created_at, { month: 'short', day: 'numeric' })}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="py-10 text-center text-sm text-slate-500">No moving requests match this view.</p>
            )}
          </section>

          <section className="min-w-0 border-t border-slate-200 pt-5 xl:border-l xl:border-t-0 xl:pl-6 xl:pt-0" aria-label="Request details">
            {!selectedRequest ? (
              <div className="flex min-h-56 flex-col items-center justify-center text-center text-slate-500">
                <Truck size={28} className="mb-3 text-slate-400" aria-hidden="true" />
                <p className="text-sm">Select a request to review its details.</p>
              </div>
            ) : (
              <>
                <div className="border-b border-slate-200 pb-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-bold text-slate-900">{selectedRequest.customer_name}</h2>
                      <p className="mt-1 text-xs text-slate-500">Request received {formatDate(selectedRequest.created_at, { year: 'numeric', month: 'long', day: 'numeric' })}</p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">{statusLabel(selectedRequest.status)}</span>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
                    <a className="inline-flex items-center gap-2 text-slate-700 hover:text-emerald-800" href={`tel:${selectedRequest.phone}`}><Phone size={15} aria-hidden="true" />{selectedRequest.phone}</a>
                    {selectedRequest.email && <a className="inline-flex items-center gap-2 text-slate-700 hover:text-emerald-800" href={`mailto:${selectedRequest.email}`}><Mail size={15} aria-hidden="true" />{selectedRequest.email}</a>}
                  </div>
                </div>

                <div className="grid gap-x-6 gap-y-5 border-b border-slate-200 py-5 sm:grid-cols-2">
                  <div><p className="text-xs font-semibold uppercase text-slate-500">Pickup</p><p className="mt-1 flex gap-2 text-sm text-slate-800"><MapPin size={16} className="mt-0.5 shrink-0 text-emerald-800" aria-hidden="true" />{selectedRequest.pickup_address}</p></div>
                  <div><p className="text-xs font-semibold uppercase text-slate-500">Destination</p><p className="mt-1 flex gap-2 text-sm text-slate-800"><MapPin size={16} className="mt-0.5 shrink-0 text-emerald-800" aria-hidden="true" />{selectedRequest.destination_address}</p></div>
                  {selectedRequest.additional_pickup && <div><p className="text-xs font-semibold uppercase text-slate-500">Additional pickup</p><p className="mt-1 text-sm text-slate-800">{selectedRequest.additional_pickup}</p></div>}
                  <div><p className="text-xs font-semibold uppercase text-slate-500">Preferred date</p><p className="mt-1 flex items-center gap-2 text-sm text-slate-800"><CalendarDays size={16} className="text-emerald-800" aria-hidden="true" />{formatDate(selectedRequest.moving_date, { year: 'numeric', month: 'long', day: 'numeric' })}</p></div>
                  <div><p className="text-xs font-semibold uppercase text-slate-500">Property &amp; size</p><p className="mt-1 text-sm text-slate-800">{selectedRequest.property_type} · {selectedRequest.bedrooms}</p></div>
                  <div><p className="text-xs font-semibold uppercase text-slate-500">Floor &amp; access</p><p className="mt-1 text-sm text-slate-800">{selectedRequest.floor_level} · {selectedRequest.access}</p></div>
                  <div><p className="text-xs font-semibold uppercase text-slate-500">Service</p><p className="mt-1 text-sm text-slate-800">{selectedRequest.service_required}</p></div>
                  <div><p className="text-xs font-semibold uppercase text-slate-500">Packing assistance</p><p className="mt-1 text-sm text-slate-800">{selectedRequest.packing_assistance}</p></div>
                  <div className="sm:col-span-2"><p className="text-xs font-semibold uppercase text-slate-500">Inventory</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-800">{selectedRequest.inventory}</p></div>
                  <div className="sm:col-span-2">
                    <p className="text-xs font-semibold uppercase text-slate-500">Photos and videos</p>
                    {selectedRequest.attachments?.length ? (
                      <ul className="mt-2 flex flex-wrap gap-2">
                        {selectedRequest.attachments.map((file) => (
                          <li key={file.path}>
                            {file.url ? (
                              <a href={file.url} target="_blank" rel="noreferrer" className="inline-flex max-w-full items-center rounded-md bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-900 hover:bg-emerald-100">
                                <span className="truncate">{file.name}</span>
                              </a>
                            ) : (
                              <span className="inline-flex max-w-full rounded-md bg-gray-100 px-3 py-2 text-sm text-gray-600">
                                <span className="truncate">{file.name} (unavailable)</span>
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : selectedRequest.photo_names?.length ? (
                      <p className="mt-1 text-sm text-slate-600">{selectedRequest.photo_names.join(', ')} <span className="text-xs">(older request: filenames only)</span></p>
                    ) : (
                      <p className="mt-1 text-sm text-slate-600">None provided</p>
                    )}
                  </div>
                </div>

                <form onSubmit={saveRequest} className="space-y-4 pt-5">
                  <h3 className="text-base font-bold text-slate-900">Manage job</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium text-slate-700">Job stage
                      <select className={inputClass} value={draft.status} onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value }))}>
                        {STATUS_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </label>
                    <label className="text-sm font-medium text-slate-700">Quotation amount (JMD)
                      <input className={inputClass} type="number" min="0" step="1" value={draft.quotation_amount} onChange={(event) => setDraft((current) => ({ ...current, quotation_amount: event.target.value }))} placeholder="Enter amount" />
                    </label>
                  </div>
                  <label className="block text-sm font-medium text-slate-700">Internal notes
                    <textarea className={`${inputClass} min-h-24 resize-y`} maxLength={5000} value={draft.admin_notes} onChange={(event) => setDraft((current) => ({ ...current, admin_notes: event.target.value }))} placeholder="Follow-up, crew assignment, payment confirmation..." />
                  </label>
                  <button type="submit" disabled={saving} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[#183c35] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#24574c] disabled:cursor-wait disabled:opacity-70">
                    <Save size={16} aria-hidden="true" />{saving ? 'Saving...' : 'Save job updates'}
                  </button>
                </form>
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}