import { getDbClient, requireAdminUser } from '../../lib/apiAuth';

const JOB_STATUSES = new Set([
  'new_request',
  'quotation_pending',
  'quotation_sent',
  'deposit_received',
  'scheduled',
  'in_progress',
  'completed',
  'paid',
  'cancelled',
]);
const MOVING_FILES_BUCKET = 'moving-service-uploads';

function cleanText(value, maxLength) {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export default async function handler(req, res) {
  if (req.method !== 'POST' && req.method !== 'GET' && req.method !== 'PATCH') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  if (req.method !== 'POST') {
    const admin = await requireAdminUser(req, res);
    if (!admin) return;
  }

  try {
    const db = getDbClient();

    if (req.method === 'POST') {
      const payload = req.body || {};
      const request = {
        customer_name: cleanText(payload.customer_name, 120),
        phone: cleanText(payload.phone, 30),
        email: cleanText(payload.email, 254).toLowerCase() || null,
        pickup_address: cleanText(payload.pickup_address, 500),
        destination_address: cleanText(payload.destination_address, 500),
        additional_pickup: cleanText(payload.additional_pickup, 500) || null,
        moving_date: payload.moving_date,
        property_type: cleanText(payload.property_type, 80),
        bedrooms: cleanText(payload.bedrooms, 40),
        floor_level: cleanText(payload.floor_level, 80),
        access: cleanText(payload.access, 80),
        inventory: cleanText(payload.inventory, 5000),
        packing_assistance: cleanText(payload.packing_assistance, 100),
        service_required: cleanText(payload.service_required, 100),
        attachments: Array.isArray(payload.attachments)
          ? payload.attachments.slice(0, 8).map((file) => ({
              name: cleanText(file?.name, 255),
              path: cleanText(file?.path, 100),
              content_type: cleanText(file?.content_type, 100),
              size: Number(file?.size),
            }))
          : [],
        status: 'new_request',
      };

      const requiredFields = [
        'customer_name', 'phone', 'pickup_address', 'destination_address', 'property_type',
        'bedrooms', 'floor_level', 'access', 'inventory', 'packing_assistance', 'service_required',
      ];
      if (requiredFields.some((field) => !request[field]) || !isDateOnly(request.moving_date)) {
        return res.status(400).json({ success: false, error: 'Please provide all required moving details.' });
      }
      if (!/^[\d\s+().-]{7,30}$/.test(request.phone)) {
        return res.status(400).json({ success: false, error: 'Please provide a valid telephone number.' });
      }
      if (request.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(request.email)) {
        return res.status(400).json({ success: false, error: 'Please provide a valid email address.' });
      }
      const attachmentPathPattern = /^[0-9a-f-]{36}\/[0-9a-f-]{36}$/i;
      if (request.attachments.some((file) => (
        !file.name || !attachmentPathPattern.test(file.path) ||
        !Number.isInteger(file.size) || file.size <= 0 || file.size > 20 * 1024 * 1024
      ))) {
        return res.status(400).json({ success: false, error: 'One or more uploaded files are invalid.' });
      }

      const { data, error } = await db
        .from('moving_service_requests')
        .insert({
          ...request,
          photo_names: request.attachments.map((file) => file.name),
        })
        .select('id')
        .single();
      if (error) throw error;
      return res.status(201).json({ success: true, id: data.id });
    }

    if (req.method === 'GET') {
      if (req.query.summary === 'true') {
        const { data, error } = await db
          .from('moving_service_requests')
          .select('status')
          .order('created_at', { ascending: false });
        if (error) throw error;
        return res.status(200).json({ success: true, requests: data || [] });
      }

      const { data, error } = await db
        .from('moving_service_requests')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      const requests = await Promise.all((data || []).map(async (request) => ({
        ...request,
        attachments: await Promise.all((request.attachments || []).map(async (file) => {
          const { data: signedFile, error: signedFileError } = await db.storage
            .from(MOVING_FILES_BUCKET)
            .createSignedUrl(file.path, 3600);
          return { ...file, url: signedFileError ? null : signedFile?.signedUrl || null };
        })),
      })));
      return res.status(200).json({ success: true, requests });
    }

    const { id, status, quotation_amount: quotationAmount, admin_notes: adminNotes } = req.body || {};
    if (typeof id !== 'string' || !id) {
      return res.status(400).json({ success: false, error: 'Request ID is required.' });
    }
    if (!JOB_STATUSES.has(status)) {
      return res.status(400).json({ success: false, error: 'Choose a valid job status.' });
    }

    let parsedQuotation = null;
    if (quotationAmount !== '' && quotationAmount !== null && quotationAmount !== undefined) {
      parsedQuotation = Number(quotationAmount);
      if (!Number.isFinite(parsedQuotation) || parsedQuotation < 0) {
        return res.status(400).json({ success: false, error: 'Quotation must be a non-negative amount.' });
      }
    }

    const { data, error } = await db
      .from('moving_service_requests')
      .update({
        status,
        quotation_amount: parsedQuotation,
        admin_notes: cleanText(adminNotes, 5000) || null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return res.status(200).json({ success: true, request: data });
  } catch (error) {
    console.error('Moving service requests API error:', error);
    return res.status(500).json({ success: false, error: 'Moving requests are temporarily unavailable.' });
  }
}