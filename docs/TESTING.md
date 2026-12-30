# Testing

How the tests in this repository work, how to run them and how to read what they say. The first issue,
01-10 shows the commands once; this page is the reference you come back to.

## What the tests are for

The tests tell you whether an issue is solved. Each issue has tests that fail until your code does what the
issue asks for, and pass when it does. A failing test (marked ✖) in the start state is on purpose, not a sign that something
is broken.

Most are **unit tests**: small programs that call a piece of your code and check the result. From week 4 the
server also has **contract tests**, which start your server and call it over HTTP (see below). Both run with
Node's built-in test runner (`node:test`), so there is nothing extra to install.

## Where they live

| Folder                   | Tests                                                                       |
| ------------------------ | --------------------------------------------------------------------------- |
| `server/test/`           | The server: rules, simulation, routes, configuration                        |
| `server/contract-tests/` | The server over HTTP: does it answer as `server/contract/openapi.yaml` says |
| `client/test/`           | The client: plain functions, and components and views in a fake browser     |

Every test file for an issue is named `NN-SS-<name>.test.js`, and every test in it has the issue number in
its name, for example `[01-40] fetch GET`. The number is how `npm test` filters and how `npm run progress`
groups.

Client tests that need a page use **happy-dom**, a fake browser written in JavaScript. It gives the test a
`document`, elements, events and `fetch`, so a component can be created, clicked and inspected without a real
browser. The test replaces `fetch` with prepared answers (see `client/test/dom.js`), so client tests never
need the server. happy-dom is not a real browser: it does not do layout or CSS, so it cannot tell you if
something looks right or is the right size. Check that by looking at the page.

## Contract tests

The contract tests (from issue 04-10) check your server from the outside, the way the client and the grader see it:
they send requests and compare the answers, status codes and error codes with the contract. `npm test` runs them
together with the unit tests, with the same filters, so `npm test -- 04-20` runs both kinds for that issue.

For them, the test script starts its own copy of your server:

- with `TEST_MODE=1`, which turns on the test hooks (`/__reset`, `/__time`, `/__weather`) so each test starts from a
  known state;
- on its own port (3077) and with its own database, `cryptid_contract_tests`, which the tests wipe. Your development
  server and its data are not touched, and it does not have to be running;
- and stops it when the tests are done.

MongoDB must be running (`npm run db`), as it must for the unit tests that use the database. The copy's own log is
hidden, since an issue you have not done yet answers with errors that would fill the output; add `--verbose` to see
it. `npm run test:contract -- 04` in `server/` runs only the contract tests.

## Running them

```bash
npm test                # all tests for the server and the client
npm test -- 01-40       # one issue
npm test -- 01          # one week
npm test -- --verbose   # everything the test runner prints
npm run progress        # one line per issue
npm run progress -- 01  # the issues of one week, with one line per test
```

The `--` separates npm's own options from what you pass on to the script. A filter can match tests in only
the server, only the client or both; the part with no match stays quiet.

`npm test` is for the details of what you are working on now. `npm run progress` is the overview: it runs the
same tests and turns them into one line per issue. An issue is **done** when all its tests pass, **failing**
when some do not, and **manual** when it has no tests (a reading issue, for example). It exits with an error
as long as a required issue with tests is not done, which is how your grader sees the same list.

## Reading the output

```
client
  [01-40] fetch GET
    ✖ habitats: list() fetches /api/habitats ... - Not implemented yet [01-40]: fetch GET /habitats
    ✔ creatures: list() rejects when the server answers with an error status
  1 of 2 passed, 1 failed (npm test -- --verbose shows the details)
```

- `✔` passed, `✖` failed. A failing line ends with the first line of its error.
- **`Not implemented yet [01-40]: ...`** is the stub in the start code telling you where the issue's work
  goes. Open the file and write the code.
- **`got 0, expected 400`** is a check that compared two values: what your code gave and what the test
  expected.
- **`The input did not match the regular expression ...`** means a text did not contain what the test looks
  for, for example an error message that should mention the status.
- **`file is missing`**: the test needs a file that the issue asks you to create.

When one line is not enough, run the same filter with `--verbose`. You then get the test runner's full output,
including a stack trace that shows which line in the test failed and the path your code took to get there.
Read the test file too: tests are short and show exactly what is expected.

## Red, green and the pipeline

- At the start, tests for issues you have not done fail (✖), and the terminal may not show them in red. Each finished issue turns its tests into ✔.
- When your tests pass, run `npm run check` as well (code style, see issue 01-10 step 6).
- A push to GitLab runs the code check only. The tests run on GitLab in the `submission` job, when you open a
  merge request into `lnu/submit/a1`, `a2` or `a3`. It runs `npm run progress` for the weeks of that
  submission and fails while a required issue there is not done. Red tests for issues you have not done
  yet are fine until then.

## Writing your own tests

You will write your own tests in later issues. Copy the style of an existing test file: `describe` and `it`
from `node:test`, `assert` from `node:assert/strict`, a name that says what the code should do, and one thing
checked per test. Put the issue number in square brackets in the name of your suite if it belongs to an issue.
