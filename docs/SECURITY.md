# Security in the server

Which security choices the server makes, why, and what it leaves out. The choices are spread over many routes, and this
guide puts them side by side. It is easiest to read when you have written most of the code it talks about.

None of it is advanced. Most of it is about **what the server tells a stranger**, and about **what is stored and where**.

---

## 1. Error messages: say enough, not more

An error message has two readers. The user (and your client) needs to know what to do next. An attacker reads the same
message to learn about the server. The server answers each error with a status and a short `error.code`, and tries to give
the first reader what they need without helping the second.

**`401` before `404`.** A request to a path that is not public, from someone who is not logged in, gets `401`, also when
the path does not exist. `requireAuth` sits in the middle of the chain of middleware, before every protected route
and before the handler that answers `404`, so a stranger cannot find out which paths exist. The contract says the same:
`401` comes before `404`.

**`404`, not `403`, for something that is not yours.** Ask for creature 7 when creature 7 belongs to another reserve,
and you get `404` `There is no such creature.`, the same answer as for a creature that does not exist. A `403 Forbidden`
would tell you that creature 7 exists and belongs to someone. The route never has to choose: it looks for the creature
with `{ id, reserveId: req.user.id }`, so someone else's creature is simply not found. The habitats work the same way.

**The same message for a wrong username and a wrong password.** The login answers `401` `Wrong username or
password.` in both cases. If it said `No such user`, anyone could try names until they found the ones that exist, and
then guess passwords for those only.

**The same time, too.** A message can be the same while the time is not. `bcrypt.compare` takes about a tenth of a
second, and a server that skips it when the user does not exist answers a wrong username much faster than a wrong
password. That difference can be measured from outside. So the login compares against `DUMMY_HASH`, a hash of a password
nobody has, when there is no user, and both cases take as long.

**A `500` says nothing.** An error the server did not expect is logged in full, with the stack trace, and the client
gets `500` `internal_error` `Something went wrong.` from `errorHandler`. A stack trace
in the answer would show file names, library versions and sometimes data. The log is for you, the answer is for anyone.
For the same reason the server turns off the `X-Powered-By: Express` header.

## 2. A tension: the taken username

The login hides which usernames exist. The registration does not: `POST /auth/register` with a taken name
answers `409` `username_taken`. Anyone can use it to test names.

This is a choice, and a common one. A user who picks a name has to be told that it is taken, or they cannot register at
all. Sites that care more hide it in other ways: they register with an e-mail address and always answer "check your
inbox", and the mail says either "welcome" or "you already have an account". That needs e-mail, which this server does
not have. With the `409`, the protection of the login is weaker than it looks, and it is good to know that.

## 3. Passwords

**Only a hash is stored.** `createUser` stores `passwordHash`, made with `bcrypt.hash(password,
10)`, never the password. If someone steals the database, they have to guess each password and hash every guess.

**The cost.** The `10` is bcrypt's cost: each step up doubles the time of one hash, for the server and for the one who
guesses. 10 takes about a tenth of a second on a laptop, which a login can afford and a guess at millions of passwords
cannot. The seed uses 4, for speed in the tests, since `owner` has a known password anyway. bcrypt also adds a random
**salt** to each hash, so two users with the same password get different hashes; look at two of them in `mongosh`.

**The hash never leaves the server.** `createUser` returns the user without the hash, and the routes answer with
`userView`, which picks `id`, `username` and `reserveName`. A route that answered with the whole document from the
database would send the hash to the client. Picking the fields to send, instead of removing the ones not to send,
means that a field added to the document later stays inside.

## 4. The session

**A JWT in a cookie.** After the login the server sets the cookie `session` with a signed token (`setSession`). The token holds the user's `id` and is signed with `JWT_SECRET`: the client can read it,
but not change it without the signature breaking. `requireAuth` checks the signature, the expiry (one day) and that the
user still exists.

**`httpOnly`.** JavaScript in the page cannot read the cookie; only the browser sends it. If someone gets a script into
your page (cross-site scripting, XSS), that script can still make requests while the page is open, but it cannot steal the
token and use it elsewhere. A token in `localStorage`, which many tutorials use, can be read by any script on the page.

**`SameSite=Lax`.** The browser does not send the cookie along when another site makes a `POST` to your server, only when
the user is on your site or follows a link to it. This is the main protection against cross-site request forgery (CSRF),
where a page somewhere else makes the user's browser do things on your server. It works together with the rule that a
`GET` never changes anything.

**`Secure`.** With `secure: req.secure` the cookie is only sent over HTTPS once the server knows it is behind HTTPS.
Locally it runs over plain HTTP, and the cookie has to work there too.

**Logging out everyone.** A JWT is valid until it expires; the server keeps no list of sessions. In `TEST_MODE`, `/__reset`
empties the database and the ids start over, so an old token for user 2 could suddenly mean a new user 2. The token
therefore carries a generation (`g`), and `/__reset` counts it up, which makes every earlier token invalid.
A real system that needs to log out one user needs more than this, such as a short expiry plus a list of revoked tokens.

## 5. The database

**Let the database say no.** A unique index on `users.username` makes the second insert of a name fail with
`11000`. A check with `findUser` first, then `insertOne`, has a gap where two requests can both be told "free".
Rules that must always hold belong where nothing can slip in between.

**Filter on the owner.** Every query for a reserve, habitat or creature includes `req.user.id`: `{ userId: req.user.id }`
or `{ reserveId: req.user.id }`. The id comes from the token, never from the URL or the body, so a user cannot ask for
someone else's data by changing a number. Forgetting that filter in one route is the most common hole of this kind
(OWASP calls it broken access control, and puts it first on its list).

**No query from the body.** The server builds each filter itself from checked values (`parseId`, `parseBody`), and never
passes an object from the request on to `findOne`. A body like `{ "username": { "$ne": "" } }` would otherwise match the
first user in the collection (NoSQL injection). `parseBody` refuses it already, since `username` must be a string.

## 6. Running it

**Test hooks are refused in production.** `TEST_MODE=1` opens `/__reset`, `/__time` and `/__weather`, which can wipe the
database and move the clock. the server refuses to start with `TEST_MODE=1` (or `MOCK_MODE=1`) and `NODE_ENV=production`,
so a wrong `.env` stops the server instead of opening it.

**Secrets live in `.env`.** `JWT_SECRET` signs every token: whoever knows it can make a token for any user. In development
it falls back to `dev-secret-change-me`, and the server refuses to start in production without one. `.env` is in
`.gitignore`, and `.env.example` shows the names without real values. A secret that was ever pushed should be changed,
since the history keeps it.

**HTTPS.** In production the server runs behind a proxy, such as Caddy, that adds HTTPS. Without it, the password at login and the cookie
afterwards go over the network in plain text.

## 7. What the server does not do

The server is good enough to learn from, and not for the open internet. Things a real service would add:

- **Rate limiting.** Nothing stops a script from trying a thousand passwords a minute. A limit per IP address and per
  username on `POST /auth/login` is the usual answer (for example `express-rate-limit`).
- **Account lockout or delays** after failed logins, which needs care so that an attacker cannot lock out others.
- **Password rules** beyond 4–100 characters, such as checking against lists of leaked passwords.
- **CSRF tokens.** `SameSite=Lax` covers modern browsers; older ones, or a `GET` that changes something, need more.
- **Security headers** such as `Content-Security-Policy`, often set with `helmet`.
- **Transactions**, so that the registration never leaves a user without a reserve if the second write fails.

Further reading:

- [OWASP Top Ten](https://owasp.org/www-project-top-ten/), the most common holes in web applications.
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html),
  including error messages and timing.
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
- [MDN: Using HTTP cookies](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies), on `HttpOnly`, `Secure`
  and `SameSite`.
