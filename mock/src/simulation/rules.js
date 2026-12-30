// Extra rules for the simulation. The contract's rule (rateFor in hunger.js) is
// the default and always runs first; each rule here may then change the hunger rate (per hour) of one
// creature. With no rules the list is empty and nothing changes, so the contract tests stay green.
//
// A rule is a function (rate, { creature, species, weather, now }) => new rate.
export const rules = []

export function applyRules(rate, context) {
  return rules.reduce((current, rule) => rule(current, context), rate)
}
