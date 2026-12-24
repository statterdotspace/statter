import { registerAs } from '@nestjs/config';

// postgres://user:password@host:5432/db; TLS through the URL (?sslmode=verify-full), as `pg` reads it.
export default registerAs('database', () => ({
  url: process.env['DATABASE_URL'],
}));
