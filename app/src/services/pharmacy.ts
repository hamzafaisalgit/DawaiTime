import { supabase } from '@/lib/supabase';
import type { DocType, Pharmacy, PharmacyDocument } from '@/types/models';

import { toGeographyPoint, type Coordinates } from './location';
import { compressImage, uploadJpeg } from './storage';

export const DOCUMENT_TYPES: readonly { type: DocType; label: string }[] = [
  { type: 'license', label: 'Drug sale license' },
  { type: 'registration', label: 'Registration certificate' },
  { type: 'cnic_front', label: 'CNIC front' },
  { type: 'cnic_back', label: 'CNIC back' },
];

export interface PharmacyDetails {
  name: string;
  pharmacistName: string;
  address: string;
  ntn: string;
  coords: Coordinates | null;
}

export async function fetchMyPharmacy(ownerId: string): Promise<Pharmacy | null> {
  const { data, error } = await supabase
    .from('pharmacies')
    .select('*')
    .eq('owner_id', ownerId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveDetails(
  ownerId: string,
  existing: Pharmacy | null,
  details: PharmacyDetails,
): Promise<Pharmacy> {
  const fields = {
    name: details.name.trim(),
    pharmacist_name: details.pharmacistName.trim(),
    address: details.address.trim(),
    ntn: details.ntn.trim() || null,
    ...(details.coords ? { location: toGeographyPoint(details.coords) } : {}),
  };

  const query = existing
    ? supabase.from('pharmacies').update(fields).eq('id', existing.id)
    : supabase.from('pharmacies').insert({ ...fields, owner_id: ownerId });
  const { data, error } = await query.select('*').single();
  if (error) throw error;
  return data;
}

export async function listDocuments(pharmacyId: string): Promise<PharmacyDocument[]> {
  const { data, error } = await supabase
    .from('pharmacy_documents')
    .select('*')
    .eq('pharmacy_id', pharmacyId);
  if (error) throw error;
  return data;
}

export async function uploadDocument(pharmacyId: string, type: DocType, localUri: string) {
  const image = await compressImage(localUri);
  const path = await uploadJpeg('pharmacy-docs', `${pharmacyId}/${type}.jpg`, image.base64);
  const { error } = await supabase
    .from('pharmacy_documents')
    .upsert(
      { pharmacy_id: pharmacyId, type, file_path: path, uploaded_at: new Date().toISOString() },
      { onConflict: 'pharmacy_id,type' },
    );
  if (error) throw error;
}

export async function submitPharmacy(): Promise<Pharmacy> {
  const { data, error } = await supabase.rpc('submit_pharmacy');
  if (error) throw error;
  return data;
}

export async function resubmitPharmacy(): Promise<Pharmacy> {
  const { data, error } = await supabase.rpc('resubmit_pharmacy');
  if (error) throw error;
  return data;
}

export async function setAcceptingRequests(pharmacyId: string, accepting: boolean) {
  const { data, error } = await supabase
    .from('pharmacies')
    .update({ accepting_requests: accepting })
    .eq('id', pharmacyId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

// All an approved pharmacy may change about itself (besides pausing requests).
export async function updateLocation(
  pharmacyId: string,
  address: string,
  coords: Coordinates | null,
): Promise<Pharmacy> {
  const { data, error } = await supabase
    .from('pharmacies')
    .update({
      address: address.trim(),
      ...(coords ? { location: toGeographyPoint(coords) } : {}),
    })
    .eq('id', pharmacyId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}
