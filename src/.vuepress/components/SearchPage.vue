<template>
  <div class="search-page">
    <form role="search" action="/search/" @submit.prevent="go">
      <input v-model="text" name="q" type="search" aria-label="Search this site" autocomplete="off" spellcheck="false">
      <button type="submit">Search</button>
    </form>
    <p class="hint">Put a phrase in quotation marks to find those exact words, like “informed consent”.</p>

    <div v-if="q" aria-live="polite">
      <p v-if="failed">Search could not be loaded. Please reload the page and try again.</p>
      <template v-else-if="done">
        <div class="kinds" v-if="counts.all">
          <button v-for="k in kinds" :key="k.id" type="button" :aria-pressed="String(type === k.id)"
                  :disabled="!counts[k.id]" @click="show(k.id)">{{ k.label }} ({{ counts[k.id] }})</button>
        </div>
        <p v-else>No results for “{{ q }}”.</p>
        <ol v-if="shown.length">
          <li v-for="r in shown" :key="r.url">
            <a :href="r.url">{{ r.title }}</a>
            <span v-if="r.page" class="where">PDF, page {{ r.page }}</span>
            <p v-html="r.excerpt"></p>
          </li>
        </ol>
        <button v-if="shown.length < found.length" type="button" class="more" @click="more">Show more results</button>
      </template>
      <p v-else>Searching…</p>
    </div>
  </div>
</template>

<script>
  import { search, details } from '../search.js'
  const STEP = 15

  export default {
    data () {
      return {
        text: '', q: '', type: 'all', done: false, failed: false, found: [], shown: [],
        counts: { all: 0, page: 0, pdf: 0 }, sets: {},
        kinds: [{ id: 'all', label: 'Everything' }, { id: 'page', label: 'Web pages' }, { id: 'pdf', label: 'PDF pages' }]
      }
    },

    mounted () { this.read() },
    watch: { '$route.query.q' () { this.read() } },

    methods: {
      go () {
        const q = this.text.trim()
        if (q && q !== this.q) this.$router.push({ path: '/search/', query: { q } }).catch(() => {})
      },

      async read () {
        const q = String(this.$route.query.q || '').trim()
        Object.assign(this, { text: q, q, done: false, failed: false, shown: [], found: [] })
        if (!q) return
        try {
          const all = (await search(q)).results
          const page = (await search(q, 'page')).results
          const pdf = (await search(q, 'pdf')).results
          if (q !== this.q) return
          this.sets = { all, page, pdf }
          this.counts = { all: all.length, page: page.length, pdf: pdf.length }
          await this.show('all')
          if (q === this.q) this.done = true
        } catch (e) { if (q === this.q) this.failed = true }
      },

      async show (type) {
        const set = this.sets[type]
        const first = await details(set.slice(0, STEP))
        if (set === this.sets[type]) Object.assign(this, { type, found: set, shown: first })
      },

      async more () {
        const set = this.found, n = this.shown.length
        const next = await details(set.slice(n, n + STEP))
        if (set === this.found && n === this.shown.length) this.shown = this.shown.concat(next)
      }
    }
  }
</script>

<style lang="stylus">
  .search-page
    form
      display flex
      gap 0.5rem
    input
      flex 1 1 auto
      min-width 0
      font inherit
      padding 0.5rem 0.75rem
      border 1px solid #8a94a0
      border-radius 4px
    button
      font inherit
      padding 0.5rem 1rem
      border 1px solid $accentColor
      border-radius 4px
      background #fff
      color $accentColor
      cursor pointer
      &[type=submit], &[aria-pressed=true]
        background $accentColor
        color #fff
      &:disabled
        opacity 0.5
        cursor default
    .hint, .where
      font-size 0.9rem
      color #555
    .kinds
      display flex
      flex-wrap wrap
      gap 0.5rem
      margin 1.5rem 0
      button
        padding 0.25rem 0.75rem
        font-size 0.9rem
    ol
      list-style none
      padding 0
    li
      margin 0 0 1.4rem
      p
        margin 0.2rem 0 0
        line-height 1.5
      a
        font-weight 600
    .where
      margin-left 0.5rem
    mark
      background #fff0b3
      color inherit
</style>
