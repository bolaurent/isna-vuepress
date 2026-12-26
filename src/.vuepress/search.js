// Shared by the search box and the search page. Loads Pagefind on first use only.
let loading

export function loadSearch () {
  if (!loading) {
    // new Function keeps webpack from trying to bundle a file that exists only after the build.
    loading = new Function('u', 'return import(u)')('/pagefind/pagefind.js?v=1.6.0')
      .then(async pf => { await pf.options({ excerptLength: 28 }); await pf.init(); return pf })
      .catch(e => { loading = null; throw e })
  }
  return loading
}

export async function search (query, type) {
  const pf = await loadSearch()
  const found = await pf.search(query, type ? { filters: { type } } : {})
  if (found.results.length && !resembles(query, await found.results[0].data())) found.results = []
  return found
}

// For a word it doesn't know, Pagefind drops letters from the end until something matches,
// which helps with typos but turns nonsense into unrelated results. Ask for 3 letters in common.
const words = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().match(/[a-z0-9]+/g) || []

function resembles (query, top) {
  const marked = words((top.excerpt.match(/<mark>.*?<\/mark>/g) || []).join(' ').replace(/<\/?mark>/g, ' '))
  const heads = words(query).map(w => w.slice(0, 3))
  return !marked.length || marked.some(m => heads.some(h => m.startsWith(h)))
}

// Keep only the <mark> tags in an excerpt; everything else is shown as text.
const safe = s => s.replace(/<(?!\/?mark>)/g, '&lt;')

export async function details (results) {
  const data = await Promise.all(results.map(r => r.data()))
  return data.map(d => ({
    url: d.url,
    title: (d.meta.title || d.url).replace(/^#\s*/, ''),
    page: d.meta.page,
    excerpt: safe(d.excerpt)
  }))
}
