// The MongoDB a test uses: the server of MONGODB_URI (from the environment or .env), with a database of its own, so
// your own data is never touched. Without MONGODB_URI it is the MongoDB of `npm run db`, on 127.0.0.1:MONGO_PORT.
export function testDbUri(name) {
  const url = new URL(
    process.env.MONGODB_URI ?? `mongodb://127.0.0.1:${process.env.MONGO_PORT ?? '27017'}`
  )
  url.pathname = `/${name}`
  return url.href
}
