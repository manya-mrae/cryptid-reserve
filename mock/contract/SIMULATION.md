# Simulation rules

Normative, part of the contract. The mock, the reference server and the student's server must give the same
numbers. Species and habitat data are in `catalog.json`; the `/__time` and `/__weather` helpers in
`test-support.yaml`.

## Clock

`now` is the simulation clock: real time normally, frozen and moved only by `/__time` in `TEST_MODE`.
All rules below count **whole minutes** of simulated time. A partial minute counts when it is complete.

## Hunger

- A new creature starts with exact hunger **50**, and its clock starts at the adoption time.
- Each whole minute adds `rate / 60` to the exact hunger, where `rate` (per hour) is:
  - **3** when the species' preference is _met_ (below),
  - **5** otherwise.
- **Store the exact hunger as an integer in sixtieths** (`hunger60 = hunger * 60`); each whole minute then adds
  `rate` (3 or 5) to it. This avoids floating-point errors such as 54.999… instead of 55. The reported hunger is
  `floor(hunger60 / 60)`.
- A creature stores `hunger60` and `updatedAt`. When brought up to date, count `m = floor((now - updatedAt) / 60 s)`
  whole minutes, add `m * rate`, and set `updatedAt = updatedAt + m minutes` (**not** `now`). Setting `updatedAt = now`
  throws away the partial minute, so a client that reads every 30 seconds would never see hunger grow.
- The exact hunger is capped at 100. The reported `hunger` is the exact value **rounded down** (0 to 100).
- The weather used for the rate is the weather at the moment the creature is brought up to date (when it is read
  or changed), applied to every whole minute since it was last brought up to date. Tests that check numbers
  therefore fix the weather first (`/__weather`).
- Feeding subtracts 30 from the exact hunger (not below 0). `not_hungry` is decided on the reported hunger (0).
- Moving or renaming a creature does not change hunger.

## Weather used

In weeks 4-5 the weather is fixed (`clear`, 15 °C, 2 m/s), so `warmth` is met and the others are not. From week 6
the weather comes from SMHI. If the source fails, the simulation uses the **last known weather** (never an error):
`GET /weather` answers `503`, but `GET /creatures` never does.

## Preferences (`likes`)

| likes    | met when                     |
| -------- | ---------------------------- |
| `rain`   | condition is `rain`          |
| `mist`   | condition is `mist`          |
| `warmth` | temperature is 15 °C or more |
| `cold`   | temperature is 0 °C or less  |

## Mood

`content` below 40, `calm` from 40 to 69, `restless` from 70 (on the reported hunger).

## Strength and age

Two more numbers on a creature, both derived and never set by a client.

**`strength`** (0-100) grows while the creature is well cared for. A simulated minute counts as _cared for_ when the
exact hunger at the **start** of that minute is below 70 (a creature that is `restless` or starving earns nothing).
The server keeps the number of cared-for minutes, `careMinutes`, which only grows (feeding does not reduce it), and

```
strength = min(100, floor(careMinutes / 60))        // one point per cared-for hour
```

When a span of `m` whole minutes is brought up to date from exact hunger `h` (in sixtieths, `h60`) at a rate of `rate`
sixtieths per minute, the cared-for minutes in the span are

```
cared = h60 < 4200 ? min(m, ceil((4200 - h60) / rate)) : 0
```

(The rate is the same for the whole span, see "Hunger".) `strength` is therefore reported exactly like `hunger`:
rounded down, and it changes only when the creature is read or fed.

**`ageDays`** = `floor((now - createdAt) / 24 h)`, where `createdAt` is the clock time of the adoption (`POST
/creatures`). It is not affected by the weather.

## Worked examples

Clock frozen at `2026-10-10T12:00:00Z`, weather fixed to `clear`, 15 °C, 2 m/s, one `lindorm` adopted at 12:00
(likes `warmth`: 15 °C or more, met, rate 3):

| after   | exact | hunger | mood     |
| ------- | ----- | ------ | -------- |
| 0 min   | 50.0  | 50     | calm     |
| 20 min  | 51.0  | 51     | calm     |
| 90 min  | 54.5  | 54     | calm     |
| 400 min | 70.0  | 70     | restless |

Same, but weather `rain`, 10 °C (warmth is not met, rate 5):

| after    | exact        | hunger |
| -------- | ------------ | ------ |
| 60 min   | 55.0         | 55     |
| 90 min   | 57.5         | 57     |
| 1200 min | 100 (capped) | 100    |

Feeding at exact 54.5 gives 24.5 (hunger 24, `content`). A `nacken` (likes `rain`) in the second table has rate 3,
so after 60 min it stands at 53.

Strength, same `lindorm` and clear 15 °C (rate 3, starts at exact 50 = 3000 sixtieths): hunger reaches 70 after 400
minutes, so `cared = min(m, ceil(1200 / 3)) = min(m, 400)`. After 600 min `careMinutes` is 400 and `strength` is 6
(`floor(400 / 60)`); after 5 days (7200 min) it is still 6, because a creature that has not been fed since stays
`restless`. With `rain` (rate 5) `cared = min(m, 240)`, so `strength` is 4. Feed at 400 min (hunger 70 to 40):
the next 600 minutes at rate 3 give `ceil((4200 - 2400) / 3) = 600` more cared minutes, so `careMinutes` is 1000 and
`strength` 16. `ageDays` is 0 until 1440 minutes after the adoption and 1 from then on.
