#!/bin/bash
set -e

cd -- "$( dirname -- "${BASH_SOURCE[0]}" )/.."

npm run typecheck
npm run build

npx wrangler d1 migrations apply moonmoon --remote
npx wrangler pages deploy --project-name moonmoon --branch main
