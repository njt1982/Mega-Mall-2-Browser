import { load } from 'cheerio'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const API = 'https://kairosoft.fandom.com/api.php'
const pages = {
  structures: 'Structures (Mega Mall Story 2)',
  combos: 'Combos (Mega Mall Story 2)',
  staff: 'Staff (Mega Mall Story 2)',
}
const outputDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/data')
const clean = (value = '') => value.replace(/\[[^\]]*]/g, '').replace(/\s+/g, ' ').trim()
const withoutSize = (value = '') => clean(value).replace(/\s*\(\s*\d+\s*sq\.\s*\)\s*/gi, '').trim()
const nullable = (value) => value && value !== '∅' && !/^-+$/.test(value) ? value : null
const numberValue = (value) => { const match = clean(value).match(/\d+/); return match ? Number(match[0]) : null }
const id = (value) => clean(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const floors = (value) => clean(value).split(/,|\bor\b/).map(clean).filter((floor) => floor && floor !== 'None' && floor !== '-')

async function getPage(title) {
  const url = new URL(API)
  url.search = new URLSearchParams({ action: 'parse', page: title, prop: 'text', format: 'json', origin: '*' })
  const response = await fetch(url, { headers: { 'User-Agent': 'MegaMallManual/0.1 (personal CC-BY-SA data browser)' } })
  if (!response.ok) throw new Error(`Could not fetch ${title}: ${response.status}`)
  const body = await response.json()
  return load(body.parse.text['*'])
}

function rows($, table) {
  return $(table).find('tr').toArray().map((row) => $(row).find('td').toArray().map((cell) => clean($(cell).text()))).filter((cells) => cells.length)
}

function parseStructures($) {
  const tables = $('table.wikitable').toArray()
  const table = tables.find((candidate) => $(candidate).text().includes('Plan Price') && $(candidate).text().includes('Floor Compatibility'))
  if (!table) throw new Error('Structures table not found; the wiki layout may have changed.')
  return rows($, table).filter((cells) => cells.length >= 12).map((cells) => {
    const [image, name, type, planPrice, cost, price, maintenance, stock, quality, size, reputation, floorText, ...tail] = cells
    void image
    const prose = tail.filter((value) => value && value !== 'Yes')
    return { id: id(name), name, type, planPrice: numberValue(planPrice), cost: nullable(cost), price: nullable(price), maintenance: nullable(maintenance), stock: numberValue(stock), quality: nullable(quality), size: nullable(size), reputation: nullable(reputation), floors: floors(floorText), unlock: nullable(prose.at(-2)), notes: nullable(prose.at(-1)) }
  }).filter((item) => item.name)
}

function parseCombos($) {
  const table = $('table.wikitable').toArray().find((candidate) => $(candidate).text().includes('Ideal Floors') && $(candidate).text().includes('Buildings'))
  if (!table) throw new Error('Combos table not found; the wiki layout may have changed.')
  return rows($, table).filter((cells) => cells.length >= 6).map((cells) => {
    const offset = /^\d+$/.test(cells[0]) ? 1 : 0
    const name = cells[offset]
    const cleanName = withoutSize(name)
    const buildings = cells.slice(offset + 1, offset + 4).map(withoutSize)
    return { id: id(`${cleanName}-${buildings.join('-')}`), name: cleanName, buildings, bonuses: cells[offset + 4], idealFloors: floors(cells[offset + 5]) }
  }).filter((item) => item.name && item.buildings.length === 3)
}

function parseStaff($) {
  const table = $('table.wikitable').toArray().find((candidate) => $(candidate).text().includes('Staff Name') && $(candidate).text().includes('Specialty'))
  if (!table) throw new Error('Staff table not found; the wiki layout may have changed.')
  return rows($, table).filter((cells) => cells.length >= 9).map((cells) => {
    const [number, name, attention, service, skillOne, skillTwo, skillThree, salary, contract, specialty] = cells
    return {
      id: id(name),
      number: Number(number),
      name,
      attention: numberValue(attention),
      service: numberValue(service),
      skills: [skillOne, skillTwo, skillThree].map(nullable).filter(Boolean),
      salary: nullable(salary),
      contract: nullable(contract),
      specialty: nullable(specialty),
    }
  }).filter((item) => item.name && Number.isFinite(item.number))
}

await mkdir(outputDirectory, { recursive: true })
const [structuresPage, combosPage, staffPage] = await Promise.all([getPage(pages.structures), getPage(pages.combos), getPage(pages.staff)])
const structures = parseStructures(structuresPage)
const combos = parseCombos(combosPage)
const staff = parseStaff(staffPage)
await Promise.all([
  writeFile(path.join(outputDirectory, 'structures.json'), `${JSON.stringify(structures, null, 2)}\n`),
  writeFile(path.join(outputDirectory, 'combos.json'), `${JSON.stringify(combos, null, 2)}\n`),
  writeFile(path.join(outputDirectory, 'staff.json'), `${JSON.stringify(staff, null, 2)}\n`),
])
console.log(`Imported ${structures.length} structures, ${combos.length} combos, and ${staff.length} staff.`)
