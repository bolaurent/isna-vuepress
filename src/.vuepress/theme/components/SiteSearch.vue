<template>
  <form class="search-box site-search" role="search" action="/search/" @submit.prevent="submit">
    <input
        ref="input"
        name="q"
        type="search"
        aria-label="Search this site"
        placeholder="Search"
        autocomplete="off"
        spellcheck="false"
        v-model="query"
        @focus="focused = true; warm()"
        @blur="focused = false"
        @input="run"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.esc="focused = false"
    >
    <ul v-if="open" class="suggestions" @mousedown.prevent>
      <li v-for="(r, i) in results" :key="r.url" class="suggestion" :class="{ focused: i === cursor }">
        <a :href="r.url" @click="focused = false">
          <span class="page-title">{{ r.title }}</span>
          <span v-if="r.page" class="header">PDF, page {{ r.page }}</span>
          <span class="excerpt" v-html="r.excerpt"></span>
        </a>
      </li>
      <li v-if="total" class="suggestion all" :class="{ focused: cursor === results.length }">
        <a :href="allUrl" @click.prevent="submitAll">See all {{ total }} result{{ total === 1 ? '' : 's' }}</a>
      </li>
      <li v-else class="suggestion none">{{ failed ? 'Search could not be loaded.' : 'No results' }}</li>
    </ul>
  </form>
</template>

<script>
  import { loadSearch, search, details } from '../../search.js'

  export default {
    data () {
      return { query: '', answered: '', results: [], total: 0, cursor: -1, focused: false, failed: false }
    },

    computed: {
      open () { return this.focused && this.query.trim() !== '' && this.answered !== '' },
      allUrl () { return '/search/?q=' + encodeURIComponent(this.query.trim()) }
    },

    methods: {
      warm () { loadSearch().catch(() => {}) },

      run () {
        clearTimeout(this.timer)
        this.cursor = -1
        const q = this.query.trim()
        if (!q) { this.answered = ''; return }
        this.timer = setTimeout(async () => {
          let results = [], total = 0, failed = false
          try {
            const found = await search(q)
            total = found.results.length
            results = await details(found.results.slice(0, 5))
          } catch (e) { failed = true }
          if (q !== this.query.trim()) return // a newer search has started
          Object.assign(this, { results, total, failed, answered: q })
        }, 200)
      },

      move (step) {
        if (!this.open || !this.total) return
        const n = this.results.length + 1
        this.cursor = this.cursor < 0 && step < 0 ? n - 1 : (this.cursor + step + n) % n
      },

      submit () {
        const r = this.open && this.results[this.cursor]
        if (r) window.location.href = r.url
        else this.submitAll()
      },

      submitAll () {
        if (!this.query.trim()) return
        clearTimeout(this.timer)
        this.$refs.input.blur()
        if (this.$route.fullPath !== this.allUrl) this.$router.push(this.allUrl).catch(() => {})
      }
    }
  }
</script>

<style lang="stylus">
  .site-search
    position relative
    margin 0 1rem 0 0
    input
      -webkit-appearance none
      appearance none
      box-sizing border-box
      width 13rem
      height 2.2rem
      padding 0 0.6rem 0 2rem
      border 1px solid darken($borderColor, 10%)
      border-radius 2rem
      font inherit
      font-size 0.9rem
      color $textColor
      background #fff url(search.svg) 0.6rem 50% no-repeat
      background-size 1rem
      &:focus
        outline 2px solid #ffd75e
        outline-offset 1px
    .suggestions
      position absolute
      top 100%
      right 0
      z-index 30
      box-sizing border-box
      width 26rem
      margin 0.6rem 0 0
      padding 0.4rem
      list-style none
      line-height 1.4
      white-space normal
      background #fff
      border 1px solid darken($borderColor, 10%)
      border-radius 6px
      box-shadow 0 4px 16px rgba(0, 0, 0, 0.18)
    .suggestion
      border-radius 4px
      &.focused, &:not(.none):hover
        background #eef2f6
      a
        display block
        padding 0.45rem 0.6rem
        color $textColor
      .page-title
        margin-right 0.4rem
        font-weight 600
        color $accentColor
      .header
        font-size 0.8rem
        color #555
        white-space nowrap
      .excerpt
        display -webkit-box
        -webkit-line-clamp 2
        -webkit-box-orient vertical
        overflow hidden
        font-size 0.85rem
        color #555
      &.all a
        font-weight 600
        color $accentColor
      &.none
        padding 0.45rem 0.6rem
        color #555
    mark
      background #fff0b3
      color inherit

  @media (max-width: $MQMobile)
    .site-search
      margin-right 0
      input
        width 11rem
        font-size 16px // smaller text makes iPhones zoom in on focus
      .suggestions
        position fixed
        top $navbarHeight
        left 1rem
        right 1rem
        width auto
        max-height calc(100vh - 6rem)
        overflow-y auto
        margin 0
</style>
