import { readFile } from 'node:fs/promises'

const readJson = async (name) => JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url), 'utf8'))
const [structures, combos, staff] = await Promise.all(['structures', 'combos', 'staff'].map(readJson))
const errors = []
const assert = (condition, message) => { if (!condition) errors.push(message) }
const unique = (items) => new Set(items).size === items.length
const aliases = { shoestore: 'shoestoreshop', optometrist: 'optomestrist', obsrvtndck: 'observationdock', octopusfritterstall: 'octopusfritter' }
const normalise = (value) => {
  const key = value.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/s$/, '')
  return aliases[key] ?? key
}

assert(structures.length >= 140, `Expected at least 140 structures, found ${structures.length}`)
assert(combos.length >= 40, `Expected at least 40 combos, found ${combos.length}`)
assert(staff.length >= 100, `Expected at least 100 staff, found ${staff.length}`)
assert(unique(structures.map(({ id }) => id)), 'Structure IDs are not unique')
assert(unique(combos.map(({ id }) => id)), 'Combo IDs are not unique')
assert(unique(staff.map(({ id }) => id)), 'Staff IDs are not unique')

const structureNames = new Set(structures.map(({ name }) => normalise(name)))
for (const combo of combos) {
  assert(combo.buildings.length === 3, `${combo.name} does not contain exactly three buildings`)
  for (const building of combo.buildings) assert(structureNames.has(normalise(building)), `${combo.name} references unknown structure: ${building}`)
}
for (const structure of structures) assert(Boolean(structure.id && structure.name && structure.type), `Structure is missing a required field: ${JSON.stringify(structure)}`)
for (const member of staff) assert(Boolean(member.id && member.name && Number.isFinite(member.number)), `Staff entry is missing a required field: ${JSON.stringify(member)}`)

if (errors.length) {
  console.error(`Data validation failed with ${errors.length} error(s):\n- ${errors.join('\n- ')}`)
  process.exit(1)
}
console.log(`Validated ${structures.length} structures, ${combos.length} combos, ${staff.length} staff, and every combo reference.`)
