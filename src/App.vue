<script setup lang="ts">
import { computed, ref } from 'vue'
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

const types = computed(() => ['All', ...new Set(structures.map((item) => item.type).filter(Boolean))])
const normalise = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
const filteredStructures = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return structures.filter((item) =>
    (typeFilter.value === 'All' || item.type === typeFilter.value) &&
    (!needle || `${item.name} ${item.type} ${item.floors.join(' ')}`.toLowerCase().includes(needle)),
  )
})
const filteredCombos = computed(() => {
  const needle = query.value.trim().toLowerCase()
  return combos.filter((combo) =>
    !needle || `${combo.name} ${combo.buildings.join(' ')} ${combo.bonuses}`.toLowerCase().includes(needle),
  )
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
      <span class="data-note">Community guide · v0.1</span>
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

      <section v-else class="combo-grid">
        <article v-for="combo in filteredCombos" :key="combo.id" class="combo-card">
          <header><span class="combo-number">{{ String(combos.indexOf(combo) + 1).padStart(2, '0') }}</span><div><p class="eyebrow">Store combo</p><h2>{{ combo.name }}</h2></div></header>
          <div class="building-chain"><span v-for="(building, index) in combo.buildings" :key="building"><b>{{ building }}</b><i v-if="index < combo.buildings.length - 1">+</i></span></div>
          <footer><strong>{{ combo.bonuses }}</strong><span>{{ combo.idealFloors.length ? combo.idealFloors.join(', ') : 'No shared ideal floor' }}</span></footer>
        </article>
        <p v-if="!filteredCombos.length" class="empty">No combos match that search.</p>
      </section>
    </main>

    <footer class="site-footer">Data adapted from the <a href="https://kairosoft.fandom.com/wiki/Mega_Mall_Story_2" target="_blank">Kairosoft Wiki</a> under CC BY-SA. Fan-made and unaffiliated with Kairosoft.</footer>
  </div>
</template>
