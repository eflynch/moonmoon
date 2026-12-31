import { error, type Handler } from '../../server/env';

// Unlike /api, nothing under /open asks for a sign-in: anyone on the internet
// can read it. Only return what a housemate has chosen to make public.
export const onRequest: Handler = async (ctx) => {
  try {
    return await ctx.next();
  } catch (e) {
    console.error(e);
    return error(500, 'Something went wrong');
  }
};
