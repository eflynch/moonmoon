import { authenticate } from './access';
import { error, type Env } from './env';

/** Returns the email of whoever is signed in to the Access application with this AUD tag, or the error to send. */
export async function signedInEmail(request: Request, env: Env, aud: string | undefined): Promise<string | Response> {
  // Access doesn't guard the *.pages.dev address, so it can't stop a removed
  // person's old token there. Only serve the API on the real domain.
  if (!env.DEV_USER_EMAIL && new URL(request.url).hostname.endsWith('.pages.dev')) {
    return error(403, 'Use moonmoon.fyi');
  }
  try {
    return (await authenticate(request, env, aud)) ?? error(401, 'Not signed in');
  } catch (e) {
    console.error(e);
    return error(500, 'Server is not configured for Cloudflare Access');
  }
}
