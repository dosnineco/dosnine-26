import Head from 'next/head';
import { useEffect, useState } from 'react';
import { CheckCircle, LoaderCircle, MapPin, Truck } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const MAX_PHOTO_FILES = 8;
const MAX_PHOTO_SIZE = 20 * 1024 * 1024;

const initialForm = {
  name: '',
  phone: '',
  email: '',
  pickup: '',
  destination: '',
  date: '',
  propertyType: '',
  bedrooms: '',
  floor: '',
  access: '',
  inventory: '',
  packing: '',
  service: '',
  additionalPickup: '',
};

const jobStages = [
  ['New request', 'We review your details, inventory, photos and locations.'],
  ['Quotation pending', 'Our team prepares a written quotation for your move.'],
  ['Quotation sent', 'Review the price and terms before confirming.'],
  ['Deposit received', 'Your booking is confirmed after payment is verified.'],
  ['Scheduled', 'A crew and moving date are assigned to your job.'],
  ['In progress', 'The crew loads, transports and unloads your items.'],
  ['Completed', 'You confirm delivery before the job is closed.'],
  ['Paid', 'The remaining balance is collected and the account is settled.'],
];

const fieldClass = 'mt-1.5 w-full rounded-md border border-gray-300 bg-white px-3.5 py-3 text-sm text-gray-900 outline-none transition focus:border-red-700 focus:ring-2 focus:ring-red-100';

export default function MovingServicesPage() {
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  useEffect(() => {
    const savedContact = sessionStorage.getItem('moving-service-contact');
    if (!savedContact) return;
    sessionStorage.removeItem('moving-service-contact');
    try {
      const contact = JSON.parse(savedContact);
      setForm((current) => ({
        ...current,
        name: contact.name || '',
        email: contact.email || '',
        phone: contact.phone || '',
      }));
    } catch (error) {
      console.error('Unable to restore moving request contact details:', error);
    }
  }, []);

  const updateForm = (event) => {
    setSubmitted(false);
    setSubmitError('');
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const submitRequest = async (event) => {
    event.preventDefault();
    const formElement = event.currentTarget;
    if (!formElement.reportValidity()) return;

    const photoNames = Array.from(new FormData(formElement).getAll('photos'))
      .filter((file) => file instanceof File && file.name)
      ;

    if (photoNames.length > MAX_PHOTO_FILES) {
      setSubmitError(`Choose no more than ${MAX_PHOTO_FILES} photos or videos.`);
      return;
    }
    if (photoNames.some((file) => file.size > MAX_PHOTO_SIZE)) {
      setSubmitError('Each photo or video must be 20 MB or smaller.');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const uploadBatchId = crypto.randomUUID();
      const attachments = await Promise.all(photoNames.map(async (file) => {
        const uploadResponse = await fetch('/api/moving-requests/upload-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            batchId: uploadBatchId,
            fileName: file.name,
            mimeType: file.type,
            fileSize: file.size,
          }),
        });
        const upload = await uploadResponse.json();
        if (!uploadResponse.ok || !upload.success) {
          throw new Error(upload.error || `Unable to prepare ${file.name} for upload.`);
        }

        const { error: uploadError } = await supabase.storage
          .from('moving-service-uploads')
          .uploadToSignedUrl(upload.path, upload.uploadToken, file, {
            contentType: file.type,
            upsert: false,
          });
        if (uploadError) throw new Error(`Could not upload ${file.name}: ${uploadError.message}`);

        return {
          name: file.name,
          path: upload.path,
          content_type: file.type,
          size: file.size,
        };
      }));

      const response = await fetch('/api/moving-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: form.name,
          phone: form.phone,
          email: form.email,
          pickup_address: form.pickup,
          destination_address: form.destination,
          additional_pickup: form.additionalPickup,
          moving_date: form.date,
          property_type: form.propertyType,
          bedrooms: form.bedrooms,
          floor_level: form.floor,
          access: form.access,
          inventory: form.inventory,
          packing_assistance: form.packing,
          service_required: form.service,
          attachments,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Unable to submit your quotation request.');
      }
      setForm(initialForm);
      formElement.reset();
      setSubmitted(true);
    } catch (error) {
      setSubmitError(error.message || 'Unable to submit your quotation request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Head>
        <title>Moving &amp; Haulage | Dosnine</title>
        <meta name="description" content="Request a moving quotation from Dosnine Moving & Haulage. Share your move details and get a written quotation." />
        <link rel="canonical" href="https://www.dosnine.com/moving-services" />
      </Head>

      <div className="min-h-screen bg-gray-50 text-gray-900">
        <section className="bg-[#183c35] text-white">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-[1.2fr_0.8fr] md:items-end">
            <div>
              <p className="mb-4 text-xs font-bold uppercase tracking-[0.18em] text-emerald-200">Dosnine services</p>
              <h1 className="max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">Moving &amp; Haulage</h1>
              <p className="mt-4 max-w-xl text-lg leading-7 text-emerald-50">
                Tell us what you are moving and where it is going. We will review the details and prepare a written quotation.
              </p>
            </div>
            <div className="flex items-center gap-4 border-t border-white/20 pt-6 md:border-l md:border-t-0 md:pl-7 md:pt-0">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#f2b84b] text-[#183c35]">
                <Truck size={24} aria-hidden="true" />
              </div>
              <div>
                <p className="font-semibold">Kingston, Jamaica</p>
                <p className="mt-1 text-sm text-emerald-100">Local moves, careful handling, clear quotations</p>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-12 lg:py-14">
          <section aria-labelledby="quote-form-title">
            <div className="mb-6">
              <h2 id="quote-form-title" className="text-2xl font-bold">Request a moving quotation</h2>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                Send your move details to our team. We will review them and follow up with a written quotation.
              </p>
            </div>

            <form onSubmit={submitRequest} className="space-y-8">
              <fieldset className="space-y-4">
                <legend className="mb-3 text-base font-semibold">Your details</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-gray-700">
                    Customer name <span className="text-red-700">*</span>
                    <input className={fieldClass} name="name" value={form.name} onChange={updateForm} autoComplete="name" required />
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Telephone number <span className="text-red-700">*</span>
                    <input className={fieldClass} name="phone" type="tel" value={form.phone} onChange={updateForm} autoComplete="tel" required />
                  </label>
                </div>
                <label className="block text-sm font-medium text-gray-700">
                  Email address <span className="font-normal text-gray-500">(optional)</span>
                  <input className={fieldClass} name="email" type="email" value={form.email} onChange={updateForm} autoComplete="email" />
                </label>
              </fieldset>

              <fieldset className="space-y-4">
                <legend className="mb-3 text-base font-semibold">Your move</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-gray-700">
                    Pickup address <span className="text-red-700">*</span>
                    <span className="relative block">
                      <MapPin className="absolute left-3 top-4 text-gray-400" size={17} aria-hidden="true" />
                      <input className={`${fieldClass} pl-10`} name="pickup" value={form.pickup} onChange={updateForm} autoComplete="street-address" required />
                    </span>
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Destination address <span className="text-red-700">*</span>
                    <span className="relative block">
                      <MapPin className="absolute left-3 top-4 text-gray-400" size={17} aria-hidden="true" />
                      <input className={`${fieldClass} pl-10`} name="destination" value={form.destination} onChange={updateForm} required />
                    </span>
                  </label>
                </div>
                <label className="block text-sm font-medium text-gray-700">
                  Additional pickup location <span className="font-normal text-gray-500">(optional)</span>
                  <input className={fieldClass} name="additionalPickup" value={form.additionalPickup} onChange={updateForm} />
                </label>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="text-sm font-medium text-gray-700">
                    Preferred moving date <span className="text-red-700">*</span>
                    <input className={fieldClass} name="date" type="date" min={today} value={form.date} onChange={updateForm} required />
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Property type <span className="text-red-700">*</span>
                    <select className={fieldClass} name="propertyType" value={form.propertyType} onChange={updateForm} required>
                      <option value="">Select property type</option>
                      <option>House</option>
                      <option>Apartment</option>
                      <option>Townhouse</option>
                      <option>Office</option>
                      <option>Other</option>
                    </select>
                  </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="text-sm font-medium text-gray-700">
                    Bedrooms <span className="text-red-700">*</span>
                    <select className={fieldClass} name="bedrooms" value={form.bedrooms} onChange={updateForm} required>
                      <option value="">Select size</option>
                      <option>Studio</option><option>1 bedroom</option><option>2 bedrooms</option><option>3 bedrooms</option><option>4+ bedrooms</option>
                    </select>
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Floor level <span className="text-red-700">*</span>
                    <select className={fieldClass} name="floor" value={form.floor} onChange={updateForm} required>
                      <option value="">Select floor</option>
                      <option>Ground floor</option><option>1st floor</option><option>2nd floor</option><option>3rd floor</option><option>4th floor or higher</option>
                    </select>
                  </label>
                  <label className="text-sm font-medium text-gray-700">
                    Stairs or elevator <span className="text-red-700">*</span>
                    <select className={fieldClass} name="access" value={form.access} onChange={updateForm} required>
                      <option value="">Select access</option>
                      <option>Stairs</option><option>Elevator</option><option>Both stairs and elevator</option><option>Not sure</option>
                    </select>
                  </label>
                </div>
                <label className="block text-sm font-medium text-gray-700">
                  Furniture and item inventory <span className="text-red-700">*</span>
                  <textarea className={`${fieldClass} min-h-28 resize-y`} name="inventory" value={form.inventory} onChange={updateForm} placeholder="List large furniture, appliances, boxes and any fragile or oversized items." required />
                </label>
                <label className="block text-sm font-medium text-gray-700">
                  Add photos or videos <span className="font-normal text-gray-500">(strongly recommended)</span>
                  <input className={`${fieldClass} file:mr-3 file:rounded file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm`} name="photos" type="file" accept="image/*,video/*" multiple />
                  <span className="mt-1 block text-xs font-normal text-gray-500">Up to 8 image or video files, 20 MB each.</span>
                </label>
              </fieldset>

              <fieldset className="grid gap-4 sm:grid-cols-2">
                <legend className="mb-1 text-base font-semibold sm:col-span-2">Service options</legend>
                <label className="text-sm font-medium text-gray-700">
                  Service required <span className="text-red-700">*</span>
                  <select className={fieldClass} name="service" value={form.service} onChange={updateForm} required>
                    <option value="">Select service</option>
                    <option>Full loading and unloading</option>
                    <option>Packing, loading and unloading</option>
                    <option>Transportation only</option>
                  </select>
                </label>
                <label className="text-sm font-medium text-gray-700">
                  Packing assistance <span className="text-red-700">*</span>
                  <select className={fieldClass} name="packing" value={form.packing} onChange={updateForm} required>
                    <option value="">Select an option</option>
                    <option>Yes, I need packing assistance</option>
                    <option>No, packing assistance is not needed</option>
                  </select>
                </label>
              </fieldset>

              <div className="flex flex-col gap-3 border-t border-gray-200 pt-6 sm:flex-row sm:items-center">
                <button type="submit" disabled={submitting} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-[#183c35] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#24574c] focus:outline-none focus:ring-2 focus:ring-[#183c35] focus:ring-offset-2 disabled:cursor-wait disabled:opacity-70">
                  {submitting ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Truck size={18} aria-hidden="true" />}
                  {submitting ? 'Submitting request...' : 'Submit quotation request'}
                </button>
                <p className="text-xs leading-5 text-gray-500">Submitting a request does not confirm a booking or require payment.</p>
              </div>
              {submitted && (
                <p role="status" className="flex items-center gap-2 text-sm font-medium text-emerald-800">
                  <CheckCircle size={18} aria-hidden="true" /> Your request has been received. Our team will contact you about the quotation.
                </p>
              )}
              {submitError && <p role="alert" className="text-sm font-medium text-red-700">{submitError}</p>}
            </form>
          </section>

          <aside className="space-y-8">
            <section className="border-t-4 border-[#f2b84b] bg-white p-5 sm:p-6" aria-labelledby="deposit-title">
              <h2 id="deposit-title" className="text-lg font-bold">Booking deposit</h2>
              <p className="mt-3 text-sm leading-6 text-gray-600">A 50% deposit is due when you confirm your quotation. The remaining 50% is due when the truck arrives at the pickup location.</p>
              <div className="mt-4 space-y-2 text-sm">
                <p className="flex justify-between gap-4"><span className="text-gray-600">At confirmation</span><strong>50%</strong></p>
                <p className="flex justify-between gap-4"><span className="text-gray-600">Truck on site for pickup</span><strong>50%</strong></p>
              </div>
              <p className="mt-4 border-t border-gray-200 pt-4 text-xs leading-5 text-gray-500">Cancellation terms are disclosed before payment. A job is scheduled only after payment is verified.</p>
            </section>

            <section aria-labelledby="process-title">
              <h2 id="process-title" className="text-lg font-bold">From request to delivery</h2>
              <ol className="mt-4 border-l border-gray-300">
                {jobStages.map(([status, description], index) => (
                  <li key={status} className="relative pb-5 pl-5 last:pb-0">
                    <span className={`absolute -left-[5px] top-1 h-2.5 w-2.5 rounded-full ${index === 0 ? 'bg-[#c94333]' : 'bg-gray-300'}`} />
                    <p className="text-sm font-semibold">{status}</p>
                    <p className="mt-1 text-xs leading-5 text-gray-600">{description}</p>
                  </li>
                ))}
                <li className="relative pl-5 pt-5">
                  <span className="absolute -left-[5px] top-6 h-2.5 w-2.5 rounded-full bg-gray-300" />
                  <p className="text-sm font-semibold">Cancelled</p>
                  <p className="mt-1 text-xs leading-5 text-gray-600">Job not proceeding; applicable deposit terms are disclosed before payment.</p>
                </li>
              </ol>
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}