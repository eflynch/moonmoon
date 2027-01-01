import { normalizeUsername, usernameProblem } from '../src/shared/usernames';
import { error, type Env } from './env';
import { setUsername } from './usernames';

/** Gives someone the username their request asks for. Returns it, or the error to send. */
export async function changeUsername(env: Env, request: Request, email: string): Promise<string | Response> {
  const input = (await request.json().catch(() => null)) as { username?: unknown } | null;
  if (typeof input?.username !== 'string') return error(400, 'Expected a username');
  const username = normalizeUsername(input.username);
  const problem = usernameProblem(username);
  if (problem) return error(400, problem);
  if (!(await setUsername(env.DB, email, username))) {
    return error(400, `Someone already goes by “${username}”, or something too close to it`);
  }
  return username;
}
