<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import structuresData from './data/structures.json'
import combosData from './data/combos.json'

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

const structures = structuresData as Structure[]
const combos = combosData as Combo[]
const activeTab = ref<'structures' | 'combos'>('structures')
const query = ref('')
const typeFilter = ref('All')
const selectedStructure = ref<Structure | null>(structures[0] ?? null)
const ownedIds = ref<string[]>(JSON.parse(localStorage.getItem('mall-manual-owned') ?? '[]'))
const comboFilter = ref<'all' | 'ready' | 'close'>('all')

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

function switchTab(tab: 'structures' | 'combos') {
  activeTab.value = tab
  query.value = ''
}

function toggleOwned(id: string) {
  ownedIds.value = ownedIds.value.includes(id) ? ownedIds.value.filter((item) => item !== id) : [...ownedIds.value, id]
}

watch(ownedIds, (value) => localStorage.setItem('mall-manual-owned', JSON.stringify(value)), { deep: true })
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
      </nav>
      <button class="mall-count" @click="switchTab('combos'); comboFilter = 'ready'"><b>{{ ownedIds.length }}</b> in My Mall</button>
    </header>

    <main>
      <section class="hero">
        <p class="eyebrow">Build smarter</p>
        <h1>{{ activeTab === 'structures' ? 'Every shop. The right floor.' : 'Three shops. One perfect combo.' }}</h1>
        <p>{{ activeTab === 'structures' ? 'Search the complete structure catalogue and see which combinations each shop unlocks.' : 'Find profitable combinations and every building you need to activate them.' }}</p>
        <label class="search">
          <span aria-hidden="true">⌕</span>
          <input v-model="query" :placeholder="activeTab === 'structures' ? 'Search shops, types or floors…' : 'Search combos or buildings…'" />
          <kbd>/</kbd>
        </label>
      </section>

      <section v-if="activeTab === 'structures'" class="workspace">
        <div class="catalogue">
          <div class="toolbar">
            <div class="filters" aria-label="Filter by type">
              <button v-for="type in types" :key="type" :class="{ active: typeFilter === type }" @click="typeFilter = type">{{ type }}</button>
            </div>
            <span>{{ filteredStructures.length }} structures</span>
          </div>
          <div class="card-grid">
            <button v-for="item in filteredStructures" :key="item.id" class="structure-card" :class="{ selected: selectedStructure?.id === item.id }" @click="selectedStructure = item">
              <span class="card-icon">{{ item.name.charAt(0) }}</span>
              <span class="card-copy"><strong>{{ item.name }}</strong><small>{{ item.type || 'Structure' }} · {{ item.size || '—' }}</small></span>
              <span class="price">{{ item.cost || '—' }}</span>
            </button>
          </div>
          <p v-if="!filteredStructures.length" class="empty">No structures match that search.</p>
        </div>

        <aside v-if="selectedStructure" class="detail">
          <p class="eyebrow">{{ selectedStructure.type || 'Structure' }}</p>
          <h2>{{ selectedStructure.name }}</h2>
          <button class="owned-toggle" :class="{ active: ownedIds.includes(selectedStructure.id) }" @click="toggleOwned(selectedStructure.id)">
            {{ ownedIds.includes(selectedStructure.id) ? '✓ In My Mall' : '+ Add to My Mall' }}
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

      <section v-else class="combo-area">
        <div class="combo-toolbar">
          <div class="filters">
            <button :class="{ active: comboFilter === 'all' }" @click="comboFilter = 'all'">All combos</button>
            <button :class="{ active: comboFilter === 'ready' }" @click="comboFilter = 'ready'">Ready now</button>
            <button :class="{ active: comboFilter === 'close' }" @click="comboFilter = 'close'">One shop away</button>
          </div>
          <span>{{ ownedIds.length }} structures saved on this device</span>
        </div>
        <div class="combo-grid">
        <article v-for="combo in filteredCombos" :key="combo.id" class="combo-card" :class="{ ready: comboProgress(combo).owned === 3 }">
          <header><span class="combo-number">{{ String(combos.indexOf(combo) + 1).padStart(2, '0') }}</span><div><p class="eyebrow">Store combo</p><h2>{{ combo.name }}</h2></div></header>
          <div class="building-chain"><span v-for="(building, index) in combo.buildings" :key="building"><b :class="{ owned: ownedNames.has(normalise(building)) }"><em>{{ ownedNames.has(normalise(building)) ? '✓' : '○' }}</em>{{ building }}</b><i v-if="index < combo.buildings.length - 1">+</i></span></div>
          <footer><strong>{{ combo.bonuses }}</strong><span v-if="comboProgress(combo).owned < 3">{{ comboProgress(combo).owned }}/3 owned</span><span v-else class="ready-label">Ready to build</span><span>{{ combo.idealFloors.length ? combo.idealFloors.join(', ') : 'No shared ideal floor' }}</span></footer>
        </article>
        <p v-if="!filteredCombos.length" class="empty">No combos match that search.</p>
        </div>
      </section>
    </main>

    <footer class="site-footer">Data adapted from the <a href="https://kairosoft.fandom.com/wiki/Mega_Mall_Story_2" target="_blank">Kairosoft Wiki</a> under CC BY-SA. Fan-made and unaffiliated with Kairosoft.</footer>
  </div>
</template>
