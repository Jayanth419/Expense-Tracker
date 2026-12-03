import { supabase } from "../supabaseClient";

/**
 * Look up a registered user's UUID by their email via the public profiles table.
 * Returns null if no match found.
 */
async function findUserIdByEmail(email) {
  if (!email) return null;

  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();

  if (error) {
    console.warn("Profile lookup failed:", error.message);
    return null;
  }

  return data?.id || null;
}

/**
 * Fetch all contacts owned by the user
 */
export async function fetchContacts(userId) {
  if (!userId) return [];
  const { data, error } = await supabase
    .from("contacts")
    .select("*")
    .eq("owner_id", userId)
    .order("name", { ascending: true });

  if (error) {
    console.error("Error fetching contacts:", error);
    throw error;
  }
  return data || [];
}

/**
 * Add a new contact.
 * If the contact has an email that matches a registered user,
 * user_id is automatically set so splits and balances merge correctly.
 */
export async function createContact({
  owner_id,
  name,
  email = null,
  phone = null,
  avatar_url = null,
  user_id = null,
}) {
  // Auto-link: resolve user_id from email if not explicitly provided
  const resolvedUserId = user_id || (await findUserIdByEmail(email));

  const { data, error } = await supabase
    .from("contacts")
    .insert([
      {
        owner_id,
        name: name.trim(),
        email: email?.trim().toLowerCase() || null,
        phone: phone?.trim() || null,
        avatar_url: avatar_url || null,
        user_id: resolvedUserId,
      },
    ])
    .select()
    .single();

  if (error) {
    console.error("Error creating contact:", error);
    throw error;
  }
  return data;
}

/**
 * Update an existing contact.
 * Re-resolves user_id from the new email if the email changed.
 */
export async function updateContact(contactId, updates) {
  const resolvedUserId =
    updates.user_id !== undefined
      ? updates.user_id
      : await findUserIdByEmail(updates.email);

  const { data, error } = await supabase
    .from("contacts")
    .update({
      name: updates.name?.trim(),
      email: updates.email?.trim().toLowerCase() || null,
      phone: updates.phone?.trim() || null,
      avatar_url: updates.avatar_url || null,
      user_id: resolvedUserId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", contactId)
    .select()
    .single();

  if (error) {
    console.error("Error updating contact:", error);
    throw error;
  }
  return data;
}

/**
 * Delete a contact
 */
export async function deleteContact(contactId) {
  const { error } = await supabase
    .from("contacts")
    .delete()
    .eq("id", contactId);

  if (error) {
    console.error("Error deleting contact:", error);
    throw error;
  }
  return true;
}
