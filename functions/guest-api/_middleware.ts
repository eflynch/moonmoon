import { error, type Handler } from '../../server/env';
import { findGuest, markSeen } from '../../server/guests';
import { signedInEmail } from '../../server/sign-in';

// Every /guest-api/* request must come from a signed-in guest. Guests aren't housemates: only return what's their own
// or public, and never anyone else's email.
export const onRequest: Handler = async (ctx) => {
  const email = await signedInEmail(ctx.request, ctx.env, ctx.env.ACCESS_GUEST_AUD);
  if (typeof email !== 'string') return email;
  ctx.data.email = email;
  try {
    // Checked on every request, so removing a guest works at once whatever Access thinks.
    const guest = await findGuest(ctx.env.DB, email);
    if (!guest || guest.removedAt) return error(403, 'You need an invite to use this');
    if (!guest.firstSeenAt) await markSeen(ctx.env.DB, email);
    return await ctx.next();
  } catch (e) {
    console.error(e);
    return error(500, 'Something went wrong');
  }
};
