import { GUEST_ACTIONS, type GuestAction } from '../../../src/shared/guests';
import { normalizeEmail } from '../../../src/shared/housemates';
import { error, json, type Handler } from '../../../server/env';
import { findGuest, listGuests, setGuestRemoved, syncGuestGroup } from '../../../server/guests';
import { unpublishSpace } from '../../../server/spaces';

/** Removes, restores or unpublishes a guest. Expects { action }. */
export const onRequestPut: Handler = async ({ env, params, request, data }) => {
  let email: string;
  try {
    email = normalizeEmail(decodeURIComponent(String(params.email)));
  } catch {
    return error(400, 'Invalid email address');
  }
  const input = (await request.json().catch(() => null)) as { action?: unknown } | null;
  const action = input?.action as GuestAction;
  if (!GUEST_ACTIONS.includes(action)) return error(400, 'Unknown action');
  // Otherwise this could unpublish a housemate's space.
  if (!(await findGuest(env.DB, email))) return error(404, 'They aren’t a guest');

  if (action !== 'unpublish') await setGuestRemoved(env.DB, email, action === 'remove');
  // Once removed, they can't sign in to take their page down.
  if (action !== 'restore') await unpublishSpace(env.DB, email);
  console.log(`${data.email} did ${action} to guest ${email}`);
  if (action === 'restore') {
    await syncGuestGroup(env); // if this fails they can't sign in, so the admin should know
  } else if (action === 'remove') {
    // The guests table already keeps them out, so they're removed even if this fails.
    await syncGuestGroup(env).catch((e) => console.error('Could not update the Guests group', e));
  }
  return json(await listGuests(env.DB));
};
