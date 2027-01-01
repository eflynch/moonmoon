import { normalizeEmail, type RemoveHousemateResult } from '../../../src/shared/housemates';
import { error, json, type Handler } from '../../../server/env';
import { makeGuest, syncGuestGroup } from '../../../server/guests';
import { isAdmin, listHousemates, removeHousemate, signOut } from '../../../server/housemates';

// Takes someone out of the house, but lets them keep their space as a guest.
export const onRequestDelete: Handler = async ({ env, params, data }) => {
  let email: string;
  try {
    email = normalizeEmail(decodeURIComponent(String(params.email)));
  } catch {
    return error(400, 'Invalid email address');
  }
  // Keeps admins from locking themselves, or each other, out.
  if (isAdmin(env, email)) return error(400, 'Admins can’t be removed here');
  if (!(await listHousemates(env)).some((h) => h.email === email)) return error(404, 'They aren’t on the list');
  // First, as the house refuses guests from here on, whatever happens next.
  await makeGuest(env.DB, email);
  const housemates = await removeHousemate(env, email);
  let guestReady = true;
  try {
    await syncGuestGroup(env);
  } catch (e) {
    console.error('Could not update the Guests group', e);
    guestReady = false;
  }
  // The house refuses them already, so it's only tidier to end their sessions.
  await signOut(env, email);
  const result: RemoveHousemateResult = { housemates, guestReady };
  console.log(`${data.email} made housemate ${email} a guest`);
  return json(result);
};
