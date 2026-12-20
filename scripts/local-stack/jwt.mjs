// Prints a legacy-style HS256 JWT (anon / service_role) signed with the local secret.
import { createHmac } from 'node:crypto';
const [role] = process.argv.slice(2);
const secret = process.env.LOCAL_JWT_SECRET;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const h = b64({ alg: 'HS256', typ: 'JWT' });
const p = b64({ iss: 'dream-woods-local', role, iat: 1700000000, exp: 4102444800 });
const s = createHmac('sha256', secret).update(`${h}.${p}`).digest('base64url');
process.stdout.write(`${h}.${p}.${s}`);
