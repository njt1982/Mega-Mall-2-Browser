<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import structuresData from './data/structures.json'
import combosData from './data/combos.json'
import staffData from './data/staff.json'

type Structure = {
  id: string
  name: string
  type: string
  planPrice: number | null
  cost: string | null
  price: string | null
  maintenance: string | null
  stock: number | null
  quality: string | null
  size: string | null
  reputation: string | null
  floors: string[]
  unlock: string | null
  notes: string | null
}

type Combo = {
  id: string
  name: string
  buildings: string[]
  bonuses: string
  idealFloors: string[]
}

type FloorPlan = {
  id: string
  name: string
  floor: string
  structureIds: string[]
}

type Staff = {
  id: string
  number: number
  name: string
  attention: number | null
  service: number | null
  skills: string[]
  salary: string | null
  contract: string | null
  specialty: string | null
}

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const structures = structuresData as Structure[]
const combos = combosData as Combo[]
const staff = staffData as Staff[]
const activeTab = ref<'structures' | 'combos' | 'planner' | 'staff'>('structures')
const query = ref('')
const typeFilter = ref('All')
const selectedStructure = ref<Structure | null>(structures[0] ?? null)
const ownedIds = ref<string[]>(JSON.parse(localStorage.getItem('mall-manual-owned') ?? '[]'))
const comboFilter = ref<'all' | 'ready' | 'close'>('all')
const unlockFilter = ref<'all' | 'unlocked' | 'locked'>('all')
const plannerUnlockedOnly = ref(false)
const installPrompt = ref<InstallPromptEvent | null>(null)
const searchInput = ref<HTMLInputElement | null>(null)
const shareStatus = ref('')
const defaultPlan: FloorPlan = { id: crypto.randomUUID(), name: 'My first floor', floor: '1F', structureIds: [] }
const floorPlans = ref<FloorPlan[]>(JSON.parse(localStorage.getItem('mall-manual-plans') ?? 'null') ?? [defaultPlan])
const activePlanId = ref(localStorage.getItem('mall-manual-active-plan') ?? floorPlans.value[0].id)
const floorOptions = [...Array.from({ length: 8 }, (_, index) => `B${8 - index}F`), ...Array.from({ length: 20 }, (_, index) => `${index + 1}F`)]

const types = computed(() => ['All', ...new Set(structures.map((item) => item.type).filter(Boolean))])
const aliases: Record<string, string> = {
  shoestore: 'shoestoreshop',
  optometrist: 'optomestrist',
  obsrvtndck: 'observationdock',
  octopusfritterstall: 'octopusfritter',
}
const normalise = (value: string) => {
  const key = value.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/s$/, '')
  return aliases[key] ?? key
}
const ownedNames = computed(() => new Set(structures.filter((item) => ownedIds.value.includes(item.id)).map((item) => normalise(item.name))))
const comboProgress = (combo: Combo) => {
  const missing = combo.buildings.filter((building) => !ownedNames.value.has(normalise(building)))
  return { owned: combo.buildings.length - missing.length, missing }
}
const filteredStructures = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return structures.filter((item) =>
    (typeFilter.value === 'All' || item.type === typeFilter.value) &&
    (unlockFilter.value === 'all' || (unlockFilter.value === 'unlocked' ? ownedIds.value.includes(item.id) : !ownedIds.value.includes(item.id))) &&
    (!needle || `${item.name} ${item.type} ${item.floors.join(' ')}`.toLowerCase().includes(needle)),
  )
})
const filteredCombos = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return combos.filter((combo) => {
    const progress = comboProgress(combo)
    const matchesProgress = comboFilter.value === 'all' || (comboFilter.value === 'ready' && progress.owned === 3) || (comboFilter.value === 'close' && progress.owned === 2)
    return matchesProgress && (!needle || `${combo.name} ${combo.buildings.join(' ')} ${combo.bonuses}`.toLowerCase().includes(needle))
  })
})
const relatedCombos = computed(() => {
  if (!selectedStructure.value) return []
  const selected = normalise(selectedStructure.value.name)
  return combos.filter((combo) => combo.buildings.some((name) => normalise(name) === selected))
})
const activePlan = computed(() => floorPlans.value.find((plan) => plan.id === activePlanId.value) ?? floorPlans.value[0])
const plannedStructures = computed(() => activePlan.value.structureIds.map((structureId) => structures.find((item) => item.id === structureId)).filter((item): item is Structure => Boolean(item)))
const plannedNames = computed(() => new Set(plannedStructures.value.map((item) => normalise(item.name))))
const activatedCombos = computed(() => combos.filter((combo) => combo.buildings.every((building) => plannedNames.value.has(normalise(building)))))
const suggestedCombos = computed(() => combos.map((combo) => ({ combo, missing: combo.buildings.filter((building) => !plannedNames.value.has(normalise(building))) })).filter((item) => item.missing.length === 1))
const planCandidates = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return structures.filter((item) => !activePlan.value.structureIds.includes(item.id) && (!plannerUnlockedOnly.value || ownedIds.value.includes(item.id)) && (!needle || `${item.name} ${item.type}`.toLowerCase().includes(needle))).slice(0, 30)
})
const planTiles = computed(() => plannedStructures.value.reduce((total, item) => {
  const [width = 1, height = 1] = (item.size ?? '1x1').split('x').map(Number)
  return total + (Number.isFinite(width * height) ? width * height : 1)
}, 0))
const plannedTypes = computed(() => new Set(plannedStructures.value.map((item) => item.type)))
const staffTarget = (member: Staff) => {
  const specialty = member.specialty ?? ''
  if (/Food/i.test(specialty)) return 'Food'
  if (/Home/i.test(specialty)) return 'Home'
  if (/Facil/i.test(specialty)) return 'Facility'
  if (/Beaut/i.test(specialty)) return 'Beauty'
  if (/Elec/i.test(specialty)) return 'Electronic'
  if (/Enter/i.test(specialty)) return 'Entertainment'
  return null
}
const rankedStaff = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return staff.map((member) => {
    const target = staffTarget(member)
    const match = target ? plannedStructures.value.filter((item) => item.type === target).length : 0
    return { member, target, match, score: match * 1000 + (member.attention ?? 0) + (member.service ?? 0) }
  }).filter(({ member }) => !needle || `${member.name} ${member.skills.join(' ')} ${member.specialty}`.toLowerCase().includes(needle)).sort((a, b) => b.score - a.score)
})
const heroTitle = computed(() => ({ structures: 'Every shop. The right floor.', combos: 'Three shops. One perfect combo.', planner: 'Plan a floor. Find every bonus.', staff: 'The right staff. Better stores.' })[activeTab.value])
const heroCopy = computed(() => ({ structures: 'Search the complete structure catalogue and see which combinations each shop unlocks.', combos: 'Find profitable combinations and every building you need to activate them.', planner: 'Place structures, spot activated combos, and catch floor incompatibilities before you build.', staff: 'Compare every employee and rank specialists against your active floor plan.' })[activeTab.value])
const searchPlaceholder = computed(() => ({ structures: 'Search shops, types or floors…', combos: 'Search combos or buildings…', planner: 'Find a structure to add…', staff: 'Search staff, skills or specialties…' })[activeTab.value])

function structureFor(building: string) {
  return structures.find((item) => normalise(item.name) === normalise(building))
}

function planCompatible(item: Structure) {
  return item.floors.length === 0 || item.floors.includes(activePlan.value.floor)
}

function switchTab(tab: 'structures' | 'combos' | 'planner' | 'staff') {
  activeTab.value = tab
  query.value = ''
}

function openStructure(building: string) {
  const structure = structureFor(building)
  if (!structure) return
  selectedStructure.value = structure
  typeFilter.value = 'All'
  unlockFilter.value = 'all'
  query.value = structure.name
  activeTab.value = 'structures'
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function updatePlan(patch: Partial<FloorPlan>) {
  floorPlans.value = floorPlans.value.map((plan) => plan.id === activePlan.value.id ? { ...plan, ...patch } : plan)
}

function addToPlan(structureId: string) {
  if (!activePlan.value.structureIds.includes(structureId)) updatePlan({ structureIds: [...activePlan.value.structureIds, structureId] })
}

function removeFromPlan(structureId: string) {
  updatePlan({ structureIds: activePlan.value.structureIds.filter((id) => id !== structureId) })
}

function addSuggestedCombo(combo: Combo) {
  const ids = combo.buildings.map(structureFor).filter((item): item is Structure => Boolean(item)).map((item) => item.id)
  updatePlan({ structureIds: [...new Set([...activePlan.value.structureIds, ...ids])] })
}

function createPlan() {
  const plan: FloorPlan = { id: crypto.randomUUID(), name: `Floor plan ${floorPlans.value.length + 1}`, floor: '1F', structureIds: [] }
  floorPlans.value = [...floorPlans.value, plan]
  activePlanId.value = plan.id
}

function deletePlan() {
  if (floorPlans.value.length === 1) return
  floorPlans.value = floorPlans.value.filter((plan) => plan.id !== activePlan.value.id)
  activePlanId.value = floorPlans.value[0].id
}

function encodePlan(plan: FloorPlan) {
  const bytes = new TextEncoder().encode(JSON.stringify({ n: plan.name, f: plan.floor, s: plan.structureIds }))
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function decodePlan(value: string): FloorPlan | null {
  try {
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/')
    const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
    const data = JSON.parse(new TextDecoder().decode(bytes))
    const structureIds = Array.isArray(data.s) ? data.s.filter((structureId: unknown) => typeof structureId === 'string' && structures.some((item) => item.id === structureId)) : []
    if (typeof data.n !== 'string' || typeof data.f !== 'string' || !floorOptions.includes(data.f)) return null
    return { id: crypto.randomUUID(), name: `${data.n} (shared)`, floor: data.f, structureIds }
  } catch { return null }
}

async function sharePlan() {
  const url = new URL(window.location.href)
  url.search = new URLSearchParams({ plan: encodePlan(activePlan.value) }).toString()
  const shareData = { title: activePlan.value.name, text: `${activePlan.value.floor} plan from Mall Manual`, url: url.toString() }
  const nativeShare = (navigator as unknown as { share?: Navigator['share'] }).share
  if (nativeShare) await nativeShare.call(navigator, shareData)
  else await navigator.clipboard.writeText(url.toString())
  shareStatus.value = nativeShare ? 'Shared' : 'Link copied'
  window.setTimeout(() => { shareStatus.value = '' }, 2200)
}

async function installApp() {
  if (!installPrompt.value) return
  await installPrompt.value.prompt()
  await installPrompt.value.userChoice
  installPrompt.value = null
}

function toggleOwned(id: string) {
  ownedIds.value = ownedIds.value.includes(id) ? ownedIds.value.filter((item) => item !== id) : [...ownedIds.value, id]
}

watch(ownedIds, (value) => localStorage.setItem('mall-manual-owned', JSON.stringify(value)), { deep: true })
watch(floorPlans, (value) => localStorage.setItem('mall-manual-plans', JSON.stringify(value)), { deep: true })
watch(activePlanId, (value) => localStorage.setItem('mall-manual-active-plan', value))
onMounted(() => {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    installPrompt.value = event as InstallPromptEvent
  })
  window.addEventListener('keydown', (event) => {
    if (event.key === '/' && !['INPUT', 'SELECT', 'TEXTAREA'].includes((event.target as HTMLElement).tagName)) {
      event.preventDefault()
      searchInput.value?.focus()
    }
  })
  const shared = new URLSearchParams(window.location.search).get('plan')
  const importedPlan = shared ? decodePlan(shared) : null
  if (importedPlan) {
    floorPlans.value = [...floorPlans.value, importedPlan]
    activePlanId.value = importedPlan.id
    activeTab.value = 'planner'
    window.history.replaceState({}, '', window.location.pathname)
  }
})
</script>

<template>
  <div class="app-shell">
    <header class="masthead">
      <a class="brand" href="#" aria-label="Mall Manual home">
        <span class="brand-mark">M</span>
        <span><strong>Mall Manual</strong><small>Mega Mall Story 2 companion</small></span>
      </a>
      <nav aria-label="Primary navigation">
        <button :class="{ active: activeTab === 'structures' }" @click="switchTab('structures')">Structures</button>
        <button :class="{ active: activeTab === 'combos' }" @click="switchTab('combos')">Combos</button>
        <button :class="{ active: activeTab === 'planner' }" @click="switchTab('planner')">Floor Planner</button>
        <button :class="{ active: activeTab === 'staff' }" @click="switchTab('staff')">Staff</button>
      </nav>
      <button class="mall-count" @click="switchTab('combos'); comboFilter = 'ready'"><b>{{ ownedIds.length }}</b> unlocked</button>
      <button v-if="installPrompt" class="install-button" @click="installApp">Install app</button>
    </header>

    <main>
      <section class="hero">
        <p class="eyebrow">Build smarter</p>
        <h1>{{ heroTitle }}</h1>
        <p>{{ heroCopy }}</p>
        <label class="search">
          <span aria-hidden="true">⌕</span>
          <input ref="searchInput" v-model="query" :placeholder="searchPlaceholder" />
          <kbd>/</kbd>
        </label>
      </section>

      <section v-if="activeTab === 'structures'" class="workspace">
        <div class="catalogue">
          <div class="toolbar">
            <div class="filter-stack">
              <div class="filters" aria-label="Filter by type">
                <button v-for="type in types" :key="type" :class="{ active: typeFilter === type }" @click="typeFilter = type">{{ type }}</button>
              </div>
              <div class="filters compact" aria-label="Filter by unlock state">
                <button :class="{ active: unlockFilter === 'all' }" @click="unlockFilter = 'all'">All plans</button>
                <button :class="{ active: unlockFilter === 'unlocked' }" @click="unlockFilter = 'unlocked'">Unlocked</button>
                <button :class="{ active: unlockFilter === 'locked' }" @click="unlockFilter = 'locked'">Locked</button>
              </div>
            </div>
            <span>{{ filteredStructures.length }} structures</span>
          </div>
          <div class="card-grid">
            <button v-for="item in filteredStructures" :key="item.id" class="structure-card" :class="{ selected: selectedStructure?.id === item.id }" @click="selectedStructure = item">
              <span class="card-icon">{{ item.name.charAt(0) }}</span>
              <span class="card-copy"><strong>{{ item.name }}</strong><small>{{ item.type || 'Structure' }} · {{ item.size || '—' }}</small></span>
              <span class="card-meta"><span class="price">{{ item.cost || '—' }}</span><small :class="{ unlocked: ownedIds.includes(item.id) }">{{ ownedIds.includes(item.id) ? 'Unlocked' : 'Locked' }}</small></span>
            </button>
          </div>
          <p v-if="!filteredStructures.length" class="empty">No structures match that search.</p>
        </div>

        <aside v-if="selectedStructure" class="detail">
          <p class="eyebrow">{{ selectedStructure.type || 'Structure' }}</p>
          <h2>{{ selectedStructure.name }}</h2>
          <button class="owned-toggle" :class="{ active: ownedIds.includes(selectedStructure.id) }" @click="toggleOwned(selectedStructure.id)">
            {{ ownedIds.includes(selectedStructure.id) ? '✓ Plan unlocked' : '+ Mark plan unlocked' }}
          </button>
          <div class="stat-grid">
            <div><span>Build cost</span><strong>{{ selectedStructure.cost || '—' }}</strong></div>
            <div><span>Size</span><strong>{{ selectedStructure.size || '—' }}</strong></div>
            <div><span>Price</span><strong>{{ selectedStructure.price || '—' }}</strong></div>
            <div><span>Quality</span><strong>{{ selectedStructure.quality || '—' }}</strong></div>
          </div>
          <h3>Best floors</h3>
          <div class="floor-list"><span v-for="floor in selectedStructure.floors" :key="floor">{{ floor }}</span><em v-if="!selectedStructure.floors.length">Not listed</em></div>
          <h3>Used in {{ relatedCombos.length }} combo{{ relatedCombos.length === 1 ? '' : 's' }}</h3>
          <button v-for="combo in relatedCombos" :key="combo.id" class="combo-link" @click="switchTab('combos'); query = combo.name">
            <span><strong>{{ combo.name }}</strong><small>{{ combo.buildings.join(' + ') }}</small></span><b>→</b>
          </button>
          <p v-if="selectedStructure.unlock" class="note"><strong>Unlock:</strong> {{ selectedStructure.unlock }}</p>
        </aside>
      </section>

      <section v-else-if="activeTab === 'combos'" class="combo-area">
        <div class="combo-toolbar">
          <div class="filters">
            <button :class="{ active: comboFilter === 'all' }" @click="comboFilter = 'all'">All combos</button>
            <button :class="{ active: comboFilter === 'ready' }" @click="comboFilter = 'ready'">Ready now</button>
            <button :class="{ active: comboFilter === 'close' }" @click="comboFilter = 'close'">One shop away</button>
          </div>
          <span>{{ ownedIds.length }} structure plans unlocked on this device</span>
        </div>
        <div class="combo-grid">
        <article v-for="combo in filteredCombos" :key="combo.id" class="combo-card" :class="{ ready: comboProgress(combo).owned === 3 }">
          <header><span class="combo-number">{{ String(combos.indexOf(combo) + 1).padStart(2, '0') }}</span><div><p class="eyebrow">Store combo</p><h2>{{ combo.name }}</h2></div></header>
          <div class="building-chain"><span v-for="(building, index) in combo.buildings" :key="building"><button :class="{ owned: ownedNames.has(normalise(building)) }" :title="`View ${building}`" @click="openStructure(building)"><em>{{ ownedNames.has(normalise(building)) ? '✓' : '○' }}</em>{{ building }}</button><i v-if="index < combo.buildings.length - 1">+</i></span></div>
          <footer><strong>{{ combo.bonuses }}</strong><span v-if="comboProgress(combo).owned < 3">{{ comboProgress(combo).owned }}/3 owned</span><span v-else class="ready-label">Ready to build</span><span>{{ combo.idealFloors.length ? combo.idealFloors.join(', ') : 'No shared ideal floor' }}</span></footer>
        </article>
        <p v-if="!filteredCombos.length" class="empty">No combos match that search.</p>
        </div>
      </section>

      <section v-else-if="activeTab === 'planner'" class="planner">
        <div class="plan-bar">
          <label><span>Saved plan</span><select v-model="activePlanId"><option v-for="plan in floorPlans" :key="plan.id" :value="plan.id">{{ plan.name }}</option></select></label>
          <label class="plan-name"><span>Plan name</span><input :value="activePlan.name" @input="updatePlan({ name: ($event.target as HTMLInputElement).value })" /></label>
          <label><span>Floor</span><select :value="activePlan.floor" @change="updatePlan({ floor: ($event.target as HTMLSelectElement).value })"><option v-for="floor in floorOptions" :key="floor">{{ floor }}</option></select></label>
          <button class="plan-action" @click="createPlan">+ New plan</button>
          <button class="plan-action share" @click="sharePlan">{{ shareStatus || 'Share plan' }}</button>
          <button class="plan-action danger" :disabled="floorPlans.length === 1" @click="deletePlan">Delete</button>
        </div>

        <div class="planner-grid">
          <div class="plan-canvas">
            <header class="plan-summary">
              <div><p class="eyebrow">{{ activePlan.floor }} layout</p><h2>{{ activePlan.name }}</h2></div>
              <div class="summary-stats"><span><b>{{ plannedStructures.length }}</b> structures</span><span><b>{{ planTiles }}</b> tiles</span><span><b>{{ activatedCombos.length }}</b> combos</span></div>
            </header>

            <div v-if="plannedStructures.length" class="placed-list">
              <article v-for="item in plannedStructures" :key="item.id" :class="{ incompatible: !planCompatible(item) }">
                <span class="card-icon">{{ item.name.charAt(0) }}</span>
                <div><strong>{{ item.name }}</strong><small>{{ item.type }} · {{ item.size || 'Unknown size' }}</small><em v-if="!planCompatible(item)">Not ideal on {{ activePlan.floor }}</em></div>
                <button aria-label="Remove structure" @click="removeFromPlan(item.id)">×</button>
              </article>
            </div>
            <div v-else class="plan-empty"><b>Your floor is empty</b><span>Search below and add a structure, or use a combo suggestion.</span></div>

            <div v-if="activatedCombos.length" class="activated">
              <h3>Activated combos</h3>
              <article v-for="combo in activatedCombos" :key="combo.id"><span>✓</span><div><strong>{{ combo.name }}</strong><small>{{ combo.bonuses }}</small></div></article>
            </div>

            <div class="add-structures">
              <h3>Add structures <label class="unlock-check"><input v-model="plannerUnlockedOnly" type="checkbox" /> Unlocked only</label><span>{{ planCandidates.length }} shown</span></h3>
              <div class="candidate-grid">
                <button v-for="item in planCandidates" :key="item.id" @click="addToPlan(item.id)"><span>+</span><div><strong>{{ item.name }}</strong><small>{{ ownedIds.includes(item.id) ? 'Unlocked' : 'Locked' }} · {{ item.type }} · {{ item.size || '—' }}</small></div><em :class="{ good: planCompatible(item) }">{{ planCompatible(item) ? activePlan.floor + ' compatible' : 'Other floors preferred' }}</em></button>
              </div>
            </div>
          </div>

          <aside class="suggestions">
            <p class="eyebrow">Smart suggestions</p>
            <h2>One shop away</h2>
            <p>Complete these combos using the structures already on this floor.</p>
            <button v-for="item in suggestedCombos.slice(0, 10)" :key="item.combo.id" @click="addSuggestedCombo(item.combo)">
              <span><strong>{{ item.combo.name }}</strong><small>Add {{ item.missing[0] }} · {{ item.combo.bonuses }}</small></span><b>+</b>
            </button>
            <div v-if="!suggestedCombos.length" class="suggestion-empty">Add two structures from a combo and suggestions will appear here.</div>
          </aside>
        </div>
      </section>

      <section v-else class="staff-area">
        <div class="staff-context">
          <div><p class="eyebrow">Recommendation context</p><h2>{{ activePlan.name }}</h2><span>{{ activePlan.floor }} · {{ plannedStructures.length }} structures</span></div>
          <div class="type-mix"><span v-for="type in plannedTypes" :key="type">{{ type }} <b>{{ plannedStructures.filter((item) => item.type === type).length }}</b></span><em v-if="!plannedTypes.size">Build a floor plan to get tailored recommendations.</em></div>
          <button @click="switchTab('planner')">Edit floor plan →</button>
        </div>
        <div class="staff-grid">
          <article v-for="({ member, target, match }, index) in rankedStaff" :key="member.id" :class="{ recommended: match > 0 && index < 5 }">
            <header><span>{{ String(member.number).padStart(3, '0') }}</span><div><p class="eyebrow">{{ match ? 'Recommended' : 'Staff member' }}</p><h2>{{ member.name }}</h2></div></header>
            <div class="staff-stats"><span>Attention <b>{{ member.attention ?? '—' }}</b></span><span>Service <b>{{ member.service ?? '—' }}</b></span><span>Salary <b>{{ member.salary ?? '—' }}</b></span><span>Contract <b>{{ member.contract ?? '—' }}</b></span></div>
            <p class="specialty">{{ member.specialty || 'No specialty listed' }}</p>
            <div class="skill-list"><span v-for="skill in member.skills" :key="skill">{{ skill }}</span></div>
            <footer v-if="match"><b>{{ match }}</b> {{ target }} structure{{ match === 1 ? '' : 's' }} on {{ activePlan.floor }}</footer>
          </article>
        </div>
        <p v-if="!rankedStaff.length" class="empty">No staff match that search.</p>
      </section>
    </main>

    <footer class="site-footer"><span>Data adapted from the <a href="https://kairosoft.fandom.com/wiki/Mega_Mall_Story_2" target="_blank">Kairosoft Wiki</a> under CC BY-SA. Fan-made and unaffiliated with Kairosoft.</span><span><a href="https://github.com/njt1982/Mega-Mall-2-Browser/issues" target="_blank">Report an issue</a> · <a href="https://github.com/njt1982/Mega-Mall-2-Browser" target="_blank">Source code</a></span></footer>
  </div>
</template>
