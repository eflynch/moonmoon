import { error, type Handler } from '../../server/env';
import { findGuest } from '../../server/guests';
import { signedInEmail } from '../../server/sign-in';

// Every /api/* request must come from a signed-in housemate.
export const onRequest: Handler = async (ctx) => {
  const email = await signedInEmail(ctx.request, ctx.env, ctx.env.ACCESS_AUD);
  if (typeof email !== 'string') return email;
  ctx.data.email = email;
  try {
    // Access shouldn't let guests in here, but someone who moved out may still have an old sign-in.
    if (await findGuest(ctx.env.DB, email)) return error(403, 'Only housemates can use this');
    return await ctx.next();
  } catch (e) {
    console.error(e);
    return error(500, 'Something went wrong');
  }
};
